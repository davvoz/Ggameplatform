import { COMBO_TIERS, comboWindow } from '../config/Tuning.js';

/**
 * Explosions one after the other, across different shots. Each one adds a hit
 * and fills the time again; enough hits reach a tier, which multiplies the points.
 */
export class Combo {
    count = 0;
    best = 0;
    #left = 0;

    /** 0 is no tier, 1 the first. */
    get tier() {
        return COMBO_TIERS.filter(({ hits }) => this.count >= hits).length;
    }

    get multiplier() {
        return COMBO_TIERS[this.tier - 1]?.multiplier ?? 1;
    }

    /** Time left before the combo is lost: 1 just after a hit, 0 at the end. */
    get charge() {
        return this.count > 0 ? this.#left / comboWindow(this.count) : 0;
    }

    /** @returns {boolean} true when the hit reaches a new tier */
    hit() {
        const before = this.tier;
        this.count++;
        this.best = Math.max(this.best, this.count);
        this.#left = comboWindow(this.count);
        return this.tier > before;
    }

    /** One tick. @returns {number} the hits of a combo lost right now, or 0 */
    step() {
        if (this.count === 0 || --this.#left > 0) return 0;
        const lost = this.count;
        this.count = 0;
        return lost;
    }
}
