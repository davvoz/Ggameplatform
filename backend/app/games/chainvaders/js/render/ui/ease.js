/** Curves and timing of the menus' animations. */

/** How far an animation is, 0 to 1. Every time is in ticks. */
export function progress(age, start, length) {
    return Math.min(1, Math.max(0, (age - start) / length));
}

export const outCubic = (t) => 1 - (1 - t) ** 3;

/** Goes a little too far, then settles: things landing. */
export function outBack(t) {
    const c = 1.70158;
    return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
}

export const blink = (age, period = 50) => age % period < period * 0.65;
