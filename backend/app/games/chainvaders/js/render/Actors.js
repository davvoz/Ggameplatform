import { CELL_H } from './Layout.js';

const GLIDE = 0.34;
const SHOT_GLIDE = 0.45;
const SHIP_GLIDE = 0.42;
const HELD_GAP = 9;
const HELD_LIFT = 8;
const SNAP = 0.3;
const BUMP = 5;

/**
 * Where every alien is drawn. The rules move them at once from cell to cell;
 * here they glide to their place, so grabs, shots and falls can be followed.
 */
export class Actors {
    /** @type {Map<number, {x: number, y: number}>} */
    #places = new Map();
    /** pixels each column is pushed up by a hit */
    #bumps = [];
    /** @type {number | null} */
    #shipX = null;
    recoil = 0;

    get shipX() {
        return this.#shipX ?? 0;
    }

    reset() {
        this.#places.clear();
        this.#bumps = [];
        this.#shipX = null;
    }

    /** A shot has hit the column from below. */
    bump(col) {
        this.#bumps[col] = BUMP;
    }

    /**
     * @param {import('../sim/Simulation.js').Simulation} sim
     * @param {import('./Layout.js').Layout} layout
     */
    tick(sim, layout) {
        const shipTarget = layout.colX(sim.shipCol);
        this.#shipX = glide(this.#shipX ?? shipTarget, shipTarget, SHIP_GLIDE);
        this.recoil *= 0.8;
        this.#bumps = this.#bumps.map((bump) => (bump > 0.4 ? bump * 0.75 : 0));

        const nose = { x: this.#shipX, y: layout.shipY - HELD_LIFT };
        const alive = new Map();
        const follow = (alien, target, rate, from) => {
            const place = this.#places.get(alien.id) ?? from;
            alive.set(alien.id, { x: glide(place.x, target.x, rate), y: glide(place.y, target.y, rate) });
        };
        for (const { alien, col, row } of sim.grid.spots) {
            const target = { x: layout.colX(col), y: layout.rowY(row) };
            follow(alien, target, GLIDE, { x: target.x, y: target.y - CELL_H });
        }
        for (const { col, aliens } of sim.shots) {
            const row = sim.grid.cols[col].length;
            aliens.forEach((alien, i) => follow(alien, { x: layout.colX(col), y: layout.rowY(row + i) }, SHOT_GLIDE, nose));
        }
        sim.held.forEach((alien, i) => follow(alien, { x: nose.x, y: nose.y - i * HELD_GAP }, SHOT_GLIDE, nose));
        this.#places = alive;
    }

    /** @returns {{x: number, y: number}} centre of an alien on the screen */
    place(alien) {
        return this.#places.get(alien.id) ?? { x: -99, y: -99 };
    }

    bumpOf(col) {
        return this.#bumps[col] ?? 0;
    }
}

function glide(from, to, rate) {
    const next = from + (to - from) * rate;
    return Math.abs(to - next) < SNAP ? to : next;
}
