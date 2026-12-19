import { COLS } from '../config/Tuning.js';
import { Kind, canMatch } from './Alien.js';

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const AROUND = [-1, 0, 1].flatMap((dc) => [-1, 0, 1].map((dr) => [dc, dr]));

/**
 * The formation: one list of aliens per column, the first hangs from the top.
 * A list has no holes, so removing aliens pulls up the ones below.
 *
 * @typedef {{alien: import('./Alien.js').Alien, col: number, row: number}} Spot
 */
export class Grid {
    /** @type {import('./Alien.js').Alien[][]} */
    cols = Array.from({ length: COLS }, () => []);

    get count() {
        return this.cols.reduce((sum, col) => sum + col.length, 0);
    }

    get tallest() {
        return Math.max(...this.cols.map((col) => col.length));
    }

    /** @returns {Spot[]} */
    get spots() {
        return this.cols.flatMap((list, col) => list.map((alien, row) => ({ alien, col, row })));
    }

    /** @returns {Spot | null} */
    spot(col, row) {
        const alien = this.cols[col]?.[row];
        return alien ? { alien, col, row } : null;
    }

    /** The lowest alien of a column. */
    bottom(col) {
        return this.cols[col].at(-1) ?? null;
    }

    /** A new row at the top, pushing everything down. */
    pushRow(aliens) {
        aliens.forEach((alien, col) => this.cols[col].unshift(alien));
    }

    /** Aliens added under a column. */
    append(col, aliens) {
        this.cols[col].push(...aliens);
    }

    /** Take the lowest alien and the ones of the same species right above it. */
    takeRun(col) {
        const list = this.cols[col];
        const lowest = list.at(-1);
        let from = list.length - 1;
        if (canMatch(lowest)) {
            while (from > 0 && canMatch(list[from - 1]) && list[from - 1].species === lowest.species) from--;
        }
        return list.splice(from);
    }

    /** The spots touching a spot on its four sides. */
    neighbours({ col, row }) {
        return this.#existing(SIDES, col, row);
    }

    /** The 3x3 square centred on a spot. */
    square({ col, row }) {
        return this.#existing(AROUND, col, row);
    }

    /** Where a rocket flies: all its column or all its row. */
    lane({ alien, col, row }) {
        return this.spots.filter((spot) => (alien.upright ? spot.col === col : spot.row === row));
    }

    /** Every alien of the same species connected to a spot, itself included. */
    group(start) {
        if (!canMatch(start.alien)) return [];
        const seen = new Set([start.alien.id]);
        const found = [start];
        for (const spot of found) {
            for (const next of this.neighbours(spot)) {
                if (seen.has(next.alien.id) || !canMatch(next.alien) || next.alien.species !== start.alien.species) continue;
                seen.add(next.alien.id);
                found.push(next);
            }
        }
        return found;
    }

    /** All the connected groups with at least `size` aliens. */
    groups(size) {
        const seen = new Set();
        const found = [];
        for (const spot of this.spots) {
            if (seen.has(spot.alien.id)) continue;
            const group = this.group(spot);
            for (const { alien } of group) seen.add(alien.id);
            if (group.length >= size) found.push(group);
        }
        return found;
    }

    /** Remove some aliens; the ones below move up. */
    remove(ids) {
        this.cols = this.cols.map((list) => list.filter((alien) => !ids.has(alien.id)));
    }

    /** The armours some burning aliens break: the ones they touch and their own. @param {Spot[]} burning */
    armorsBy(burning) {
        const reached = [...burning, ...burning.flatMap((spot) => this.neighbours(spot))].map(({ alien }) => alien);
        return [...new Set(reached)].filter(({ kind }) => kind === Kind.ARMOR);
    }

    /** Nothing can be grabbed. */
    get isStuck() {
        return this.cols.every((list) => list.length === 0 || list.at(-1).kind === Kind.ARMOR);
    }

    hasKind(kind) {
        return this.cols.some((list) => list.some((alien) => alien.kind === kind));
    }

    /** An independent copy, to try moves on. */
    clone() {
        const copy = new Grid();
        copy.cols = this.cols.map((list) => list.map((alien) => ({ ...alien })));
        return copy;
    }

    #existing(offsets, col, row) {
        return offsets.map(([dc, dr]) => this.spot(col + dc, row + dr)).filter(Boolean);
    }
}

export const isBomb = (alien) => alien.kind === Kind.BOMB;
export const isRocket = (alien) => alien.kind === Kind.ROCKET;
