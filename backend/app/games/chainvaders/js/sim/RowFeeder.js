import { COLS, LOW_BOARD, MATCH, RUSH_MAX_ROWS, RUSH_TICKS } from '../config/Tuning.js';
import { Kind, createAlien } from './Alien.js';

/**
 * Brings the rows: decides when the next one comes, what is in it and which
 * wave we are in. A new row never explodes by itself.
 */
export class RowFeeder {
    /** how fast the time between two rows goes: an angry mothership hurries */
    pace = 1;
    #rng;
    /** @type {import('../config/Tuning.js').Invasion} */
    #invasion;
    #nextId = 1;
    #rows = 0;
    #timer;
    /** ticks the board has been almost empty */
    #rush = 0;

    /** @param {import('../core/Rng.js').Rng} rng @param {import('../config/Tuning.js').Invasion} invasion */
    constructor(rng, invasion) {
        this.#rng = rng;
        this.#invasion = invasion;
        this.#timer = invasion.interval(1);
    }

    get wave() {
        return 1 + Math.floor(this.#rows / this.#invasion.perWave);
    }

    /** 0 just after a row, 1 when the next one is due. */
    get progress() {
        return Math.min(1, Math.max(0, 1 - this.#timer / this.#invasion.interval(this.wave)));
    }

    /**
     * One tick. The clock never stops, so a row held back by an explosion
     * comes as soon as it ends. With nothing left to grab it comes at once.
     * @param {import('./Grid.js').Grid} grid
     * @param {{busy: boolean, loaded: boolean}} fight loaded: there is something on the ship
     * @returns {boolean} true when a row must come now
     */
    tick(grid, { busy, loaded }) {
        this.#timer -= this.pace;
        const roomy = this.#invasion.rush && grid.count < LOW_BOARD && grid.tallest <= RUSH_MAX_ROWS;
        const stuck = !loaded && !this.#invasion.rush && grid.tallest <= RUSH_MAX_ROWS && grid.isStuck;
        this.#rush = !busy && (roomy || stuck) ? this.#rush + 1 : 0;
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
            this.#timer += this.#invasion.interval(this.wave);
        }
        this.#rush = 0;
        this.fill(grid, this.wave);
    }

    /** One alien out of the rows. */
    create(species, kind) {
        return createAlien(this.#nextId++, species, kind);
    }

    /** Push a row without moving the clock. */
    fill(grid, wave) {
        const row = Array.from({ length: COLS }, () => this.create(-1));
        this.#addSpecials(row, wave);
        grid.pushRow(row);
        row.forEach((alien, col) => {
            alien.species = this.#quietSpecies(grid, col, alien, this.#invasion.species(wave));
        });
    }

    #addSpecials(row, wave) {
        for (const { kind, chance } of this.#invasion.specials(wave)) {
            const roll = this.#rng.chance(chance);
            const alien = row[this.#rng.int(0, COLS - 1)];
            if (!roll || alien.kind !== Kind.NORMAL) continue;
            alien.kind = kind;
            if (kind === Kind.ROCKET) alien.upright = this.#rng.chance(0.5);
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
