/**
 * Pixel-art shading. A sprite is drawn as a mask of letters, one a pixel;
 * each letter names a material. Lit materials get a volume from their shape
 * (thick in the middle, round at the edges), a light from the top left, a
 * 2x2 ordered dither between tones and a dark outline in their own hue.
 *
 * A material is either
 *   { color }                    one flat colour, such as a lamp
 *   { ramp, fixed }              one tone of a ramp
 *   { ramp, round?, volume?, z?, tone?, contrast?, dither?, grain?, concave? }
 * round: how many pixels from the edge it takes to reach the full height;
 * volume: letters with the same volume swell together (default 'main');
 * z: a part in front darkens the pixels of lower parts that touch it;
 * tone: the ramp index of a flat surface facing the viewer;
 * concave: lit from below, for dents and craters.
 */
import { hash, makeCanvas } from '../pixels.js';

const LIGHT = unit([-0.62, -0.78, 1]);
/** 2x2 ordered dither thresholds, centred on zero */
const BAYER = [-0.375, 0.125, 0.375, -0.125];
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SEAM_SHADOW = 1.3;
const INK = '#07061a';

function unit([x, y, z]) {
    const length = Math.hypot(x, y, z);
    return [x / length, y / length, z / length];
}

const rgbCache = new Map();
function rgb(hex) {
    if (!rgbCache.has(hex)) {
        const n = Number.parseInt(hex.slice(1), 16);
        rgbCache.set(hex, [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
    }
    return rgbCache.get(hex);
}

/** The letters of a mask, read into a grid of materials. */
class Mask {
    constructor(rows, materials) {
        this.w = Math.max(...rows.map((row) => row.length));
        this.h = rows.length;
        this.cells = [];
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) this.cells.push(materials[rows[y][x]] ?? null);
        }
    }

    at(x, y) {
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
        return this.cells[y * this.w + x];
    }

    volumeAt(x, y) {
        const cell = this.at(x, y);
        return cell ? (cell.volume ?? 'main') : null;
    }
}

const DIAGONAL = Math.SQRT2;
const FORWARD = [[-1, 0, 1], [0, -1, 1], [-1, -1, DIAGONAL], [1, -1, DIAGONAL]];
const BACKWARD = [[1, 0, 1], [0, 1, 1], [1, 1, DIAGONAL], [-1, 1, DIAGONAL]];

/**
 * How far each pixel of a volume is from its edge, in pixels: a two-pass
 * chamfer distance (anything outside the volume, or off the mask, is 0).
 */
function distances(mask, volume) {
    const { w, h } = mask;
    const out = new Float32Array(w * h);
    for (let i = 0; i < out.length; i++) out[i] = mask.volumeAt(i % w, Math.floor(i / w)) === volume ? Infinity : 0;
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : out[y * w + x]);
    const relax = (x, y, steps) => {
        const i = y * w + x;
        for (const [dx, dy, cost] of steps) out[i] = Math.min(out[i], at(x + dx, y + dy) + cost);
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) relax(x, y, FORWARD);
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) relax(x, y, BACKWARD);
    return out;
}

/** Height of every pixel: a dome that rises over `round` pixels from the edge. */
function heights(mask) {
    const out = new Float32Array(mask.w * mask.h);
    const byVolume = new Map();
    for (let y = 0; y < mask.h; y++) {
        for (let x = 0; x < mask.w; x++) {
            const cell = mask.at(x, y);
            if (!cell) continue;
            const volume = cell.volume ?? 'main';
            if (!byVolume.has(volume)) byVolume.set(volume, distances(mask, volume));
            const round = cell.round ?? 3;
            const depth = byVolume.get(volume)[y * mask.w + x];
            const rise = Math.min(Math.max(0, depth - 0.5), round) / round;
            out[y * mask.w + x] = round * Math.sqrt(1 - (1 - rise) ** 2);
        }
    }
    return out;
}

function heightIn(mask, tall, x, y, volume) {
    return mask.volumeAt(x, y) === volume ? tall[y * mask.w + x] : 0;
}

/** Light on a pixel, from -1 (turned away) to 1 (facing the light). */
function lightAt(mask, tall, x, y, cell) {
    const volume = cell.volume ?? 'main';
    const sign = cell.concave ? -1 : 1;
    const nx = sign * (heightIn(mask, tall, x - 1, y, volume) - heightIn(mask, tall, x + 1, y, volume)) / 2;
    const ny = sign * (heightIn(mask, tall, x, y - 1, volume) - heightIn(mask, tall, x, y + 1, volume)) / 2;
    const [ux, uy, uz] = unit([nx, ny, 1]);
    return ux * LIGHT[0] + uy * LIGHT[1] + uz * LIGHT[2];
}

/** A part in front casts a thin shadow on the parts it touches. */
function underSomething(mask, x, y, cell) {
    const z = cell.z ?? 0;
    return SIDES.some(([dx, dy]) => (mask.at(x + dx, y + dy)?.z ?? -Infinity) > z);
}

function litColor(mask, tall, x, y, cell, salt) {
    const { ramp } = cell;
    let tone = (cell.tone ?? (ramp.length - 1) * 0.55) + (lightAt(mask, tall, x, y, cell) - LIGHT[2]) * (cell.contrast ?? 4);
    tone += BAYER[(x & 1) + (y & 1) * 2] * (cell.dither ?? 0.7);
    tone += (hash(x, y, salt) - 0.5) * (cell.grain ?? 0);
    if (underSomething(mask, x, y, cell)) tone -= SEAM_SHADOW;
    return ramp[Math.min(ramp.length - 1, Math.max(0, Math.round(tone)))];
}

function colorOf(mask, tall, x, y, salt) {
    const cell = mask.at(x, y);
    if (cell.color) return cell.color;
    if (cell.fixed !== undefined) return cell.ramp[cell.fixed];
    return litColor(mask, tall, x, y, cell, salt);
}

/** The outline of an empty pixel next to the sprite: the darkest tone of its neighbour. */
function edgeOf(mask, x, y, outline) {
    if (!outline) return null;
    const near = SIDES.map(([dx, dy]) => mask.at(x + dx, y + dy)).filter(Boolean);
    if (near.length === 0) return null;
    if (outline !== 'auto') return outline;
    const ramped = near.find((cell) => cell.ramp && cell.outline !== false);
    return ramped ? ramped.ramp[0] : INK;
}

/**
 * @param {string[]} rows
 * @param {Record<string, object>} materials letter to material; other letters are empty
 * @param {{outline?: string|false, salt?: number}} [options] outline 'auto' takes the hue of the part
 * @returns {HTMLCanvasElement}
 */
export function shade(rows, materials, { outline = 'auto', salt = 0 } = {}) {
    const mask = new Mask(rows, materials);
    const tall = heights(mask);
    const pad = outline ? 1 : 0;
    const canvas = makeCanvas(mask.w + pad * 2, mask.h + pad * 2);
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(canvas.width, canvas.height);
    for (let y = -pad; y < mask.h + pad; y++) {
        for (let x = -pad; x < mask.w + pad; x++) {
            const color = mask.at(x, y) ? colorOf(mask, tall, x, y, salt) : edgeOf(mask, x, y, outline);
            if (!color) continue;
            const at = ((y + pad) * canvas.width + x + pad) * 4;
            image.data.set([...rgb(color), 255], at);
        }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
}
