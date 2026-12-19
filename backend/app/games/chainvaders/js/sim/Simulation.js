import { BOSS_ROWS, CLEAR_BONUS, COLS, MAX_ROWS, OVERFLOW_ROWS, SHOT_TICKS, SPECIALS, SURVIVOR_INVASION, TAP_MEMORY } from '../config/Tuning.js';
import { Rng } from '../core/Rng.js';
import { Kind } from './Alien.js';
import { Boss } from './Boss.js';
import { Combo } from './Combo.js';
import { Ev } from './Events.js';
import { Grid } from './Grid.js';
import { Resolver } from './Resolver.js';
import { RowFeeder } from './RowFeeder.js';
import { alienOf } from './board.js';

/** ticks before the mothership notices that nobody has the species of its core */
const LOOK_EVERY = 20;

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
    /** @type {import('./Alien.js').Alien[]} aliens on the ship, ready to be fired */
    held = [];
    /** @type {{col: number, aliens: import('./Alien.js').Alien[], left: number}[]} */
    shots = [];
    combo = new Combo();
    /** shots fired so far */
    fired = 0;
    /** @type {Boss | null} the mothership above the formation, in the last level of a world */
    boss = null;
    #shotLimit;
    #events = [];
    #emit = (event) => this.#events.push(event);
    #resolver = new Resolver(this.grid, (event) => this.#onBlast(event), this.combo);
    /** @type {RowFeeder | null} null when the board is a fixed example */
    #feeder = null;
    /** rows there at the beginning */
    #start = 0;
    #tap = null;
    #bonus = 0;
    #clearedAt = -1;

    /**
     * @param {Object} [options]
     * @param {number} [options.seed]
     * @param {number[][]} [options.board] a still formation with no new rows: one list per column, top first: see board.js
     * @param {import('../config/Tuning.js').Invasion} [options.invasion] how the rows come
     * @param {number} [options.shotLimit]
     * @param {import('./Boss.js').BossData} [options.boss]
     */
    constructor({ seed = 1, board, invasion = SURVIVOR_INVASION, shotLimit = Infinity, boss } = {}) {
        this.#shotLimit = shotLimit;
        if (board) {
            let id = 1;
            this.grid.cols = board.map((list) => list.map((code) => alienOf(id++, code)));
            return;
        }
        const rng = new Rng(seed);
        this.#feeder = new RowFeeder(rng, invasion);
        if (boss) this.boss = new Boss(boss, rng.fork('boss'), this.#emit);
        this.#start = invasion.start;
        this.#deploy();
    }

    /** The formation, all at once. */
    #deploy() {
        for (let i = 0; i < this.#start; i++) this.#feeder.fill(this.grid, 1);
        this.boss?.plate(this.grid);
        this.boss?.forge(this.grid);
        this.boss?.look(this.#aliens);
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

    /** Infinity when the player can fire as much as they like. */
    get shotsLeft() {
        return this.#shotLimit - this.fired;
    }

    /** The longest a column can be: the mothership takes some of the room. */
    get maxRows() {
        return this.boss ? MAX_ROWS - BOSS_ROWS : MAX_ROWS;
    }

    /** Nothing is flying and nothing explodes. */
    get still() {
        return !this.busy && this.shots.length === 0;
    }

    /** True when the next row would end the run. */
    get inDanger() {
        return this.grid.tallest >= this.maxRows;
    }

    /** The events since the last call. */
    drain() {
        return this.#events.splice(0);
    }

    /** Slide the ship under a column. */
    moveTo(col) {
        if (!this.over) this.shipCol = Math.min(COLS - 1, Math.max(0, col));
    }

    /** The only action: grab with empty hands, fire with an alien on board. */
    act() {
        if (this.over) return;
        if (this.shotsLeft <= 0) {
            this.#emit({ type: Ev.DENY, col: this.shipCol });
            return;
        }
        this.#tap = { col: this.shipCol, left: TAP_MEMORY };
        this.#tryTap();
    }

    step() {
        if (this.over) return;
        this.tick++;
        this.#tryTap();
        this.#moveShots();
        this.#resolver.step();
        this.#burnCombo();
        if (this.boss) this.#moveBoss();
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
        this.#emit({ type: Ev.GRAB, col, aliens: this.held });
        return true;
    }

    #fire(col) {
        const flying = this.shots.filter((shot) => shot.col === col).reduce((sum, shot) => sum + shot.aliens.length, 0);
        if (this.grid.cols[col].length + flying + this.held.length > this.maxRows + OVERFLOW_ROWS) {
            this.#emit({ type: Ev.DENY, col });
            return true;
        }
        this.fired++;
        this.shots.push({ col, aliens: this.held, left: SHOT_TICKS });
        this.#emit({ type: Ev.FIRE, col, aliens: this.held });
        this.held = [];
        return true;
    }

    #moveShots() {
        for (const shot of this.shots) {
            shot.left--;
            if (shot.left === 0) this.#land(shot);
        }
        this.shots = this.shots.filter((shot) => shot.left > 0);
    }

    /** Through a gap in the formation the shot reaches the mothership, if it is there. A bomb goes off next to it. */
    #land({ col, aliens }) {
        if (aliens[0].kind !== Kind.BOMB && this.boss?.isOpen(col, this.grid) && this.boss.take(col, aliens)) {
            this.#afterHit();
            return;
        }
        this.grid.append(col, aliens);
        this.#emit({ type: Ev.LAND, col });
        this.#resolver.landed(this.grid.spot(col, this.grid.cols[col].length - 1));
    }

    #onBlast(event) {
        this.#emit(event);
        if (event.type === Ev.MATCH) this.boss?.feel(event);
        if (event.type === Ev.BURST && this.boss?.struck()) this.#afterHit();
    }

    /** The mothership has been hurt. */
    #afterHit() {
        if (this.boss.isDown || this.boss.isRising) this.#scatter();
        this.boss.forge(this.grid);
        this.boss.look(this.#aliens);
    }

    /** Without the mothership nothing holds the formation. */
    #scatter() {
        const { spots } = this.grid;
        if (spots.length > 0) this.#emit({ type: Ev.BURST, spots, chain: 1 });
        this.grid.remove(new Set(spots.map(({ alien }) => alien.id)));
    }

    /** Every alien the player can still use. */
    get #aliens() {
        return [...this.held, ...this.shots.flatMap(({ aliens }) => aliens), ...this.grid.cols.flat()];
    }

    /** The time of the combo stops while a shot flies or something explodes. */
    #burnCombo() {
        if (!this.still) return;
        const lost = this.combo.step();
        if (lost > 0) this.#emit({ type: Ev.COMBO_LOST, count: lost });
    }

    // ---- the invasion

    #moveBoss() {
        if (this.boss.step()) {
            this.#deploy();
            this.#emit({ type: Ev.ROW });
        }
        if (this.tick % LOOK_EVERY === 0) this.boss.look(this.#aliens);
        this.#feeder.pace = this.boss.pace;
        if (!this.still) return;
        const col = this.boss.drop(this.grid);
        if (col !== null) this.grid.append(col, [this.#feeder.create(0, Kind.BOMB)]);
    }

    #advanceRows() {
        const busy = !this.still;
        if (this.boss?.isDown || this.boss?.isRising) return;
        if (!busy && this.grid.count === 0) this.#rewardClear();
        if (!this.#feeder.tick(this.grid, { busy, loaded: this.held.length > 0 })) return;
        const before = this.wave;
        this.#feeder.feed(this.grid);
        this.boss?.plate(this.grid);
        this.#emit({ type: Ev.ROW });
        this.boss?.look(this.#aliens);
        if (this.grid.tallest > this.maxRows) {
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
