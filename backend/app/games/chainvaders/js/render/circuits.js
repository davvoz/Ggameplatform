/** Distance between two lanes, and height of a step: a trace bends at 45 degrees. */
export const LANE = 10;
const START_CHANCE = 0.55;
const BEND_CHANCE = 0.3;
const MIN_STEPS = 3;

/**
 * The traces of a circuit board, growing upwards from a line. Two traces never touch.
 * @param {{w: number, bottom: number}} area
 * @param {() => number} random 0 to 1
 * @returns {{x: number, y: number}[][]} the pixels of each trace, from the bottom up
 */
export function growCircuits({ w, bottom }, random) {
    const lanes = Math.floor(w / LANE);
    const steps = Math.floor(bottom / LANE);
    const taken = new Set();
    const traces = [];
    for (let lane = 0; lane < lanes; lane++) {
        if (random() > START_CHANCE) continue;
        const length = MIN_STEPS + Math.floor(random() * (steps - MIN_STEPS));
        const trace = growTrace({ lane, length, lanes, bottom, taken }, random);
        if (trace.length >= MIN_STEPS * LANE) traces.push(trace);
    }
    return traces;
}

function growTrace({ lane, length, lanes, bottom, taken }, random) {
    const isFree = (at, step) => at >= 0 && at < lanes && !taken.has(`${at}:${step}`);
    const pixels = [];
    let at = lane;
    for (let step = 0; step < length && isFree(at, step); step++) {
        taken.add(`${at}:${step}`);
        const side = random() < 0.5 ? -1 : 1;
        // both lanes are kept for the step of the bend
        const bends = step > 0 && random() < BEND_CHANCE && isFree(at + side, step) && isFree(at + side, step + 1);
        if (bends) taken.add(`${at + side}:${step}`);
        for (let i = 0; i < LANE; i++) {
            pixels.push({ x: at * LANE + LANE / 2 + (bends ? side * i : 0), y: bottom - 1 - step * LANE - i });
        }
        if (bends) at += side;
    }
    return pixels;
}
