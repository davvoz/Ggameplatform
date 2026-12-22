/**
 * The band, in the voices of an old console: pulse waves of three widths, a
 * triangle, drums made of noise and falling sine, and a guitar: power chords
 * of detuned pulses through a fuzz. Each `play` schedules one note of a Score
 * at a time of the audio clock.
 */

/** Pitched voices: wave, loudness, the share of its length a note sounds, and extras. */
export const VOICES = {
    lead: { wave: 'pulse12', volume: 0.2, gate: 0.9, vibrato: true },
    echo: { wave: 'pulse12', volume: 0.2, gate: 0.8 },
    second: { wave: 'pulse25', volume: 0.15, gate: 0.92, vibrato: true },
    bell: { wave: 'triangle', volume: 0.4, gate: 1, ring: true },
    arp: { wave: 'pulse50', volume: 0.045, gate: 0.55 },
    bass: { wave: 'pulse25', volume: 0.09, gate: 0.85, body: 'triangle', lowpass: 1500 },
};

const DUTIES = { pulse12: 0.125, pulse25: 0.25, pulse50: 0.5 };
const HARMONICS = 48;
const ATTACK = 0.004;
const RELEASE = 0.012;
/** a held note drops to this share of its peak */
const SUSTAIN = 0.65;
const VIBRATO = { rate: 5.5, cents: 14, after: 0.16, minimum: 0.3 };

const DRUMS = {
    kick: { from: 160, to: 42, length: 0.16, volume: 0.45 },
    snare: { noise: 'bandpass', at: 1900, length: 0.13, volume: 0.4, tone: 185 },
    hat: { noise: 'highpass', at: 7500, length: 0.035, volume: 0.16 },
    open: { noise: 'highpass', at: 6500, length: 0.2, volume: 0.12 },
    crash: { noise: 'highpass', at: 4200, length: 1.1, volume: 0.14 },
};

/**
 * The guitar: each string two pulses a little apart, into a fuzz and a dark
 * speaker. A struck chord rings root, fifth and octave; a palm-muted chug
 * only root and fifth, short, through a darker speaker.
 */
const GUITAR = {
    detune: 9,
    fuzz: 5,
    drive: 0.22,
    open: { strings: [0, 7, 12], speaker: 3000, level: 0.08, gate: 0.92 },
    mute: { strings: [0, 7], speaker: 1100, level: 0.095, gate: 0.4 },
};
const CURVE_POINTS = 1024;

const hertz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** A pulse wave high for `duty` of its period, from its Fourier series. */
function pulseWave(ctx, duty) {
    const real = new Float32Array(HARMONICS);
    const imag = new Float32Array(HARMONICS);
    for (let k = 1; k < HARMONICS; k++) {
        real[k] = Math.sin(2 * Math.PI * k * duty) / (Math.PI * k);
        imag[k] = (1 - Math.cos(2 * Math.PI * k * duty)) / (Math.PI * k);
    }
    return ctx.createPeriodicWave(real, imag);
}

export class Instruments {
    #ctx;
    #out;
    #noise;
    #waves;

    /**
     * @param {AudioContext} ctx
     * @param {AudioNode} out
     * @param {AudioBuffer} noise
     */
    constructor(ctx, out, noise) {
        this.#ctx = ctx;
        this.#out = out;
        this.#noise = noise;
        this.#waves = Object.fromEntries(Object.entries(DUTIES).map(([name, duty]) => [name, pulseWave(ctx, duty)]));
    }

    /**
     * @param {import('./Score.js').Note} note
     * @param {number} at seconds on the audio clock
     * @param {number} stepSeconds
     */
    play(note, at, stepSeconds) {
        const voice = VOICES[note.voice];
        if (voice) this.#tone(voice, note, at, note.steps * stepSeconds * voice.gate);
        else if (note.voice === 'guitar' || note.voice === 'mute') this.#strum(note, at, stepSeconds);
        else if (note.voice === 'kick') this.#kick(at, note.volume);
        else if (DRUMS[note.voice]) this.#hiss(DRUMS[note.voice], at, note.volume);
    }

    #speakers = {};

