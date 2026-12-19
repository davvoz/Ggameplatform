import { COLS, LOW_BOARD, MATCH, ROWS_PER_WAVE, RUSH_MAX_ROWS, RUSH_TICKS, SPECIALS, rowInterval, speciesCount } from '../config/Tuning.js';
import { Kind, createAlien } from './Alien.js';

/**
 * Brings the rows: decides when the next one comes, what is in it and which
 * wave we are in. A new row never explodes by itself.
 */
export class RowFeeder {
    #rng;
    #nextId = 1;
    #rows = 0;
    #timer = rowInterval(1);
    /** ticks the board has been almost empty */
    #rush = 0;

    /** @param {import('../core/Rng.js').Rng} rng */
    constructor(rng) {
        this.#rng = rng;
    }

    get wave() {
        return 1 + Math.floor(this.#rows / ROWS_PER_WAVE);
    }

    /** 0 just after a row, 1 when the next one is due. */
    get progress() {
        return Math.min(1, Math.max(0, 1 - this.#timer / rowInterval(this.wave)));
    }

    /**
     * One tick. The clock never stops, so a row held back by an explosion
     * comes as soon as it ends.
     * @returns {boolean} true when a row must come now
     */
    tick(grid, busy) {
        this.#timer--;
        const roomy = grid.count < LOW_BOARD && grid.tallest <= RUSH_MAX_ROWS;
        this.#rush = !busy && roomy ? this.#rush + 1 : 0;
        return !busy && (this.#timer <= 0 || this.#rush >= RUSH_TICKS);
    }

    /**
     * Push the next row of the invasion. A row that fills an almost empty
     * board is extra: it does not bring the next wave closer, or clearing the
     * board would make the game harder sooner.
     */
    feed(grid) {
        if (this.#timer <= 0) {
            this.#rows++;
            this.#timer += rowInterval(this.wave);
        }
        this.#rush = 0;
        this.fill(grid, this.wave);
    }

    /** Push a row without moving the clock. */
    fill(grid, wave) {
        const row = Array.from({ length: COLS }, () => createAlien(this.#nextId++, -1));
        this.#addSpecials(row, wave);
        grid.pushRow(row);
        row.forEach((alien, col) => {
            alien.species = this.#quietSpecies(grid, col, alien, speciesCount(wave));
        });
    }

    #addSpecials(row, wave) {
        for (const special of SPECIALS) {
            if (wave < special.wave) continue;
            const chance = Math.min(special.max, special.chance + (wave - special.wave) * special.growth);
            const roll = this.#rng.chance(chance);
            const alien = row[this.#rng.int(0, COLS - 1)];
            if (roll && alien.kind === Kind.NORMAL) alien.kind = special.kind;
        }
    }

    /** A random species that does not complete a group. */
    #quietSpecies(grid, col, alien, count) {
        const first = this.#rng.int(0, count - 1);
        const step = this.#rng.chance(0.5) ? 1 : count - 1;
        for (let i = 0; i < count; i++) {
            alien.species = (first + i * step) % count;
            if (grid.group({ alien, col, row: 0 }).length < MATCH) return alien.species;
        }
        return first;
    }
}
