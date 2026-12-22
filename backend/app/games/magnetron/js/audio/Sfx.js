/**
 * Synthesised sound effects, on the mixer's 'sfx' channel. Before the audio
 * context starts (see Mixer.unlock), and at no volume, every sound is skipped.
 */

const MASTER = 0.35;

/** Each sound: tones (from, to Hz) and noise bursts, with offsets in seconds. */
const SOUNDS = {
    catch: [{ wave: 'square', from: 700, to: 1100, length: 0.05, volume: 0.07 }],
    full: [
        { wave: 'square', from: 1200, length: 0.06, volume: 0.1 },
        { wave: 'square', from: 1600, length: 0.1, volume: 0.1, at: 0.06 },
    ],
    fire: [
        { noise: 'bandpass', from: 2400, to: 300, length: 0.22, volume: 0.5 },
        { wave: 'sawtooth', from: 900, to: 120, length: 0.2, volume: 0.15 },
    ],
    hit: [{ wave: 'square', from: 300, to: 200, length: 0.05, volume: 0.12 }],
    kill: [
        { noise: 'lowpass', from: 1800, to: 200, length: 0.25, volume: 0.45 },
        { wave: 'square', from: 520, to: 90, length: 0.18, volume: 0.12 },
    ],
    combo: [523, 659, 784].map((from, i) => ({ wave: 'square', from, length: 0.09, volume: 0.1, at: i * 0.05 })),
    shoot: [{ wave: 'triangle', from: 900, to: 500, length: 0.08, volume: 0.08 }],
    block: [
        { wave: 'triangle', from: 1500, to: 900, length: 0.08, volume: 0.2 },
        { noise: 'highpass', from: 3000, length: 0.06, volume: 0.15 },
    ],
    crash: [{ noise: 'lowpass', from: 900, to: 100, length: 0.3, volume: 0.5 }],
    hurt: [
        { wave: 'sawtooth', from: 220, to: 60, length: 0.35, volume: 0.3 },
        { noise: 'lowpass', from: 1500, to: 150, length: 0.3, volume: 0.4 },
    ],
    death: [
        { noise: 'lowpass', from: 1500, to: 60, length: 0.9, volume: 0.7 },
        { wave: 'square', from: 400, to: 40, length: 0.8, volume: 0.2 },
    ],
    best: [523, 659, 784, 1047].map((from, i) => ({ wave: 'square', from, length: 0.14, volume: 0.15, at: i * 0.09 })),
    tick: [{ wave: 'square', from: 1400, length: 0.02, volume: 0.05 }],
    comboUp: [659, 784, 988, 1319].map((from, i) => ({ wave: 'square', from, length: 0.1, volume: 0.12, at: i * 0.06 })),
    comboLost: [{ wave: 'triangle', from: 520, to: 160, length: 0.3, volume: 0.1 }],
    drop: [
        { wave: 'triangle', from: 1500, to: 2200, length: 0.07, volume: 0.08 },
        { wave: 'triangle', from: 1900, to: 2600, length: 0.07, volume: 0.08, at: 0.08 },
    ],
    perk: [523, 659, 784, 1047, 1319].map((from, i) => ({ wave: 'square', from, length: 0.09, volume: 0.12, at: i * 0.045 })),
    perkEnd: [{ wave: 'triangle', from: 800, to: 300, length: 0.18, volume: 0.08 }],
    nova: [
        { noise: 'lowpass', from: 3000, to: 60, length: 0.9, volume: 0.8 },
        { wave: 'sawtooth', from: 220, to: 40, length: 0.7, volume: 0.22 },
        { wave: 'square', from: 1047, to: 2093, length: 0.3, volume: 0.07 },
    ],
    shieldBreak: [
        { noise: 'highpass', from: 5000, to: 1500, length: 0.25, volume: 0.3 },
        { wave: 'triangle', from: 1400, to: 500, length: 0.22, volume: 0.12 },
    ],
    bossIn: [0, 0.3, 0.6].map((at) => ({ wave: 'sawtooth', from: 440, to: 220, length: 0.25, volume: 0.16, at })),
    bossDown: [
        { noise: 'lowpass', from: 2500, to: 50, length: 1.4, volume: 0.8 },
        { wave: 'sawtooth', from: 300, to: 30, length: 1.2, volume: 0.22 },
        ...[523, 659, 784, 1047].map((from, i) => ({ wave: 'square', from, length: 0.16, volume: 0.12, at: 0.7 + i * 0.09 })),
    ],
    pulse: [
        { wave: 'sine', from: 160, to: 50, length: 0.35, volume: 0.3 },
        { noise: 'bandpass', from: 1200, to: 300, length: 0.2, volume: 0.12 },
    ],
    bossPhase: [0, 0.16, 0.32, 0.48].map((at, i) => ({ wave: 'sawtooth', from: i % 2 ? 330 : 494, length: 0.14, volume: 0.13, at })),
    shed: [
        { noise: 'highpass', from: 3000, to: 900, length: 0.25, volume: 0.25 },
        { wave: 'square', from: 220, to: 110, length: 0.18, volume: 0.1 },
    ],
    enrage: [0, 0.12].map((at) => ({ wave: 'sawtooth', from: 180, to: 360, length: 0.2, volume: 0.14, at })),
    mineBurst: [
        { noise: 'lowpass', from: 1800, to: 200, length: 0.3, volume: 0.35 },
        { wave: 'square', from: 900, to: 300, length: 0.12, volume: 0.06 },
    ],
    split: [{ wave: 'triangle', from: 700, to: 1400, length: 0.1, volume: 0.1 }],
    checkpoint: [392, 523, 659, 784, 1047, 1319, 1568].map((from, i) => ({ wave: 'square', from, length: 0.2, volume: 0.13, at: i * 0.1 })),
    heal: [659, 880, 1175].map((from, i) => ({ wave: 'triangle', from, length: 0.12, volume: 0.15, at: i * 0.07 })),
    stageClear: [392, 523, 659, 784, 1047].map((from, i) => ({ wave: 'square', from, length: 0.16, volume: 0.13, at: i * 0.08 })),
    learn: [
        { wave: 'square', from: 523, to: 1047, length: 0.25, volume: 0.14 },
        { wave: 'triangle', from: 1568, to: 2093, length: 0.2, volume: 0.1, at: 0.12 },
    ],
    deny: [{ wave: 'square', from: 180, to: 140, length: 0.12, volume: 0.1 }],
    impact: [{ noise: 'lowpass', from: 700, to: 120, length: 0.1, volume: 0.12 }],
    skid: [{ noise: 'highpass', from: 2500, to: 1200, length: 0.06, volume: 0.05 }],
    bump: [{ noise: 'lowpass', from: 400, to: 120, length: 0.07, volume: 0.06 }],
    forkIn: [0, 0.18].map((at) => ({ wave: 'triangle', from: 988, length: 0.12, volume: 0.12, at })),
    route: [
        { noise: 'bandpass', from: 400, to: 3000, length: 0.5, volume: 0.35 },
        { wave: 'square', from: 392, to: 784, length: 0.3, volume: 0.1 },
    ],
    won: [523, 659, 784, 1047, 784, 1047, 1319].map((from, i) => ({ wave: 'square', from, length: 0.18, volume: 0.14, at: i * 0.11 })),
    echo: [{ noise: 'bandpass', from: 1800, to: 300, length: 0.16, volume: 0.25 }],
    blast: [{ noise: 'lowpass', from: 1400, to: 90, length: 0.3, volume: 0.4 }],
    splinter: [{ wave: 'triangle', from: 1800, to: 900, length: 0.06, volume: 0.1 }],
    blade: [{ noise: 'highpass', from: 4000, to: 2000, length: 0.08, volume: 0.2 }],
    eat: [{ wave: 'triangle', from: 400, to: 1200, length: 0.08, volume: 0.1 }],
    mirror: [{ wave: 'triangle', from: 2000, to: 2600, length: 0.08, volume: 0.12 }],
    stand: [
        { wave: 'sawtooth', from: 110, to: 440, length: 0.6, volume: 0.2 },
        { noise: 'lowpass', from: 3000, to: 60, length: 0.9, volume: 0.6 },
    ],
    click: [{ wave: 'square', from: 880, length: 0.04, volume: 0.1 }],
    go: [{ wave: 'square', from: 784, to: 1568, length: 0.2, volume: 0.15 }],
};

