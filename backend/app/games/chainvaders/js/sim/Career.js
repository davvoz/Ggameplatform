import { LEVELS_PER_WORLD, MAX_STARS, WORLDS, isReady } from '../config/Worlds.js';

const keyOf = ({ world, level }) => `${world}-${level}`;

/**
 * How far the player is in the LEVELS mode: the best stars of each level.
 * What is open follows from them: a level opens when the one before is won,
 * a world when the last level of the world before is, if it has levels already.
 */
export class Career {
    #stars = new Map();
    #allOpen;

    /** @param {{allOpen?: boolean}} [options] allOpen: no locks, to look around */
    constructor({ allOpen = false } = {}) {
        this.#allOpen = allOpen;
    }

    /** The stars of every level won, as the server keeps them. @returns {Record<string, number>} */
    get stars() {
        return Object.fromEntries(this.#stars);
    }

    /** Add stars won elsewhere: the best result of each level stays. @param {Record<string, number>} stars */
    merge(stars) {
        for (const [key, count] of Object.entries(stars)) this.#stars.set(key, Math.max(this.#stars.get(key) ?? 0, count));
    }

    /** @param {import('../config/Worlds.js').Place} place */
    starsOf(place) {
        return this.#stars.get(keyOf(place)) ?? 0;
    }

    isOpen(place) {
        if (!isReady(place.world)) return false;
        if (this.#allOpen) return true;
        const before = previous(place);
        return before === null || this.starsOf(before) > 0;
    }

    isWorldOpen(world) {
        return this.isOpen({ world, level: 0 });
    }

    worldStars(world) {
        return levelsOf(world).reduce((sum, place) => sum + this.starsOf(place), 0);
    }

    get totalStars() {
        return WORLDS.reduce((sum, _, world) => sum + this.worldStars(world), 0);
    }

    get maxStars() {
        return WORLDS.filter((_, world) => isReady(world)).length * LEVELS_PER_WORLD * MAX_STARS;
    }

    /** A level was won. A worse result never replaces a better one. */
    record(place, stars) {
        this.#stars.set(keyOf(place), Math.max(this.starsOf(place), Math.min(MAX_STARS, stars)));
    }

    /** The level after this one, in the next world too; null after the last there is. */
    next({ world, level }) {
        if (level + 1 < LEVELS_PER_WORLD) return { world, level: level + 1 };
        return isReady(world + 1) ? { world: world + 1, level: 0 } : null;
    }

    /** The level to play now in a world: the first not yet won, or the last. */
    current(world) {
        return levelsOf(world).find((place) => this.starsOf(place) === 0) ?? { world, level: LEVELS_PER_WORLD - 1 };
    }

    /** The last world the player has opened by winning. */
    get currentWorld() {
        return WORLDS.findLastIndex((_, world) => world === 0 || (isReady(world) && this.starsOf({ world: world - 1, level: LEVELS_PER_WORLD - 1 }) > 0));
    }
}

function previous({ world, level }) {
    if (level > 0) return { world, level: level - 1 };
    return world > 0 ? { world: world - 1, level: LEVELS_PER_WORLD - 1 } : null;
}

function levelsOf(world) {
    return Array.from({ length: LEVELS_PER_WORLD }, (_, level) => ({ world, level }));
}
