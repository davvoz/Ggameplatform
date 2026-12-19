/**
 * @typedef {Object} Iron
 * @property {number} rivets armours to break before it opens
 * @property {number} blows hits it takes before it closes again
 */

/**
 * The iron over the core of a mothership. It is held by rivets, and every
 * armour broken in the formation blows one of them off. Once open it stays so
 * until the core has been hit a few times.
 */
export class Shutter {
    #iron;
    #blows = 0;
    /** the ones still holding it; 0 when it is open */
    rivets;

    /** @param {Iron} iron */
    constructor(iron) {
        this.#iron = iron;
        this.rivets = iron.rivets;
    }

    get total() {
        return this.#iron.rivets;
    }

    get isShut() {
        return this.rivets > 0;
    }

    /** Some armours have been broken. @returns {boolean} true when it has just opened */
    loosen(count) {
        if (!this.isShut) return false;
        this.rivets = Math.max(0, this.rivets - count);
        this.#blows = this.#iron.blows;
        return !this.isShut;
    }

    /** The core has been hit. @returns {boolean} true when it has just closed */
    strike() {
        if (--this.#blows > 0) return false;
        this.rivets = this.#iron.rivets;
        return true;
    }
}
