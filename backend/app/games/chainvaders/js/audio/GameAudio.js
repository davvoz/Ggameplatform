import { Ev } from '../sim/Events.js';
import { AudioEngine } from './AudioEngine.js';
import { Music } from './Music.js';
import { Sfx } from './Sfx.js';
import { Synth } from './Synth.js';

/** Events with a sound of the same name. */
const AUDIBLE = new Set([Ev.GRAB, Ev.FIRE, Ev.LAND, Ev.DENY, Ev.BURST, Ev.CRACK, Ev.ROW, Ev.WAVE, Ev.CLEAR, Ev.BOLT, Ev.STUN, Ev.OVER]);

/** losing a shorter combo is not worth a sound */
const SAD_COMBO = 3;
/** above this the notes would be too high */
const MAX_LEVEL = 11;

/** Turns what happens in the run into sounds. */
export class GameAudio {
    #engine = new AudioEngine();
    #synth = new Synth(this.#engine);
    #sfx = new Sfx(this.#engine, this.#synth);
    #music = new Music(this.#engine, this.#synth);

    /** Browsers allow sound only after a tap. */
    unlock() {
        this.#engine.unlock();
    }

    setMuted(muted) {
        this.#engine.setMuted(muted);
    }

    setSuspended(suspended) {
        this.#engine.setSuspended(suspended);
    }

    /** @param {{danger: boolean, heat: number}} mood heat: tier of the combo */
    setMood({ danger, heat }) {
        this.#music.danger = danger;
        this.#music.heat = heat;
    }

    playMusic(name) {
        this.setMood({ danger: false, heat: 0 });
        this.#music.play(name);
    }

    stopMusic() {
        this.#music.stop();
    }

    /** @param {string} name @param {number} [level] how high or strong it sounds */
    play(name, level) {
        this.#sfx.play(name, level);
    }

    /** @param {Object[]} events */
    handle(events) {
        for (const event of events) {
            if (event.type === Ev.MATCH) this.#playMatch(event);
            else if (event.type === Ev.COMBO_LOST && event.count >= SAD_COMBO) this.play('lost');
            else if (AUDIBLE.has(event.type)) this.play(event.type, event.chain);
        }
    }

    /** The notes climb with the chain and with the combo. */
    #playMatch({ bomb, chain, combo, tier, tierUp }) {
        if (bomb) this.play('bomb');
        this.play('match', Math.min(MAX_LEVEL, Math.max(chain, combo)));
        if (tierUp) this.play('tier', tier);
    }
}
