import { MISSIONS } from '../config/Mission.js';

/**
 * What the player has done in the missions: for each one, whether it was
 * ever won and the best score of a run on it. A mission opens when the one
 * before it is won. Plain data, kept on the server (see CareerSync).
 *
 * @typedef {{won: boolean, best: number}} Record
 */
export class Career {
    /** @type {Record<string, Record>} by mission number */
    #missions = {};
    #allOpen;

    /** @param {{allOpen?: boolean}} [options] allOpen: every mission open, to try them */
    constructor({ allOpen = false } = {}) {
        this.#allOpen = allOpen;
    }

    /** @returns {Record<string, Record>} a copy, to send */
    get missions() {
        return structuredClone(this.#missions);
    }

    won(number) {
        return this.#missions[number]?.won ?? false;
    }

    best(number) {
        return this.#missions[number]?.best ?? 0;
    }

    isOpen(number) {
        return this.#allOpen || number === 1 || this.won(number - 1);
    }

    /** The first mission not won yet that is open, or the last. */
    get current() {
        const next = MISSIONS.find(({ number }) => !this.won(number) && this.isOpen(number));
        return (next ?? MISSIONS.at(-1)).number;
    }

    /**
     * A run of a mission is over.
     * @returns {{isNew: boolean, best: number, unlocked: number | null}} whether the score is its best,
     *   and the mission this run opened, if any
     */
    record(number, { won, score }) {
        const before = this.#missions[number] ?? { won: false, best: 0 };
        const isNew = score > before.best;
        const nextWasOpen = this.isOpen(number + 1);
        this.#missions[number] = { won: before.won || won, best: Math.max(before.best, score) };
        const next = number + 1;
        const unlocked = !nextWasOpen && this.isOpen(next) && next <= MISSIONS.length ? next : null;
        return { isNew, best: this.best(number), unlocked };
    }

    /**
     * Adds what the server kept: the best of both stays.
     * @returns {boolean} whether this side had something the server lacked
     */
    merge(saved) {
        let isNews = false;
        const numbers = new Set([...Object.keys(saved), ...Object.keys(this.#missions)]);
        for (const number of numbers) {
            const mine = this.#missions[number] ?? { won: false, best: 0 };
            const theirs = saved[number] ?? { won: false, best: 0 };
            if ((mine.won && !theirs.won) || mine.best > theirs.best) isNews = true;
            this.#missions[number] = { won: mine.won || Boolean(theirs.won), best: Math.max(mine.best, Number(theirs.best) || 0) };
        }
        return isNews;
    }
}
