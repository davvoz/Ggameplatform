/** Small geometry for round things. */

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Whether two circles overlap. */
export const touches = (a, radiusA, b, radiusB) => distance(a, b) < radiusA + radiusB;

/** Moves `body` toward `goal` by at most `step`; true when it arrives. */
export function approach(body, goal, step) {
    const gap = distance(body, goal);
    if (gap <= step) {
        body.x = goal.x;
        body.y = goal.y;
        return true;
    }
    body.x += ((goal.x - body.x) / gap) * step;
    body.y += ((goal.y - body.y) / gap) * step;
    return false;
}

/**
 * Seeded random numbers in [0, 1) (mulberry32), so that a run can be replayed
 * in the tests.
 */
export function makeRng(seed) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
