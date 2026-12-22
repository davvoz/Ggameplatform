/**
 * The ground, painted a chunk of columns at a time from the very heights the
 * rules use, so what is seen is what is hit. Light from the top left: slopes
 * that face it are lit on their crust, the ones that turn away are dim; the
 * left faces of steps catch the light, the right ones fall into shadow. Rock
 * below the crust is layered, dithered, and set with gems. The underside of a
 * ceiling gets no sun: only a cool rim of bounced light. Pads are steel plates.
 * Spikes, the only ground that hurts, are teeth of glowing pink crystal, the
 * colour of enemy shots, on a crust that glows the same: danger reads at once.
 */
import { RAMPS } from '../../config/Ramps.js';
import { VIEW_H } from '../../config/Tuning.js';
import { hash, makeCanvas } from '../pixels.js';

/** columns in a chunk */
export const CHUNK = 64;
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => n / 16 - 0.47);
/** a gem may sit in each cell of this size */
const GEM_CELL = 7;
const GEM_SHARE = 0.1;
const CRUST = 3;
const PLATE = 2;
/** the crystal of the spikes, darkest first: the hue of everything that hurts */
const SPIKE = RAMPS.plasma;
/** the crust under spikes, glowing */
const HOT_CRUST = SPIKE.slice(0, 4);

const rgbOf = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));

/** Index into a ramp from a smooth tone, with ordered dither. */
function pick(ramp, tone, x, y) {
    const index = Math.round(tone + BAYER4[(x & 3) + (y & 3) * 4] * 0.9);
    return ramp[Math.max(0, Math.min(ramp.length - 1, index))];
}

/** Soft bands in the rock that wave a little along the ground. */
function strata(column, y) {
    const wave = Math.sin(column * 0.045) * 3 + Math.sin(column * 0.13 + 1) * 1.5;
    return Math.sin((y + wave) * 0.55) * 0.45 + (hash(column >> 1, y >> 1, 3) - 0.5) * 0.7;
}

/** The colour of a gem pixel here, or null: small diamonds, lit on their top left. */
function gemAt(column, y, gem) {
    const cx = Math.floor(column / GEM_CELL);
    const cy = Math.floor(y / GEM_CELL);
    if (hash(cx, cy, 11) > GEM_SHARE) return null;
    const dx = column - (cx * GEM_CELL + 3);
    const dy = y - (cy * GEM_CELL + 3);
    if (Math.abs(dx) + Math.abs(dy) > 1) return null;
    if (dx === 0 && dy === 0) return gem[2];
    return dx < 0 || dy < 0 ? gem[1] : gem[0];
}

/** One pixel of floor at depth `depth` below its top. */
function floorPixel(column, y, { top, left, right }, style) {
    const depth = y - top;
    const litWall = y < left;
    const darkWall = y < right;
    if (depth === 0) {
        const facing = (left > top ? 1 : 0) - (right > top ? 1 : 0);
        return style.crust[Math.max(0, Math.min(3, 2 + facing))];
    }
    if (depth < CRUST) return pick(style.crust, 1.6 - depth * 0.6 + (litWall ? 1 : 0), column, y);
    const gem = depth > 5 ? gemAt(column, y, style.gem) : null;
    if (gem) return gem;
    const wall = (litWall ? 1.3 : 0) - (darkWall ? 0.9 : 0);
    return pick(style.rock, 3.3 - depth * 0.05 + strata(column, y) + wall, column, y);
}

/** One pixel of ceiling at height `depth` above its underside: in shadow, with a faint rim. */
function ceilingPixel(column, y, { top, left, right }, style) {
    const depth = top - y;
    if (depth === 0) return style.crust[1];
    if (depth === 1) return pick(style.crust, 0.4, column, y);
    const gem = depth > 5 ? gemAt(column, y, style.gem) : null;
    if (gem) return gem;
    const wall = (y > left ? 0.8 : 0) - (y > right ? 0.6 : 0);
    return pick(style.rock, 2.1 - depth * 0.035 + strata(column, y) + wall, column, y);
}

/**
 * One pixel of a spike tooth, `fromTip` px from its tip: a white-hot tip, the
 * face toward the light (where the neighbour column is open) bright, a dark foot.
 */
