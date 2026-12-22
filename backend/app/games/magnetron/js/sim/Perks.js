import { PERKS } from '../config/Perks.js';

/** The perks the ship has now: timed ones count down, the shield waits for a hit. */
export class Perks {
    /** @type {Map<string, number>} timed perk to seconds left */
    #left = new Map();
    /** @type {Map<string, number>} timed perk to the seconds it was started with */
    #full = new Map();
    shield = false;
    /** how much longer than listed timed perks last, raised by upgrades */
    stretch = 1;

    /** @param {keyof PERKS} kind a timed perk: caught again, it starts over */
    start(kind) {
        const seconds = PERKS[kind].duration * this.stretch;
        this.#left.set(kind, seconds);
        this.#full.set(kind, seconds);
    }

    has(kind) {
        return this.#left.has(kind);
    }

    /** The timed perks now running, with the share of time each has left. */
    get running() {
        return [...this.#left].map(([kind, left]) => ({ kind, share: left / this.#full.get(kind) }));
    }

    /** @returns {string[]} the perks that ran out in this step */
    step(dt) {
        const over = [];
        for (const [kind, left] of this.#left) {
            if (left - dt > 0) this.#left.set(kind, left - dt);
            else over.push(kind);
        }
        for (const kind of over) this.#left.delete(kind);
        return over;
    }
}
