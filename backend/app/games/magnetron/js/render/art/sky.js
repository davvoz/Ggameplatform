/**
 * The sky of a sector, painted once: a nebula band that wraps round
 * seamlessly, star fields, a giant planet on the horizon. Ordered dither between the tones keeps
 * it pixel art instead of a smooth gradient.
 */
import { VIEW_H } from '../../config/Tuning.js';
import { hash, makeCanvas } from '../pixels.js';

/** width of a nebula tile: its noise wraps round at this width */
export const SKY_TILE = 384;
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => n / 16 - 0.47);

function smooth(t) {
    return t * t * (3 - 2 * t);
}

/** Value noise that wraps round every `cells` cells across the tile. */
function noise(x, y, cells, salt) {
    const size = SKY_TILE / cells;
    const gx = x / size;
    const gy = y / size;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const at = (i, j) => hash(((i % cells) + cells) % cells, j, salt);
    const fx = smooth(gx - x0);
    const fy = smooth(gy - y0);
    const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
    const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
    return top * (1 - fy) + bottom * fy;
}

function clouds(x, y, salt) {
    return noise(x, y, 4, salt) * 0.5 + noise(x, y, 8, salt + 1) * 0.3 + noise(x, y, 24, salt + 2) * 0.2;
}

/** How bright the nebula is at a pixel, 0 to 1: a band that winds across the middle. */
function glow(x, y, salt) {
    const wind = Math.sin((x / SKY_TILE) * Math.PI * 2 + salt) * 22 + Math.sin((x / SKY_TILE) * Math.PI * 6 + salt * 2) * 8;
    const band = Math.max(0, 1 - Math.abs(y - VIEW_H * 0.55 - wind) / (VIEW_H * 0.42));
    return clouds(x, y, salt) * 0.8 + band * 0.75 - 0.42;
}

/** @param {string[]} ramp darkest first */
export function nebulaTile(ramp, salt) {
    const canvas = makeCanvas(SKY_TILE, VIEW_H);
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(SKY_TILE, VIEW_H);
    const colors = ramp.map((hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)));
    for (let y = 0; y < VIEW_H; y++) {
        for (let x = 0; x < SKY_TILE; x++) {
            const tone = glow(x, y, salt) * ramp.length + BAYER4[(x & 3) + (y & 3) * 4] * 0.9;
            const color = colors[Math.min(ramp.length - 1, Math.max(0, Math.round(tone)))];
            image.data.set([...color, 255], (y * SKY_TILE + x) * 4);
        }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
}

/** A layer of single-dot stars over the same width, so it wraps too. */
export function starTile(count, colors, salt) {
    const canvas = makeCanvas(SKY_TILE, VIEW_H);
    const ctx = canvas.getContext('2d');
    for (let i = 0; i < count; i++) {
        ctx.fillStyle = colors[Math.floor(hash(i, salt, 1) * colors.length)];
        ctx.fillRect(Math.floor(hash(i, salt, 2) * SKY_TILE), Math.floor(hash(i, salt, 3) * VIEW_H), 1, 1);
    }
    return canvas;
}

/** radius of the giant planet and how much of it rises over the bottom edge */
export const HORIZON = { radius: 420, rise: 30 };
/** rows of thin atmospheric glow above the limb */
const HALO = 3;

/** The atmosphere: a lit rim, brightest towards the light (top left), and a dithered glow just outside it. */
function limbTone(depth, side, threshold) {
    if (depth < 0) return -depth <= HALO * (0.5 + side) * (1 - threshold) ? 1 + side : -1;
    if (depth < 1) return 2 + side * 3;
    return null;
}

/** The planet's night mass: dark bands that follow its curve, a little light bleeding in near the limb. */
function bodyTone(depth, side, x, salt) {
    const bands = Math.sin(depth * 0.45 + Math.sin(x * 0.021 + salt) * 1.6) * 0.45;
    return 0.55 + side * 1.6 * Math.exp(-depth / 7) + bands;
}

/**
 * The top of a planet far bigger than the screen, seen as a horizon along the
 * bottom edge: a dark curved mass with a thin lit rim of atmosphere. Only a
 * sliver shows and it never has a full outline, so it reads as distant scenery,
 * not as something to shoot.
 * @param {string[]} ramp darkest first
 */
export function horizonArt(ramp, salt = 0) {
    const { radius, rise } = HORIZON;
    const half = Math.ceil(Math.sqrt(2 * radius * (rise + HALO)));
    const width = half * 2 + 1;
    const height = rise + HALO;
    const canvas = makeCanvas(width, height);
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(width, height);
    const colors = ramp.map((hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)));
    const centreY = radius + HALO;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const depth = radius - Math.hypot(x - half, y - centreY);
            const side = Math.min(1, Math.max(0, 0.5 - ((x - half) / half) * 0.6));
            const threshold = BAYER4[(x & 3) + (y & 3) * 4] + 0.47;
            const tone = limbTone(depth, side, threshold) ?? bodyTone(depth, side, x, salt);
            if (tone < 0) continue;
            const index = Math.min(ramp.length - 1, Math.max(0, Math.round(tone + BAYER4[(x & 3) + (y & 3) * 4] * 0.8)));
            image.data.set([...colors[index], 255], (y * width + x) * 4);
        }
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
}
