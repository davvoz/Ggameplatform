/** The colours of the game. Few and loud, on a very dark sky. */
export const C = Object.freeze({
    ink: '#0b0a1a',
    night: '#14122b',
    dusk: '#231d47',
    white: '#ffffff',
    grey: '#9aa3c4',
    steel: '#c3cbe6',
    steelDark: '#5b6390',
    red: '#ff3b54',
    orange: '#ff9d2e',
    gold: '#ffe14a',
    cyan: '#35d6ff',
});

/** Main, light and dark tone of each species. */
export const SPECIES_TONES = [
    { main: '#ff3b54', light: '#ff9aa0', dark: '#b01240' },
    { main: '#2fb9ff', light: '#a6ecff', dark: '#1560c8' },
    { main: '#4fe05a', light: '#c4ff9c', dark: '#13934f' },
    { main: '#ffd02e', light: '#fff6a8', dark: '#e0801c' },
    { main: '#c65bff', light: '#f0b8ff', dark: '#7020c4' },
];

/** The world behind the waves, in turn: almost black, with one hue. Only `glow` is bright, in tiny amounts. */
export const THEMES = [
    { sky: '#07070f', circuit: '#13132b', line: '#2c2a66', glow: '#6a63dc' },
    { sky: '#050b10', circuit: '#0c1e29', line: '#124b5a', glow: '#27a9b8' },
    { sky: '#0c0610', circuit: '#220f2a', line: '#551d57', glow: '#bb43a8' },
    { sky: '#060c0a', circuit: '#0e221b', line: '#1a503b', glow: '#3bab78' },
];

export const CHAIN_COLORS = [C.white, C.gold, C.orange, C.red, '#ff6ad5', C.cyan];

export const RAINBOW = [C.red, C.orange, C.gold, '#4fe05a', C.cyan, '#c65bff', '#ff6ad5'];

/** Name and colour of each tier of the combo; the last one takes every colour. */
export const COMBO_LOOKS = [
    { name: 'GREAT!', color: C.cyan },
    { name: 'SUPER!', color: '#4fe05a' },
    { name: 'INSANE!', color: C.gold },
    { name: 'COSMIC!', color: '#ff6ad5' },
    { name: 'GODLIKE!', color: null },
];

const RAINBOW_TICKS = 7;

/** Colour of a tier (0 is no tier) at some moment. */
export function comboColor(tier, age) {
    if (tier === 0) return C.white;
    return COMBO_LOOKS[tier - 1].color ?? RAINBOW[Math.floor(age / RAINBOW_TICKS) % RAINBOW.length];
}