export class Sfx {
    #volume = 1;
    #mixer;

    /** @param {import('./Mixer.js').Mixer} mixer */
    constructor(mixer) {
        this.#mixer = mixer;
        mixer.level('sfx', MASTER);
    }

    get volume() {
        return this.#volume;
    }

    /** From 0, silent, to 1. */
    set volume(level) {
        this.#volume = Math.max(0, Math.min(1, level));
        this.#mixer.level('sfx', MASTER * this.#volume);
    }

    /**
     * @param {string} name
     * @param {number} [pitch] multiplies every tone, e.g. to climb as the magnet fills
     */
    play(name, pitch = 1) {
        const parts = SOUNDS[name];
        const ctx = this.#mixer.ctx;
        if (!parts || this.#volume <= 0 || !ctx) return;
        const now = ctx.currentTime;
        for (const part of parts) {
            if (part.noise) this.#burst(ctx, part, now + (part.at ?? 0));
            else this.#tone(ctx, part, now + (part.at ?? 0), pitch);
        }
    }

    #tone(ctx, { wave, from, to = from, length, volume }, at, pitch) {
        const osc = ctx.createOscillator();
        osc.type = wave;
        osc.frequency.setValueAtTime(from * pitch, at);
        if (to !== from) osc.frequency.exponentialRampToValueAtTime(to * pitch, at + length);
        osc.connect(this.#fade(ctx, at, length, volume));
        osc.start(at);
        osc.stop(at + length + 0.02);
    }

    #burst(ctx, { noise, from, to = from, length, volume }, at) {
        const source = ctx.createBufferSource();
        source.buffer = this.#mixer.noise;
        const filter = ctx.createBiquadFilter();
        filter.type = noise;
        filter.frequency.setValueAtTime(from, at);
        if (to !== from) filter.frequency.exponentialRampToValueAtTime(to, at + length);
        source.connect(filter).connect(this.#fade(ctx, at, length, volume));
        source.start(at);
        source.stop(at + length + 0.02);
    }

    #fade(ctx, at, length, volume) {
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(volume, at);
        gain.gain.exponentialRampToValueAtTime(0.0008, at + length);
        gain.connect(this.#mixer.channel('sfx'));
        return gain;
    }
}