function toothPixel(fromTip, height, litFace) {
    if (fromTip === 0) return height >= 4 ? SPIKE[4] : SPIKE[3];
    if (litFace) return SPIKE[3];
    return fromTip === height - 1 ? SPIKE[1] : SPIKE[2];
}

/** A pad's steel plate: rivets, and hazard stripes at both ends. */
function plateColor(column, row, pad) {
    const start = pad.column - Math.floor(pad.width / 2);
    const end = start + pad.width - 1;
    if (column === start || column === end) return RAMPS.hazard[1];
    if (row === 0) return column % 4 === 1 ? RAMPS.metal[4] : RAMPS.metal[3];
    return RAMPS.metal[1];
}

function padsIn(pads, from) {
    return pads.filter((pad) => pad.column + pad.width / 2 >= from && pad.column - pad.width / 2 < from + CHUNK);
}

/**
 * Paints the columns `from` to `from + CHUNK - 1`, or gives null when nothing
 * of them is on screen.
 * @param {(column: number) => {floor: number, ceiling: number, floorSpike: number, ceilingSpike: number}} heights
 * @param {{rock: string[], crust: string[], gem: string[]}} style
 * @param {{column: number, y: number, side: string, width: number}[]} pads
 */
export function paintChunk(heights, from, style, pads) {
    const columns = Array.from({ length: CHUNK + 2 }, (_, i) => heights(from + i - 1));
    if (columns.every(({ floor, ceiling }) => floor >= VIEW_H && ceiling < 0)) return null;
    const canvas = makeCanvas(CHUNK, VIEW_H);
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(CHUNK, VIEW_H);
    const put = (x, y, hex) => {
        if (y >= 0 && y < VIEW_H) image.data.set([...rgbOf(hex), 255], (y * CHUNK + x) * 4);
    };
    for (let i = 0; i < CHUNK; i++) paintColumn(put, i, from + i, columns.slice(i, i + 3), style);
    for (const pad of padsIn(pads, from)) paintPad(put, pad, from);
    ctx.putImageData(image, 0, 0);
    return canvas;
}

/**
 * One column of floor from its top down, and of ceiling from its underside up:
 * spike teeth first, where there are any, then the rock under them.
 */
function paintColumn(put, x, column, around, style) {
    paintFloor(put, x, column, around, style);
    paintCeiling(put, x, column, around, style);
}

function paintFloor(put, x, column, [left, here, right], style) {
    const rockTop = here.floor + here.floorSpike;
    for (let y = Math.max(0, here.floor); y < rockTop; y++) {
        put(x, y, toothPixel(y - here.floor, here.floorSpike, left.floor > y));
    }
    const look = here.floorSpike > 0 ? { ...style, crust: HOT_CRUST } : style;
    const edges = { top: rockTop, left: left.floor + left.floorSpike, right: right.floor + right.floorSpike };
    for (let y = Math.max(0, rockTop); y < VIEW_H; y++) put(x, y, floorPixel(column, y, edges, look));
}

function paintCeiling(put, x, column, [left, here, right], style) {
    const rockBottom = here.ceiling - here.ceilingSpike;
    for (let y = Math.min(VIEW_H - 1, here.ceiling); y > rockBottom; y--) {
        put(x, y, toothPixel(here.ceiling - y, here.ceilingSpike, left.ceiling < y));
    }
    const look = here.ceilingSpike > 0 ? { ...style, crust: HOT_CRUST } : style;
    const edges = { top: rockBottom, left: left.ceiling - left.ceilingSpike, right: right.ceiling - right.ceilingSpike };
    for (let y = Math.min(VIEW_H - 1, rockBottom); y >= 0; y--) put(x, y, ceilingPixel(column, y, edges, look));
}

function paintPad(put, pad, from) {
    const start = pad.column - Math.floor(pad.width / 2);
    for (let column = Math.max(start, from); column < Math.min(start + pad.width, from + CHUNK); column++) {
        for (let row = 0; row < PLATE; row++) put(column - from, pad.side === 'floor' ? pad.y + row : pad.y - row, plateColor(column, row, pad));
    }
}
