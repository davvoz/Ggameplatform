/** Every number that shapes how the game plays. */

export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;

/** logical height in game pixels; the width follows the screen */
export const VIEW_H = 160;
/** narrower than this the field does not fit: the phone must turn */
export const MIN_ASPECT = 1.25;

export const SHIP = {
    radius: 5,
    /** px/s, the same however many rocks it carries */
    speed: 260,
    margin: 10,
    hull: 3,
    /** seconds of blinking after a hit */
    guard: 1.6,
    /** ship movement for a finger movement: about half the field's height takes the ship across it */
    gain: 2,
};

export const MAGNET = {
    range: 44,
    /** px/s of a pulled rock */
    pull: 230,
    capacity: 16,
    orbitBase: 11,
    orbitPerRock: 0.7,
    /** rad/s */
    spin: 3.2,
    /** seconds a scattered rock cannot be pulled back */
    loose: 0.9,
    scatter: 110,
};

export const VOLLEY = { speed: 320, spread: 2.6, radius: 3 };

export const ROCK = { radius: 4 };

export const ENEMY_SHOT = { speed: 95, radius: 2 };

export const COMBO = {
    /** seconds a combo lives without a new kill */
    window: 3,
    /** kills for each step of the multiplier */
    perStep: 5,
    maxMultiplier: 5,
    /** every this many kills in one combo, a perk capsule drops */
    dropEvery: 12,
};

/** Perk capsules: pulled by the magnet like rocks, but never carried. */
export const CAPSULE = {
    radius: 6,
    /** px/s of drift to the left */
    speed: 34,
    /** seconds before the first one floats in, then between two */
    first: 10,
    every: 22,
};

/** Heart capsules: one floats in now and then, only while the ship is hurt. */
export const HEART = {
    /** seconds of flight with a missing heart before one comes */
    every: 20,
    /** points for a heart caught with the hull already whole */
    points: 50,
};
