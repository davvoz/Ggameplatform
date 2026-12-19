import { pitch } from './Synth.js';

const CHORD = [0, 4, 7, 12];

/** The sounds of the last mothership and of what follows its end: the same recipes as in Sfx.js. */
export const FINALE_SOUNDS = {
    // it falls like the others; then a heart, a rumble that climbs and a roar when the pieces are together (see RebirthView)
    bossBreak: (s, at) => {
        for (let i = 0; i < 6; i++) s.noise({ at: at + i * 0.17, length: 0.3, volume: 0.5, from: 2600, to: 60 });
        s.tone({ type: 'sawtooth', from: 400, to: 28, at, length: 1.1, volume: 0.18 });
        s.noise({ at: at + 1.06, length: 0.7, volume: 0.8, from: 1500, to: 40 });
        for (const beat of [1.5, 1.95, 2.3, 2.55, 2.75]) s.tone({ type: 'sine', from: 95, to: 38, at: at + beat, length: 0.16, volume: 0.7 });
        s.tone({ type: 'sawtooth', from: 40, to: 420, at: at + 1.9, length: 1.1, volume: 0.12 });
        s.noise({ at: at + 3, length: 0.8, volume: 0.7, from: 2400, to: 60 });
        for (const note of [40, 46, 52]) s.tone({ type: 'sawtooth', from: pitch(note), to: pitch(note - 5), at: at + 3, length: 1, volume: 0.16 });
    },
    bossBorn: (s, at) => {
        for (const [i, note] of [52, 55, 58, 64].entries()) s.tone({ type: 'sawtooth', from: pitch(note), at: at + i * 0.07, length: 0.22, volume: 0.1 });
    },
    bossArm: (s, at) => {
        for (const [i, note] of [64, 70, 76].entries()) s.tone({ from: pitch(note), at: at + 0.2 + i * 0.08, length: 0.1, volume: 0.1 });
    },
    bossForge: (s, at) => {
        for (let i = 0; i < 2; i++) s.tone({ type: 'triangle', from: 900 + i * 260, to: 700, at: at + 0.1 + i * 0.1, length: 0.18, volume: 0.25 });
        s.noise({ at: at + 0.1, length: 0.18, volume: 0.25, filter: 'highpass', from: 3500 });
    },
    // each beat of her heart is stronger and higher
    meltdown: (s, at, level) => {
        s.tone({ type: 'sine', from: 80 + level * 9, to: 34, at, length: 0.2, volume: 0.7 });
        s.noise({ at, length: 0.16 + level * 0.02, volume: 0.15 + level * 0.04, from: 700 + level * 260, to: 90 });
        s.tone({ type: 'sawtooth', from: 110 + level * 55, to: 130 + level * 75, at, length: 0.16, volume: 0.05 });
    },
    finaleBoom: (s, at) => {
        s.noise({ at, length: 2.2, volume: 1, from: 5200, to: 34 });
        s.tone({ type: 'sine', from: 170, to: 22, at, length: 1.6, volume: 0.9 });
        for (const step of CHORD) s.tone({ type: 'sawtooth', from: pitch(55 + step), at: at + 0.1, length: 1.6, volume: 0.06 });
    },
    slam: (s, at) => {
        s.tone({ type: 'sine', from: 150, to: 38, at: at + 0.12, length: 0.25, volume: 0.6 });
        s.noise({ at: at + 0.12, length: 0.25, volume: 0.25, filter: 'highpass', from: 4200, to: 2000 });
    },
    medal: (s, at, level) => {
        s.tone({ type: 'triangle', from: 260, to: 90, at, length: 0.16, volume: 0.45 });
        for (const step of CHORD) s.tone({ from: pitch(60 + level * 2 + step), at: at + 0.05, length: 0.22, volume: 0.05 });
    },
    tick: (s, at, level) => s.tone({ from: pitch(72 + (level % 12)), at, length: 0.04, volume: 0.06 }),
    rocket: (s, at) => s.tone({ type: 'sine', from: 420, to: 1500, at, length: 0.42, volume: 0.06 }),
    firework: (s, at, level) => {
        s.noise({ at, length: 0.55, volume: 0.32, from: 2800, to: 90 });
        s.tone({ type: 'sine', from: 130, to: 40, at, length: 0.22, volume: 0.35 });
        for (let i = 0; i < 3; i++) s.tone({ from: pitch(76 + [0, 3, 7, 10, 12][(level + i) % 5]), at: at + 0.1 + i * 0.06, length: 0.07, volume: 0.04 });
    },
};
