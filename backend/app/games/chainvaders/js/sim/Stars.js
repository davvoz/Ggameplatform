import { MAX_STARS } from '../config/Worlds.js';
import { TICK_RATE } from '../config/Tuning.js';

/** What can be saved to win more stars. */
const SPENT = {
    seconds: (sim) => sim.tick / TICK_RATE,
    shots: (sim) => sim.fired,
};

/**
 * The stars of a level: they are all there at the beginning and go out as
 * time passes or as shots are fired. The last one always stays.
 */
export class Stars {
    #unit;
    #limits;

    /** @param {{seconds?: number[], shots?: number[]}} rule the most that can be spent to win three stars, and two */
    constructor(rule) {
        [[this.#unit, this.#limits]] = Object.entries(rule);
    }

    get unit() {
        return this.#unit;
    }

    /** @param {import('./Simulation.js').Simulation} sim */
    count(sim) {
        const spent = SPENT[this.#unit](sim);
        return MAX_STARS - this.#limits.filter((limit) => spent > limit).length;
    }

    /** What can still be spent before the next star goes out; null when only one is left. */
    margin(sim) {
        const limit = this.limitFor(this.count(sim));
        return limit === null ? null : limit - SPENT[this.#unit](sim);
    }

    /** The most that can be spent to win some stars; null for the first, which costs nothing. */
    limitFor(stars) {
        return this.#limits[MAX_STARS - stars] ?? null;
    }

    spent(sim) {
        return SPENT[this.#unit](sim);
    }
}