    /** A power chord: every string two detuned pulses, into the fuzz. */
    #strum(note, at, stepSeconds) {
        const kind = note.voice === 'guitar' ? 'open' : 'mute';
        const { strings, gate } = GUITAR[kind];
        const length = note.steps * stepSeconds * gate;
        const gain = this.#envelope(at, length, GUITAR.drive * note.volume, false, this.#speaker(kind));
        for (const interval of strings) {
            for (const [wave, cents] of [['pulse25', -GUITAR.detune], ['pulse50', GUITAR.detune]]) {
                const osc = this.#osc(wave, hertz(note.midi + interval), at, length);
                osc.detune.value = cents;
                osc.connect(gain);
            }
        }
    }

    /** The fuzz and the speaker a kind of strum goes through, made once. */
    #speaker(kind) {
        if (this.#speakers[kind]) return this.#speakers[kind];
        const { speaker, level } = GUITAR[kind];
        const fuzz = this.#ctx.createWaveShaper();
        const curve = new Float32Array(CURVE_POINTS);
        for (let i = 0; i < CURVE_POINTS; i++) curve[i] = Math.tanh(GUITAR.fuzz * (i / (CURVE_POINTS - 1) * 2 - 1));
        fuzz.curve = curve;
        fuzz.oversample = '2x';
        const cabinet = this.#ctx.createBiquadFilter();
        cabinet.type = 'lowpass';
        cabinet.frequency.value = speaker;
        const out = this.#ctx.createGain();
        out.gain.value = level;
        fuzz.connect(cabinet).connect(out).connect(this.#out);
        this.#speakers[kind] = fuzz;
        return fuzz;
    }

    #osc(wave, frequency, at, length) {
        const osc = this.#ctx.createOscillator();
        if (this.#waves[wave]) osc.setPeriodicWave(this.#waves[wave]);
        else osc.type = wave;
        osc.frequency.value = frequency;
        osc.start(at);
        osc.stop(at + length + RELEASE * 6);
        return osc;
    }

    #tone(voice, note, at, length) {
        const peak = voice.volume * note.volume;
        const gain = this.#envelope(at, length, peak, voice.ring);
        const osc = this.#osc(voice.wave, hertz(note.midi), at, length);
        if (voice.lowpass) {
            const filter = this.#ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = voice.lowpass;
            osc.connect(filter).connect(gain);
        } else osc.connect(gain);
        if (voice.body) this.#osc(voice.body, hertz(note.midi), at, length).connect(gain);
        if (voice.vibrato && length > VIBRATO.minimum) this.#vibrato(osc, at, length);
    }

    /** A fast attack, then a held note sinks to its sustain, or a ringing one dies away. */
    #envelope(at, length, peak, ring, out = this.#out) {
        const gain = this.#ctx.createGain();
        const level = gain.gain;
        level.setValueAtTime(0, at);
        level.linearRampToValueAtTime(peak, at + ATTACK);
        level.setTargetAtTime(ring ? 0 : peak * SUSTAIN, at + ATTACK, ring ? length * 0.35 : 0.07);
        level.setTargetAtTime(0, at + length, RELEASE);
        gain.connect(out);
        return gain;
    }

    /** The pitch wavers once a long note has settled. */
    #vibrato(osc, at, length) {
        const wobble = this.#osc('sine', VIBRATO.rate, at, length);
        const depth = this.#ctx.createGain();
        depth.gain.setValueAtTime(0, at);
        depth.gain.linearRampToValueAtTime(0, at + VIBRATO.after);
        depth.gain.linearRampToValueAtTime(VIBRATO.cents, at + VIBRATO.after * 2);
        wobble.connect(depth).connect(osc.detune);
    }

    #kick(at, volume) {
        const { from, to, length } = DRUMS.kick;
        const osc = this.#osc('sine', from, at, length);
        osc.frequency.setValueAtTime(from, at);
        osc.frequency.exponentialRampToValueAtTime(to, at + length);
        osc.connect(this.#decay(at, length, DRUMS.kick.volume * volume));
    }

    #hiss(drum, at, volume) {
        const source = this.#ctx.createBufferSource();
        source.buffer = this.#noise;
        const filter = this.#ctx.createBiquadFilter();
        filter.type = drum.noise;
        filter.frequency.value = drum.at;
        const out = this.#decay(at, drum.length, drum.volume * volume);
        source.connect(filter).connect(out);
        source.start(at, Math.random() * 0.5);
        source.stop(at + drum.length + RELEASE * 6);
        if (drum.tone) this.#osc('triangle', drum.tone, at, drum.length * 0.6).connect(this.#decay(at, drum.length * 0.6, drum.volume * volume));
    }

    #decay(at, length, volume) {
        const gain = this.#ctx.createGain();
        gain.gain.setValueAtTime(volume, at);
        gain.gain.exponentialRampToValueAtTime(0.0008, at + length);
        gain.connect(this.#out);
        return gain;
    }
}
