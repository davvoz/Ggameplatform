import { C, SPECIES_TONES } from '../config/Palette.js';
import { Kind } from '../sim/Alien.js';
import { BITS } from './bitData.js';
import { PixelCanvas } from './PixelCanvas.js';
import { ALIENS, ARROW, BOMB, FINGER, HELMET, ROCKET_ACROSS, ROCKET_UP, SHIP } from './spriteData.js';

const FIXED_INKS = { o: C.white, x: C.ink, s: C.steel, d: C.steelDark, r: C.red, n: C.orange, y: C.gold, c: C.cyan, '-': '#a3123c' };
const CHUNK = 2;
/** how a rocket that flies along its column is called here */
const UPRIGHT = `${Kind.ROCKET}-up`;
const HALO = 2;

/**
 * @typedef {Object} Sprite
 * @property {HTMLCanvasElement} canvas
 * @property {HTMLCanvasElement} flash the same shape, all white
 * @property {HTMLCanvasElement} halo a thick bright contour, HALO pixels larger on each side
 * @property {{x: number, y: number, color: string}[]} chunks the blocks it breaks into
 */

/** Every figure, painted from text when the game loads. */
export class Sprites {
    #aliens = new Map();
    /** @type {Map<string, HTMLCanvasElement[]>} */
    #bits = new Map();
    /** @type {Sprite} */
    ship = bake([paint(SHIP, FIXED_INKS)]);
    /** @type {Sprite} */
    finger = bake([paint(FINGER, FIXED_INKS)]);
    /** where a rocket flies: left and right, up and down */
    arrows = {
        across: [turned(ARROW), turned([...ARROW].reverse())].map((rows) => contoured(rows, FIXED_INKS)),
        upright: [ARROW, [...ARROW].reverse()].map((rows) => contoured(rows, FIXED_INKS)),
    };
    /** left and right, for when the armour breaks */
    helmetHalves = [HELMET, HELMET.map(reverse)].map((rows) => contoured(rows, FIXED_INKS));

    constructor() {
        SPECIES_TONES.forEach((tones, species) => {
            const inks = { ...FIXED_INKS, '#': tones.main };
            const bitInks = { ...inks, '+': tones.light, '-': tones.dark };
            for (const [name, frames] of Object.entries(BITS)) {
                this.#bits.set(`${name}${species}`, frames.map((rows) => contoured(rows, bitInks)));
            }
            for (const frame of [0, 1]) {
                const body = shade(paint(poseOf(ALIENS[species], frame), inks), tones);
                this.#aliens.set(`${Kind.NORMAL}${species}${frame}`, bake([body]));
                const fire = { ...inks, r: tones.dark, n: frame ? C.gold : C.orange, y: frame ? C.white : C.gold };
                this.#aliens.set(`${Kind.ROCKET}${species}${frame}`, bake([shade(PixelCanvas.fromRows(ROCKET_ACROSS, fire), tones)]));
                this.#aliens.set(`${UPRIGHT}${species}${frame}`, bake([shade(paint(ROCKET_UP, fire), tones)]));
                this.#aliens.set(`${Kind.ARMOR}${species}${frame}`, bake([body, withEyes(paint(HELMET, inks), tones, frame)]));
                // a bomb has no species: the second frame only lights the fuse
                const fuse = { ...FIXED_INKS, x: '#4a4684', y: frame ? C.gold : C.red, r: frame ? C.orange : C.red };
                this.#aliens.set(`${Kind.BOMB}${species}${frame}`, bake([paint(BOMB, fuse)]));
            }
        });
    }

    /** @returns {Sprite} */
    alien({ kind, species, upright }, frame) {
        return this.#aliens.get(`${upright ? UPRIGHT : kind}${species}${frame}`);
    }

    /** @returns {HTMLCanvasElement[]} the frames of a small drawing, in the colours of a species */
    bit(name, species = 0) {
        return this.#bits.get(`${name}${species}`);
    }
}

function poseOf({ body, legs }, frame) {
    return frame === 0 ? body : [...body.slice(0, -legs.length), ...legs];
}

const reverse = (row) => [...row].reverse().join('');

/** Rows become columns: what pointed up points left. */
export const turned = (rows) => [...rows[0]].map((_, x) => rows.map((row) => row[x]).join(''));

/** Text to pixels, mirrored on the vertical axis. */
function paint(rows, inks) {
    return PixelCanvas.fromRows(rows.map((row) => row + reverse(row)), inks);
}

const contoured = (rows, inks) => PixelCanvas.fromRows(rows, inks).outline(C.ink).toCanvas();

/** The shape of a figure made thicker, all white. */
function haloOf(pixels) {
    const halo = new PixelCanvas(pixels.w + HALO * 2, pixels.h + HALO * 2);
    pixels.each((x, y, color) => color && halo.set(x + HALO, y + HALO, C.white));
    for (let i = 0; i < HALO; i++) halo.outline(C.white);
    return halo.toCanvas();
}

/** Light on the upper edges, shadow on the lower ones. */
function shade(pixels, tones) {
    const changes = [];
    pixels.each((x, y, color) => {
        if (color !== tones.main) return;
        if (!pixels.get(x, y - 1)) changes.push([x, y, tones.light]);
        else if (!pixels.get(x, y + 1) || !pixels.get(x, y + 2)) changes.push([x, y, tones.dark]);
    });
    for (const [x, y, color] of changes) pixels.set(x, y, color);
    return pixels;
}

/** The colour of the prisoner glows through the slit of the helmet. */
function withEyes(pixels, tones, frame) {
    for (const x of [4, 5, 10, 11]) {
        pixels.set(x, 7, tones.main);
        pixels.set(x, 8, frame ? tones.light : tones.main);
    }
    return pixels;
}

/** Put the layers together, add the contour and the variants. */
function bake(layers) {
    const [{ w, h }] = layers;
    const pixels = new PixelCanvas(w, h);
    for (const layer of layers) layer.each((x, y, color) => color && pixels.set(x, y, color));
    const chunks = chunksOf(pixels);
    pixels.outline(C.ink);
    const flash = new PixelCanvas(w, h);
    pixels.each((x, y, color) => color && flash.set(x, y, C.white));
    return { canvas: pixels.toCanvas(), flash: flash.toCanvas(), halo: haloOf(pixels), chunks };
}

function chunksOf(pixels) {
    const chunks = [];
    pixels.each((x, y, color) => {
        if (color && color !== C.ink && x % CHUNK === 0 && y % CHUNK === 0) chunks.push({ x: x - pixels.w / 2, y: y - pixels.h / 2, color });
    });
    return chunks;
}
