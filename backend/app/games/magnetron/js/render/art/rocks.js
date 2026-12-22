/**
 * Rocks: lumpy, cratered, lit from the top left. Each kind is painted turned
 * a step at a time, with the light kept still, so a spinning rock really turns.
 */
import { RAMPS } from '../../config/Ramps.js';
import { hash } from '../pixels.js';
import { Raster } from './raster.js';
import { shade } from './shade.js';

export const ROCK_FRAMES = 8;
const SIZE = 9;
const CORNERS = 9;

const MATERIALS = {
    r: { ramp: RAMPS.rock, round: 3, tone: 2.8, grain: 0.35, dither: 0.5 },
    c: { ramp: RAMPS.rock, fixed: 1 },
    l: { ramp: RAMPS.rock, fixed: 4 },
};

/** The outline of a kind of rock: corners round its centre, and its craters. */
function shape(kind) {
    const corners = Array.from({ length: CORNERS }, (_, i) => ({
        angle: (i / CORNERS) * Math.PI * 2,
        radius: 3.3 + hash(kind, i, 7) * 1.2,
    }));
    const crater = { angle: hash(kind, 1, 11) * Math.PI * 2, distance: 1.2 + hash(kind, 1, 13), wide: hash(kind, 1, 17) > 0.5 };
    return { corners, crater };
}

/** A crater: a dark pit with its lit far rim below and to the right, as the light comes from the top left. */
function mask({ corners, crater }, turn) {
    const middle = SIZE / 2;
    const at = (angle, distance) => [middle + Math.cos(angle + turn) * distance, middle + Math.sin(angle + turn) * distance];
    const raster = new Raster(SIZE, SIZE).polygon(corners.map(({ angle, radius }) => at(angle, radius)), 'r');
    const [cx, cy] = at(crater.angle, crater.distance).map(Math.floor);
    const pit = crater.wide ? [[cx, cy], [cx + 1, cy]] : [[cx, cy]];
    const rim = crater.wide ? [[cx, cy + 1], [cx + 1, cy + 1]] : [[cx + 1, cy + 1]];
    for (const [x, y] of pit) if (raster.get(x, y) === 'r') raster.set(x, y, 'c');
    for (const [x, y] of rim) if (raster.get(x, y) === 'r') raster.set(x, y, 'l');
    return raster.rows();
}

/**
 * @param {number} kind which rock
 * @param {string|'auto'} outline the rim: dark when drifting, glowing when held
 * @returns {HTMLCanvasElement[]} one picture a turning step
 */
export function rockArt(kind, outline = 'auto') {
    const form = shape(kind);
    return Array.from({ length: ROCK_FRAMES }, (_, i) => shade(mask(form, (i / ROCK_FRAMES) * Math.PI * 2), MATERIALS, { outline, salt: kind }));
}
