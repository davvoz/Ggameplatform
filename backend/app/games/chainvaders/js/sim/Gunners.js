import { BOLT_TICKS, GUN_CHARGE } from '../config/Tuning.js';
import { Kind } from './Alien.js';
import { Ev } from './Events.js';

/**
 * The aliens with a cannon: one hanging at the bottom of a column fires when
 * the ship stays under it for too long.
 */
export class Gunners {
    #grid;
    #emit;
    /** @type {{col: number, row: number, left: number}[]} */
    bolts = [];

    constructor(grid, emit) {
        this.#grid = grid;
        this.#emit = emit;
    }

    /**
     * @param {number} shipCol
     * @returns {boolean} true when the ship has just been hit
     */
    step(shipCol) {
        this.#charge(shipCol);
        let hit = false;
        for (const bolt of this.bolts) {
            bolt.left--;
            if (bolt.left === 0 && bolt.col === shipCol) hit = true;
        }
        this.bolts = this.bolts.filter((bolt) => bolt.left > 0);
        return hit;
    }

    #charge(shipCol) {
        for (const { alien, col, row } of this.#grid.spots) {
            if (alien.kind !== Kind.GUNNER) continue;
            const exposed = col === shipCol && alien.pop === 0 && alien === this.#grid.bottom(col);
            alien.charge = exposed ? alien.charge + 1 : 0;
            if (alien.charge < GUN_CHARGE) continue;
            alien.charge = 0;
            this.bolts.push({ col, row, left: BOLT_TICKS });
            this.#emit({ type: Ev.BOLT, col, row });
        }
    }
}
