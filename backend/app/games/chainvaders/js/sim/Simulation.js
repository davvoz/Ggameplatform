import { CLEAR_BONUS, COLS, MAX_ROWS, OVERFLOW_ROWS, SHOT_TICKS, SPECIALS, START_ROWS, STUN_TICKS, TAP_MEMORY } from '../config/Tuning.js';
import { Rng } from '../core/Rng.js';
import { Kind, createAlien } from './Alien.js';
import { Combo } from './Combo.js';
import { Ev } from './Events.js';
import { Grid } from './Grid.js';
import { Gunners } from './Gunners.js';
import { Resolver } from './Resolver.js';
import { RowFeeder } from './RowFeeder.js';

/**
 * One run. The ship has no bullets of its own: it pulls an alien out of the
 * formation and fires it back. It advances in fixed ticks and takes every
 * random choice from its seed, so the same seed and the same taps always give
 * the same run.
 */
export class Simulation {
    grid = new Grid();
    tick = 0;
    over = false;
    shipCol = Math.floor(COLS / 2);
    stun = 0;
    /** @type {import('./Alien.js').Alien[]} aliens on the ship, ready to be fired */
    held = [];
    /** @type {{col: number, aliens: import('./Alien.js').Alien[], left: number}[]} */
    shots = [];
    combo = new Combo();
    #events = [];
    #emit = (event) => this.#events.push(event);
    #resolver = new Resolver(this.grid, this.#emit, this.combo);
    #gunners = new Gunners(this.grid, this.#emit);
    /** @type {RowFeeder | null} null when the board is a fixed example */
    #feeder = null;
    #tap = null;
    #bonus = 0;
    #clearedAt = -1;

    /**
     * @param {{seed?: number, board?: number[][]}} [options] a board (one list
     *     of species per column, top first) gives a still example with no new rows
     */
    constructor({ seed = 1, board } = {}) {
        if (board) {
            let id = 1;
            this.grid.cols = board.map((list) => list.map((species) => createAlien(id++, species)));
            return;
        }
        this.#feeder = new RowFeeder(new Rng(seed));
        for (let i = 0; i < START_ROWS; i++) this.#feeder.fill(this.grid, 1);
    }

    get score() {
        return this.#resolver.score + this.#bonus;
    }

    get kills() {
        return this.#resolver.kills;
    }

    get bestChain() {
        return this.#resolver.bestChain;
    }

    get busy() {
        return this.#resolver.busy;
    }

    get wave() {
        return this.#feeder?.wave ?? 1;
    }

    get rowProgress() {
        return this.#feeder?.progress ?? 0;
    }

    get bolts() {
        return this.#gunners.bolts;
    }

    /** True when the next row would end the run. */
    get inDanger() {
        return this.grid.tallest >= MAX_ROWS;
    }

    /** The events since the last call. */
    drain() {
        return this.#events.splice(0);
    }

    /** Slide the ship under a column. */
    moveTo(col) {
        if (this.stun === 0 && !this.over) this.shipCol = Math.min(COLS - 1, Math.max(0, col));
    }

    /** The only action: grab with empty hands, fire with an alien on board. */
    act() {
        if (this.over || this.stun > 0) return;
        this.#tap = { col: this.shipCol, left: TAP_MEMORY };
        this.#tryTap();
    }

    step() {
        if (this.over) return;
        this.tick++;
        if (this.stun > 0) this.stun--;
        this.#tryTap();
        this.#moveShots();
        this.#resolver.step();
        this.#burnCombo();
        if (this.#gunners.step(this.shipCol)) this.#hitShip();
        if (this.#feeder) this.#advanceRows();
    }

    // ---- the ship

    #tryTap() {
        const tap = this.#tap;
        if (!tap) return;
        const done = this.held.length > 0 ? this.#fire(tap.col) : this.#grab(tap.col);
        if (done || --tap.left <= 0) this.#tap = null;
    }

    /** @returns {boolean} false when the tap must wait for an explosion to end */
    #grab(col) {
        const lowest = this.grid.bottom(col);
        if (lowest?.pop > 0 || (!lowest && this.shots.some((shot) => shot.col === col))) return false;
        if (!lowest || lowest.kind === Kind.ARMOR) {
            this.#emit({ type: Ev.DENY, col });
            return true;
        }
        this.held = this.grid.takeRun(col);
        for (const alien of this.held) alien.charge = 0;
        this.#emit({ type: Ev.GRAB, col, aliens: this.held });
        return true;
    }

    #fire(col) {
        const flying = this.shots.filter((shot) => shot.col === col).reduce((sum, shot) => sum + shot.aliens.length, 0);
        if (this.grid.cols[col].length + flying + this.held.length > MAX_ROWS + OVERFLOW_ROWS) {
            this.#emit({ type: Ev.DENY, col });
            return true;
        }
        this.shots.push({ col, aliens: this.held, left: SHOT_TICKS });
        this.#emit({ type: Ev.FIRE, col, aliens: this.held });
        this.held = [];
        return true;
    }

    #moveShots() {
        for (const shot of this.shots) {
            shot.left--;
            if (shot.left > 0) continue;
            this.grid.append(shot.col, shot.aliens);
            this.#emit({ type: Ev.LAND, col: shot.col });
            this.#resolver.landed(this.grid.spot(shot.col, this.grid.cols[shot.col].length - 1));
        }
        this.shots = this.shots.filter((shot) => shot.left > 0);
    }

    /** The time of the combo stops while a shot flies or something explodes. */
    #burnCombo() {
        if (this.busy || this.shots.length > 0) return;
        const lost = this.combo.step();
        if (lost > 0) this.#emit({ type: Ev.COMBO_LOST, count: lost });
    }

    #hitShip() {
        this.stun = STUN_TICKS;
        this.#tap = null;
        this.#emit({ type: Ev.STUN, col: this.shipCol });
    }

    // ---- the invasion

    #advanceRows() {
        const busy = this.busy || this.shots.length > 0;
        if (!busy && this.grid.count === 0) this.#rewardClear();
        if (!this.#feeder.tick(this.grid, busy)) return;
        const before = this.wave;
        this.#feeder.feed(this.grid);
        this.#emit({ type: Ev.ROW });
        if (this.grid.tallest > MAX_ROWS) {
            this.over = true;
            this.#emit({ type: Ev.OVER });
            return;
        }
        if (this.wave > before) {
            const news = SPECIALS.find((special) => special.wave === this.wave)?.kind ?? null;
            this.#emit({ type: Ev.WAVE, wave: this.wave, news });
        }
    }

    /** Every alien gone: paid once, because the rows that follow fill the board again. */
    #rewardClear() {
        if (this.held.length > 0 || this.#clearedAt === this.kills) return;
        this.#clearedAt = this.kills;
        const points = CLEAR_BONUS * this.wave;
        this.#bonus += points;
        this.#emit({ type: Ev.CLEAR, points });
    }
}
