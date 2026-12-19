import { rankOf } from '../config/Ranks.js';

/** ticks each world takes, and when in them its medal lands and its stars are all counted */
const WORLD = { length: 54, lands: 12, counted: 44 };

/** The stars of the whole game, counted one world after the other at the end of it. */
export class FinaleTally {
    #stars;

    /** @param {number[]} stars won in each world */
    constructor(stars) {
        this.#stars = stars;
    }

    get length() {
        return this.#stars.length * WORLD.length;
    }

    /**
     * How the count looks after some ticks.
     * @returns {{worlds: {age: number, count: number}[], landed: number, total: number, rank: ReturnType<typeof rankOf>}} age: ticks since its medal landed, negative before
     */
    at(tick) {
        const worlds = this.#stars.map((stars, i) => {
            const age = tick - i * WORLD.length - WORLD.lands;
            const part = Math.min(1, Math.max(0, age / (WORLD.counted - WORLD.lands)));
            return { age, count: Math.round(stars * part) };
        });
        const total = worlds.reduce((sum, { count }) => sum + count, 0);
        return { worlds, landed: worlds.filter(({ age }) => age >= 0).length, total, rank: rankOf(total) };
    }

    /** What has happened in this very tick, for the sounds and the fireworks. */
    newsAt(tick) {
        const [before, now] = [this.at(tick - 1), this.at(tick)];
        return {
            landed: now.landed > before.landed ? now.landed - 1 : null,
            stars: now.total - before.total,
            rank: now.rank.index > before.rank.index ? now.rank.index : null,
        };
    }
}
