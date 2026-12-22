import { Instruments } from './Instruments.js';

/**
 * Plays Scores on the mixer's 'music' channel, round and round. Called every
 * frame, it books the notes of the next fraction of a second on the audio
 * clock, so the beat holds even when a frame comes late. When frames stop
 * (a hidden tab), the booked notes run out and the music falls silent; it
 * picks up where it was when frames come back.
 *
 * It holds several tracks and plays one; asked for another, it changes on
 * the next beat, so the groove never stumbles. A track starts from its top
 * the first time, and comes back at its loop, past its intro, after that;
 * one marked `fromStart` (a boss's) starts from its top each time, its intro
 * being its entrance. The first track, home, counts as heard.
 */

const MASTER = 0.15;
/** how far ahead notes are booked, in seconds */
const LOOKAHEAD = 0.2;
/** the gap before the first note, or after a stall */
const LEAD_IN = 0.06;
/** the level under the pause menu */
const DUCKED = 0.3;
const STEPS_PER_BEAT = 4;

export class Music {
    #mixer;
    /** @type {Record<string, import('./Score.js').Score>} */
    #tracks;
    #makeVoices;
    #voices = null;
    #home;
    /** the tracks played before */
    #heard = new Set();
    #playing;
    #wanted;
    #step = 0;
    /** when the next step is due, on the audio clock */
    #next = 0;
    #volume = 1;
    #ducked = false;

    /**
     * @param {import('./Mixer.js').Mixer} mixer
     * @param {Record<string, import('./Score.js').Score>} tracks the first is played first
     * @param {(ctx: AudioContext, out: AudioNode, noise: AudioBuffer) => {play: Function}} [makeVoices]
     */
    constructor(mixer, tracks, makeVoices = (ctx, out, noise) => new Instruments(ctx, out, noise)) {
        this.#mixer = mixer;
        this.#tracks = tracks;
        this.#makeVoices = makeVoices;
        this.#home = Object.keys(tracks)[0];
        this.#playing = this.#home;
        this.#heard.add(this.#home);
        this.#wanted = this.#home;
        this.#apply();
    }

    /** the track playing and the step it plays next */
    get track() {
        return this.#playing;
    }

    get step() {
        return this.#step;
    }

    get volume() {
        return this.#volume;
    }

    /** From 0, silent and stopped where it is, to 1. */
    set volume(level) {
        this.#volume = Math.max(0, Math.min(1, level));
        this.#apply();
    }

    /** Asks for a track; it starts on the next beat. */
    play(name) {
        if (!this.#tracks[name]) throw new Error(`no track ${name}`);
        this.#wanted = name;
    }

    /** Lowers the music, under a menu, or brings it back. */
    duck(on) {
        if (on === this.#ducked) return;
        this.#ducked = on;
        this.#apply();
    }

    /** Books the notes due before the clock is LOOKAHEAD further on. */
    update() {
        const ctx = this.#mixer.ctx;
        if (!ctx || ctx.state !== 'running' || this.#volume <= 0) return;
        if (!this.#voices) this.#voices = this.#makeVoices(ctx, this.#mixer.channel('music'), this.#mixer.noise);
        if (this.#next < ctx.currentTime) this.#next = ctx.currentTime + LEAD_IN;
        while (this.#next < ctx.currentTime + LOOKAHEAD) {
            if (this.#wanted !== this.#playing && this.#step % STEPS_PER_BEAT === 0) this.#change();
            const { steps, stepSeconds, loopAt } = this.#tracks[this.#playing];
            for (const note of steps[this.#step]) this.#voices.play(note, this.#next, stepSeconds);
            this.#step = this.#step + 1 < steps.length ? this.#step + 1 : loopAt;
            this.#next += stepSeconds;
        }
    }

    #change() {
        this.#playing = this.#wanted;
        const { loopAt, fromStart } = this.#tracks[this.#playing];
        this.#step = this.#heard.has(this.#playing) && !fromStart ? loopAt : 0;
        this.#heard.add(this.#playing);
    }

    #apply() {
        this.#mixer.level('music', MASTER * this.#volume * (this.#ducked ? DUCKED : 1));
    }
}
