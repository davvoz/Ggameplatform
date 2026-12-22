import { COMBO } from '../config/Tuning.js';

/**
 * Kills in a row: each one keeps the combo alive for a few more seconds, and
 * every few kills the multiplier of the points goes up. A hit ends it.
 */
export class Combo {
    count = 0;
    /** seconds left before the combo ends */
    timer = 0;
    best = 0;
    /** seconds a kill keeps the combo alive, raised by upgrades */
    window = COMBO.window;

    get multiplier() {
        return Math.min(COMBO.maxMultiplier, 1 + Math.floor(this.count / COMBO.perStep));
    }

    /** share of the time left, 1 just after a kill */
    get share() {
        return this.timer / this.window;
    }

    /**
     * One more kill.
     * @returns {boolean} whether the multiplier went up
     */
    add() {
        const before = this.multiplier;
        this.count += 1;
        this.timer = this.window;
        this.best = Math.max(this.best, this.count);
        return this.multiplier > before;
    }

    /** @returns {number} the kills of a combo that has just run out, else 0 */
    step(dt) {
        if (this.count === 0) return 0;
        this.timer -= dt;
        return this.timer > 0 ? 0 : this.end();
    }

    /** @returns {number} the kills that are lost */
    end() {
        const lost = this.count;
        this.count = 0;
        this.timer = 0;
        return lost;
    }
}
