/** Every number that decides how the game plays. Times are in ticks (60 per second). */
export const TICK_RATE = 60;

export const COLS = 7;
/** a column longer than this when a new row arrives ends the run */
export const MAX_ROWS = 9;
/** rows below the line where a shot can still be placed to save the day */
export const OVERFLOW_ROWS = 2;
export const START_ROWS = 4;

export const MATCH = 3;
export const POP_TICKS = 17;
export const SETTLE_TICKS = 9;
export const SHOT_TICKS = 6;
/** a tap on a busy column is remembered for this long */
export const TAP_MEMORY = 24;

export const ROWS_PER_WAVE = 6;
const FIRST_INTERVAL = 6.5 * TICK_RATE;
const INTERVAL_DECAY = 0.9;
const MIN_INTERVAL = 1.1 * TICK_RATE;
/** with fewer aliens than this the next row comes at once */
export const LOW_BOARD = 14;
export const RUSH_TICKS = 14;
/** ...unless a column is longer than this: an extra row must never end a run */
export const RUSH_MAX_ROWS = 5;

export const GUN_CHARGE = 80;
export const BOLT_TICKS = 26;
export const STUN_TICKS = 70;

export const CLEAR_BONUS = 500;
const ALIEN_POINTS = 10;
const MAX_SIZE_BONUS = 8;
const MAX_CHAIN = 10;

/** hits that reach each tier of the combo, and what it does to the points */
export const COMBO_TIERS = [
    { hits: 3, multiplier: 2 },
    { hits: 6, multiplier: 3 },
    { hits: 10, multiplier: 4 },
    { hits: 15, multiplier: 5 },
    { hits: 22, multiplier: 6 },
];
const COMBO_FIRST_WINDOW = 4 * TICK_RATE;
const COMBO_MIN_WINDOW = 0.9 * TICK_RATE;
const COMBO_WINDOW_LOSS = 7;

/** Ticks to make the next explosion: a long combo burns faster. */
export function comboWindow(count) {
    return Math.max(COMBO_MIN_WINDOW, COMBO_FIRST_WINDOW - (count - 1) * COMBO_WINDOW_LOSS);
}

/** Ticks between two rows. */
export function rowInterval(wave) {
    return Math.max(MIN_INTERVAL, Math.round(FIRST_INTERVAL * INTERVAL_DECAY ** (wave - 1)));
}

/** How many alien species are in play. */
export function speciesCount(wave) {
    return wave >= 5 ? 5 : 4;
}

/** Wave that brings a special alien, its chance in each row and how much the chance grows. */
export const SPECIALS = [
    { kind: 'bomb', wave: 2, chance: 0.3, growth: 0.01, max: 0.4 },
    { kind: 'armor', wave: 3, chance: 0.35, growth: 0.06, max: 0.8 },
    { kind: 'gunner', wave: 4, chance: 0.3, growth: 0.04, max: 0.6 },
];

/** Points of one explosion: big groups and long chains are worth much more. */
export function blastPoints(size, chain) {
    const sizeBonus = Math.min(MAX_SIZE_BONUS, Math.max(1, size - MATCH + 1));
    const link = Math.min(MAX_CHAIN, chain);
    return size * ALIEN_POINTS * sizeBonus * ((link * (link + 1)) / 2);
}
