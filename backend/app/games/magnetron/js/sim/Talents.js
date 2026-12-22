import { TALENTS } from '../config/Talents.js';

/**
 * The talents learned in this run and the points left to spend. Says what can
 * be learned and why not; knows nothing of what a talent does.
 *
 * Reasons a talent cannot be learned: 'max' (at its top rank), 'locked' (the
 * tier above it in its branch is not learned), 'shut' (the other talent of
 * its tier is), 'points' (not enough).
 */
export class Talents {
    points = 0;
    /** @type {Map<string, number>} */
    #ranks = new Map();

    rank(id) {
        return this.#ranks.get(id) ?? 0;
    }

    has(id) {
        return this.rank(id) > 0;
    }

    /** @returns {string | null} why it cannot be learned now, or null if it can */
    blocker(id) {
        const talent = TALENTS[id];
        if (this.rank(id) >= talent.max) return 'max';
        if (!this.#opened(talent)) return 'locked';
        if (this.#rival(id)) return 'shut';
        if (this.points < talent.cost) return 'points';
        return null;
    }

    /**
     * Spends the points on one rank of a talent.
     * @returns {number} its new rank, or 0 if it cannot be learned
     */
    learn(id) {
        if (this.blocker(id)) return 0;
        this.points -= TALENTS[id].cost;
        const rank = this.rank(id) + 1;
        this.#ranks.set(id, rank);
        return rank;
    }

    /** Whether anything at all can be learned with the points left. */
    get anyOpen() {
        return Object.keys(TALENTS).some((id) => !this.blocker(id));
    }

    /** the talents of a branch and tier, in the order they are listed */
    static at(branch, tier) {
        return Object.keys(TALENTS).filter((id) => TALENTS[id].branch === branch && TALENTS[id].tier === tier);
    }

    #opened({ branch, tier }) {
        return tier === 0 || Talents.at(branch, tier - 1).some((id) => this.has(id));
    }

    /** another talent of the same tier and branch, already learned */
    #rival(id) {
        const { branch, tier } = TALENTS[id];
        return Talents.at(branch, tier).some((other) => other !== id && this.has(other));
    }
}
