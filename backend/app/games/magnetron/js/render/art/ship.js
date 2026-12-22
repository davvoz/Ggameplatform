/** The player's ship, facing right: hull, swept wings, glass, and the red magnet at the nose. */
import { RAMPS } from '../../config/Ramps.js';
import { shade } from './shade.js';

const MATERIALS = {
    h: { ramp: RAMPS.steel, round: 3, z: 1, tone: 3 },
    W: { ramp: RAMPS.wing, round: 2, volume: 'wing', tone: 3 },
    w: { ramp: RAMPS.bone, fixed: 3 },
    c: { ramp: RAMPS.glass, round: 2, volume: 'glass', z: 2, tone: 2.6, contrast: 5 },
    M: { ramp: RAMPS.magnet, round: 1, volume: 'magnet', z: 1, tone: 2.6 },
    n: { ramp: RAMPS.metal, round: 1, volume: 'nozzle', tone: 2 },
    e: { color: '#ffe08a' },
};

/** top half, from the wing tip down to the line above the middle */
const TOP = [
    '...WWW.............',
    '...WWWWW...........',
    '....WWWWWWW........',
    '....WWWWWWWW..MMMMw',
    '.nnhhhhhhhhhhMM....',
    'nnnhhhhhhhccchhh...',
];
const MIDDLE = 'ennhhhhhhhcccchhhhh';
const BLANK = '...................';

/** Level flight, and the ship rolled as it climbs or dives: the near wing looks bigger. */
function frames() {
    const level = [...TOP, MIDDLE, ...TOP.toReversed()];
    const climb = [BLANK, TOP[0], ...TOP.slice(2), MIDDLE, ...TOP.toReversed()];
    const dive = climb.toReversed();
    return { level, climb, dive };
}

/** @returns {{level: HTMLCanvasElement, climb: HTMLCanvasElement, dive: HTMLCanvasElement}} */
export function shipArt() {
    return Object.fromEntries(Object.entries(frames()).map(([name, rows]) => [name, shade(rows, MATERIALS)]));
}
