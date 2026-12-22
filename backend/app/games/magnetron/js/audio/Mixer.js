/**
 * The one audio context of the page and its channels (sound effects, music),
 * each with its own level. The context starts on the first touch, as browsers
 * ask; until then there is no context and every channel is null.
 */

const GLIDE = 0.06;

export class Mixer {
    #ctx = null;
    #noise = null;
    /** @type {Map<string, GainNode>} */
    #channels = new Map();
    /** @type {Map<string, number>} */
    #levels = new Map();

    /** @returns {AudioContext | null} */
    get ctx() {
        return this.#ctx;
    }

    /** One second of white noise, shared by every noisy sound. */
    get noise() {
        return this.#noise;
    }

    /** Call from a touch or a click; later calls wake a context the browser put to sleep. */
    unlock() {
        if (this.#ctx) {
            if (this.#ctx.state === 'suspended') this.#ctx.resume();
            return;
        }
        const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
        if (!Context) return;
        this.#ctx = new Context();
        this.#noise = this.#makeNoise();
    }

    /** The input of a channel, made on first use; null before the context starts. */
    channel(name) {
        if (!this.#ctx) return null;
        let gain = this.#channels.get(name);
        if (!gain) {
            gain = this.#ctx.createGain();
            gain.gain.value = this.#levels.get(name) ?? 1;
            gain.connect(this.#ctx.destination);
            this.#channels.set(name, gain);
        }
        return gain;
    }

    /** Sets a channel's level, kept for when the channel is made; a level already playing glides there. */
    level(name, value) {
        this.#levels.set(name, value);
        const gain = this.#channels.get(name);
        if (gain) gain.gain.setTargetAtTime(value, this.#ctx.currentTime, GLIDE);
    }

    #makeNoise() {
        const length = this.#ctx.sampleRate;
        const buffer = this.#ctx.createBuffer(1, length, this.#ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
        return buffer;
    }
}
