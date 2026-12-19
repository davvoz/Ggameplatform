import { pitch } from './Synth.js';
import { FINALE_SOUNDS } from './finaleSounds.js';

const PENTATONIC = [0, 2, 4, 7, 9];
const MIN_GAP = 0.03;

/** Notes one after the other. */
function arpeggio(synth, at, notes, { gap, length, volume }) {
    notes.forEach((note, i) => synth.tone({ from: pitch(note), at: at + i * gap, length, volume }));
}

/** The sound effects. Each recipe gets the synth, the time and a level (chain, combo or tier). */
const RECIPES = {
    ...FINALE_SOUNDS,
    grab: (s, at) => s.tone({ from: 260, to: 980, at, length: 0.1, volume: 0.13 }),
    fire: (s, at) => {
        s.tone({ from: 900, to: 170, at, length: 0.1, volume: 0.16 });
        s.noise({ at, length: 0.07, volume: 0.22, filter: 'highpass', from: 2500 });
    },
    land: (s, at) => s.tone({ type: 'triangle', from: 190, to: 70, at, length: 0.09, volume: 0.4 }),
    deny: (s, at) => {
        s.tone({ from: 1500, at, length: 0.09, volume: 0.07 });
        s.tone({ from: 2130, at, length: 0.13, volume: 0.05 });
    },
    // every hit in a row starts higher
    match: (s, at, level) => {
        const notes = [0, 1, 2, 3].map((i) => level - 1 + i).map((step) => 67 + PENTATONIC[step % 5] + 12 * Math.floor(step / 5));
        arpeggio(s, at, notes, { gap: 0.05, length: 0.12, volume: 0.13 });
    },
    // a run of notes, a chord and a crash: a tone higher at every tier
    tier: (s, at, tier) => {
        const root = 62 + tier * 2;
        arpeggio(s, at, [0, 4, 7, 12, 16, 19].map((step) => root + step), { gap: 0.035, length: 0.1, volume: 0.1 });
        for (const step of [12, 16, 19]) s.tone({ type: 'sawtooth', from: pitch(root + step), at: at + 0.22, length: 0.55, volume: 0.07 });
        s.noise({ at: at + 0.22, length: 0.6, volume: 0.28, filter: 'highpass', from: 5000, to: 2500 });
        s.tone({ type: 'sine', from: 120, to: 32, at: at + 0.22, length: 0.4, volume: 0.6 });
    },
    lost: (s, at) => {
        s.tone({ from: 392, to: 110, at, length: 0.35, volume: 0.11 });
        s.noise({ at: at + 0.05, length: 0.2, volume: 0.2, from: 1400, to: 200 });
    },
    burst: (s, at, chain) => {
        s.noise({ at, length: 0.3 + Math.min(chain, 6) * 0.05, volume: 0.6, from: 2600, to: 70 });
        s.tone({ type: 'sine', from: 150, to: 34, at, length: 0.28, volume: 0.6 });
    },
    bomb: (s, at) => {
        s.noise({ at, length: 0.8, volume: 0.8, from: 1500, to: 40 });
        s.tone({ type: 'sine', from: 95, to: 25, at, length: 0.7, volume: 0.8 });
    },
    crack: (s, at) => {
        s.noise({ at, length: 0.12, volume: 0.35, filter: 'highpass', from: 3000 });
        s.tone({ from: 1900, to: 700, at, length: 0.14, volume: 0.07 });
    },
    row: (s, at) => {
        s.tone({ from: 82, to: 78, at, length: 0.1, volume: 0.16 });
        s.tone({ from: 65, to: 61, at: at + 0.11, length: 0.12, volume: 0.16 });
    },
    wave: (s, at) => arpeggio(s, at, [60, 64, 67, 72, 76], { gap: 0.07, length: 0.16, volume: 0.12 }),
    clear: (s, at) => arpeggio(s, at, [72, 76, 79, 84, 79, 84, 88], { gap: 0.07, length: 0.18, volume: 0.14 }),
    // it takes off with a whistle and leaves a roar behind
    rocket: (s, at) => {
        s.tone({ type: 'sawtooth', from: 240, to: 1900, at, length: 0.32, volume: 0.1 });
        s.noise({ at, length: 0.5, volume: 0.5, filter: 'bandpass', from: 500, to: 3600 });
        s.tone({ type: 'sine', from: 120, to: 32, at, length: 0.4, volume: 0.5 });
    },
    over: (s, at) => {
        s.noise({ at, length: 0.5, volume: 0.8, from: 1800, to: 40 });
        arpeggio(s, at + 0.15, [64, 60, 57, 52, 45], { gap: 0.14, length: 0.24, volume: 0.15 });
    },
    bossHit: (s, at) => {
        s.tone({ type: 'sawtooth', from: 520, to: 60, at, length: 0.35, volume: 0.2 });
        s.noise({ at, length: 0.35, volume: 0.6, from: 3200, to: 120 });
        arpeggio(s, at + 0.04, [76, 83], { gap: 0.06, length: 0.14, volume: 0.12 });
    },
    bossShield: (s, at) => {
        s.tone({ type: 'triangle', from: 1200, to: 1500, at, length: 0.2, volume: 0.16 });
        s.tone({ from: 210, to: 190, at, length: 0.2, volume: 0.1 });
    },
    bossAngry: (s, at) => {
        for (let i = 0; i < 3; i++) s.tone({ type: 'sawtooth', from: 220, to: 440, at: at + 0.25 + i * 0.26, length: 0.22, volume: 0.14 });
    },
    bossDown: (s, at) => {
        for (let i = 0; i < 6; i++) s.noise({ at: at + i * 0.17, length: 0.3, volume: 0.5, from: 2600, to: 60 });
        s.tone({ type: 'sawtooth', from: 400, to: 28, at, length: 1.1, volume: 0.18 });
        s.noise({ at: at + 1.06, length: 0.9, volume: 0.8, from: 1500, to: 40 });
    },
    // a whistle that falls
    bossDrop: (s, at) => s.tone({ type: 'sine', from: 1500, to: 320, at, length: 0.4, volume: 0.2 }),
    // birds around its head
    bossDizzy: (s, at) => {
        for (let i = 0; i < 4; i++) s.tone({ type: 'sine', from: 1150 + (i % 2) * 330, to: 1700 + (i % 2) * 330, at: at + 0.2 + i * 0.13, length: 0.1, volume: 0.14 });
        s.tone({ type: 'sawtooth', from: 300, to: 90, at, length: 0.5, volume: 0.12 });
    },
    // a bolt that springs off
    bossRivet: (s, at) => {
        s.tone({ type: 'triangle', from: 2300, to: 1500, at, length: 0.16, volume: 0.2 });
        s.tone({ from: 1250, to: 1900, at: at + 0.07, length: 0.08, volume: 0.07 });
    },
    // the iron slides away, and a bright call
    bossOpen: (s, at) => {
        s.noise({ at, length: 0.45, volume: 0.3, filter: 'bandpass', from: 400, to: 2400 });
        arpeggio(s, at + 0.16, [67, 74, 79, 86], { gap: 0.06, length: 0.16, volume: 0.13 });
    },
    // two heavy plates
    bossShut: (s, at) => {
        s.noise({ at, length: 0.2, volume: 0.5, from: 900, to: 80 });
        s.tone({ type: 'triangle', from: 320, to: 120, at, length: 0.35, volume: 0.35 });
        s.tone({ type: 'triangle', from: 480, to: 440, at: at + 0.03, length: 0.3, volume: 0.12 });
    },
    ready: (s, at) => arpeggio(s, at, [69, 69, 69], { gap: 0.35, length: 0.12, volume: 0.13 }),
    go: (s, at) => s.tone({ from: 880, at, length: 0.35, volume: 0.15 }),
    // the menus
    move: (s, at) => s.tone({ from: 620, at, length: 0.04, volume: 0.07 }),
    confirm: (s, at) => arpeggio(s, at, [72, 79], { gap: 0.05, length: 0.08, volume: 0.12 }),
    back: (s, at) => arpeggio(s, at, [74, 67], { gap: 0.05, length: 0.08, volume: 0.1 }),
    wipe: (s, at) => s.noise({ at, length: 0.22, volume: 0.12, filter: 'bandpass', from: 500, to: 2600 }),
    win: (s, at) => {
        arpeggio(s, at, [67, 72, 76, 79, 84], { gap: 0.08, length: 0.16, volume: 0.14 });
        for (const note of [72, 76, 79, 84]) s.tone({ type: 'sawtooth', from: pitch(note), at: at + 0.42, length: 0.6, volume: 0.06 });
    },
    // each star rings higher than the one before
    star: (s, at, level) => {
        arpeggio(s, at, [0, 7, 12].map((step) => 68 + level * 4 + step), { gap: 0.04, length: 0.14, volume: 0.12 });
        s.tone({ type: 'sine', from: 140, to: 50, at, length: 0.14, volume: 0.4 });
    },
};

/** Plays the effects; the same one never twice in the same instant. */
export class Sfx {
    #engine;
    #synth;
    #last = new Map();

    constructor(engine, synth) {
        this.#engine = engine;
        this.#synth = synth;
    }

    /** @param {string} name one of the recipes @param {number} [level] */
    play(name, level = 1) {
        if (!this.#engine.ready) return;
        const { now } = this.#engine;
        if (now - (this.#last.get(name) ?? -1) < MIN_GAP) return;
        this.#last.set(name, now);
        RECIPES[name](this.#synth, now, level);
    }
}
