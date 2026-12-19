import { pitch } from './Synth.js';
import { arrange } from './arrange.js';
import { SONGS } from './songs.js';

const LOOKAHEAD = 0.15;
const SCHEDULE_MS = 40;
const DANGER_SPEED = 0.8;
/** tiers of the combo that add the second voice, the extra hats and the high echo */
const VOICE_TIER = 1;
const HAT_TIER = 2;
const ECHO_TIER = 3;
const ECHO_STEPS = 3;

const ARRANGED = new Map(Object.entries(SONGS).map(([name, song]) => [name, { step: song.step, steps: arrange(song) }]));

/** Plays the songs in a loop, scheduled a little ahead on the audio clock. */
export class Music {
    #engine;
    #synth;
    #song = null;
    #at = 0;
    #next = 0;
    /** faster when the next row could be the last */
    danger = false;
    /** tier of the combo: the higher, the richer the music */
    heat = 0;

    constructor(engine, synth) {
        this.#engine = engine;
        this.#synth = synth;
        setInterval(() => this.#schedule(), SCHEDULE_MS);
    }

    /** @param {'title' | 'battle' | 'finale'} name */
    play(name) {
        const song = ARRANGED.get(name);
        if (this.#song === song) return;
        this.#song = song;
        this.#at = 0;
        this.#next = 0;
    }

    stop() {
        this.#song = null;
    }

    #schedule() {
        const { ready, now } = this.#engine;
        if (!ready || !this.#song) return;
        if (this.#next < now) this.#next = now + 0.05;
        while (this.#next < now + LOOKAHEAD) {
            const step = this.#song.step * (this.danger ? DANGER_SPEED : 1);
            this.#playStep(this.#song.steps[this.#at], this.#next, step);
            this.#next += step;
            this.#at = (this.#at + 1) % this.#song.steps.length;
        }
    }

    #playStep({ lead, bass, arp, second, drum }, at, step) {
        const out = this.#engine.music;
        if (lead) this.#sing(lead, at, step, out);
        if (bass !== null) this.#synth.tone({ type: 'triangle', from: pitch(bass), at, length: step * 1.5, volume: 0.36, out });
        if (second || this.heat >= VOICE_TIER) this.#synth.tone({ from: pitch(arp), at, length: step * 0.9, volume: 0.035 + this.heat * 0.004, out });
        this.#drum(drum, at, out);
        if (this.heat >= HAT_TIER && drum === '.') this.#drum('h', at, out);
    }

    #sing({ note, steps }, at, step, out) {
        const length = step * (steps + 0.7);
        this.#synth.tone({ from: pitch(note), at, length, volume: 0.1, out });
        if (this.heat >= ECHO_TIER) this.#synth.tone({ from: pitch(note + 12), at: at + step * ECHO_STEPS, length: step * 1.5, volume: 0.03, out });
    }

    #drum(kind, at, out) {
        if (kind === 'k') this.#synth.tone({ type: 'sine', from: 150, to: 40, at, length: 0.13, volume: 0.6, out });
        else if (kind === 's') this.#synth.noise({ at, length: 0.12, volume: 0.3, filter: 'bandpass', from: 1800, out });
        else if (kind === 'h') this.#synth.noise({ at, length: 0.035, volume: 0.12, filter: 'highpass', from: 7000, out });
    }
}
