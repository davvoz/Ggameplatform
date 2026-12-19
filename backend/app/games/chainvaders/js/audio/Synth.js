/** The instruments: simple waves and filtered noise on the audio clock. */
export class Synth {
    #engine;

    /** @param {import('./AudioEngine.js').AudioEngine} engine */
    constructor(engine) {
        this.#engine = engine;
    }

    /** @param {{type?: OscillatorType, from: number, to?: number, at: number, length: number, volume: number, out?: AudioNode}} note */
    tone({ type = 'square', from, to = from, at, length, volume, out = this.#engine.sfx }) {
        const wave = this.#engine.ctx.createOscillator();
        wave.type = type;
        wave.frequency.setValueAtTime(from, at);
        if (to !== from) wave.frequency.exponentialRampToValueAtTime(to, at + length);
        wave.connect(this.#fade(at, length, volume)).connect(out);
        wave.start(at);
        wave.stop(at + length + 0.02);
    }

    /** @param {{at: number, length: number, volume: number, filter?: BiquadFilterType, from: number, to?: number, out?: AudioNode}} burst */
    noise({ at, length, volume, filter = 'lowpass', from, to = from, out = this.#engine.sfx }) {
        const { ctx } = this.#engine;
        const source = ctx.createBufferSource();
        source.buffer = this.#engine.noise;
        const band = ctx.createBiquadFilter();
        band.type = filter;
        band.frequency.setValueAtTime(from, at);
        if (to !== from) band.frequency.exponentialRampToValueAtTime(to, at + length);
        source.connect(band).connect(this.#fade(at, length, volume)).connect(out);
        source.start(at, Math.random() * 0.4);
        source.stop(at + length + 0.02);
    }

    #fade(at, length, volume) {
        const gain = this.#engine.ctx.createGain();
        gain.gain.setValueAtTime(volume, at);
        gain.gain.exponentialRampToValueAtTime(0.0008, at + length);
        return gain;
    }
}

/** Frequency of a MIDI note. */
export const pitch = (note) => 440 * 2 ** ((note - 69) / 12);
