import { BOSS_SLIDE, BOSS_WIDTH, COLS, CORE_DAMAGE, REBIRTH_TICKS, REBORN_AT } from '../config/Tuning.js';
import { Kind, canMatch } from './Alien.js';
import { Ev } from './Events.js';
import { isRocket } from './Grid.js';
import { Shutter } from './Shutter.js';

const LAST_COL = COLS - BOSS_WIDTH;
/** after a hit nothing happens for a moment: the player must see the new core */
const DAZE = 45;
const TRICKS = ['bombs', 'iron', 'rockets'];

/**
 * What it can do besides moving: each world has its own trick.
 * @typedef {Object} Tricks
 * @property {{dropEvery: number, dizzy: number}} [bombs] it drops one in the gaps below it every so many
 *     ticks; one that goes off next to it leaves it dizzy for a while
 * @property {import('./Shutter.js').Iron} [iron] a shutter closes its core, and the rows come with an armour below it
 * @property {{damage: number}} [rockets] the rows come with a rocket below it, which hits it when it flies up
 *
 * @typedef {Tricks & {hp: number, angry?: Tricks}} Life angry: the tricks it changes to when half of this life is gone
 *
 * @typedef {Object} Manners
 * @property {number} moveEvery ticks it rests before it slides elsewhere
 * @property {number} angryPace how much faster everything goes when half of its life is gone
 * @property {Life[]} [lives] when it has more than one; otherwise its only life is written here
 * @property {boolean} [isLast] the last mothership of all: the game ends with it
 *
 * @typedef {Manners & Partial<Life>} BossData
 */

/**
 * The mothership, above the formation, which shields it. Only a column with no
 * aliens leads to it, and only the species shown by its core hurts it. While
 * it is dizzy every species does, and it neither moves nor sends anything.
 */
export class Boss {
    /** the first of the columns it covers */
    col = Math.floor(LAST_COL / 2);
    hp;
    maxHp;
    /** the species that hurts it */
    core = -1;
    /** the core before this one: it never shows the same twice in a row */
    #last = -1;
    /** @type {Life[]} */
    #lives;
    /** which of its lives this is, from 0 */
    life = 0;
    /** ticks before the next life begins, 0 when it is alive */
    #rising = 0;
    /** @type {Tricks['bombs'] | null} */
    #bombs = null;
    /** @type {Tricks['rockets'] | null} */
    #rockets = null;
    /** @type {import('./Grid.js').Spot[]} rockets flying up to it */
    #coming = [];
    /** armours to put at once on the formation */
    #forging = 0;
    #data;
    #rng;
    #emit;
    #goal = this.col;
    #rest;
    #slide = 0;
    #dizzy = 0;
    /** ticks before it has another bomb to drop */
    #reload = Infinity;
    /** @type {Shutter | null} */
    #shutter = null;

    /** @param {BossData} data @param {import('../core/Rng.js').Rng} rng @param {(event: Object) => void} emit */
    constructor(data, rng, emit) {
        this.#data = data;
        this.#rng = rng;
        this.#emit = emit;
        this.#lives = data.lives ?? [data];
        this.#rest = data.moveEvery;
        this.#fill();
        this.#arm(this.#life);
    }

    get #life() {
        return this.#lives[this.life];
    }

    #fill() {
        this.hp = this.#life.hp;
        this.maxHp = this.hp;
    }

    /** Take up some tricks and put down the ones it had. @param {Tricks} tricks */
    #arm({ bombs = null, iron, rockets = null }) {
        this.#dizzy = 0;
        this.#bombs = bombs;
        this.#reload = bombs?.dropEvery ?? Infinity;
        this.#rockets = rockets;
        this.#coming = [];
        this.#shutter = iron ? new Shutter(iron) : null;
    }

    get isDown() {
        return this.hp <= 0;
    }

    get isAngry() {
        return this.hp * 2 <= this.maxHp;
    }

    /** Beaten, but another life is about to begin. */
    get isRising() {
        return this.#rising > 0;
    }

    /** Ticks since it was beaten, while the next life is about to begin. */
    get risingAge() {
        return REBIRTH_TICKS - this.#rising;
    }

    /** The body it has, from 0: the new one comes out only when it is whole. */
    get form() {
        return this.risingAge < REBORN_AT ? this.life - 1 : this.life;
    }

    /** What is left of its life, 0 to 1. A new one fills up before the player's eyes. */
    get strength() {
        const filled = Math.max(0, this.risingAge - REBORN_AT) / (REBIRTH_TICKS - REBORN_AT);
        return (this.hp / this.maxHp) * filled;
    }

    get isDizzy() {
        return this.#dizzy > 0;
    }

    /** How much of the dizziness is left: 1 just after the bomb, 0 when it is over. */
    get dizziness() {
        return this.isDizzy ? this.#dizzy / this.#bombs.dizzy : 0;
    }

    /** Nothing hurts it behind its iron. */
    get isShut() {
        return this.#shutter?.isShut ?? false;
    }

    /** What still holds its shutter, over how many there are. */
    get rivets() {
        return { left: this.#shutter?.rivets ?? 0, total: this.#shutter?.total ?? 0 };
    }

    /** How fast it moves and sends its rows. */
    get pace() {
        if (this.isDizzy || this.isRising) return 0;
        return this.isAngry ? this.#data.angryPace : 1;
    }

    covers(col) {
        return col >= this.col && col < this.col + BOSS_WIDTH;
    }

    /** Can a shot in this column reach it? @param {import('./Grid.js').Grid} grid */
    isOpen(col, grid) {
        return !this.isDown && !this.isRising && this.covers(col) && grid.cols[col].length === 0;
    }

    /** Would these aliens hurt it? */
    fears([first]) {
        return first !== undefined && !this.isShut && canMatch(first) && (this.isDizzy || first.species === this.core);
    }

    /** A shot has reached it. @returns {boolean} false when the shield stops it, and the aliens stay there */
    take(col, aliens) {
        if (!this.fears(aliens)) {
            this.#emit({ type: Ev.BOSS_SHIELD, col, isShut: this.isShut });
            return false;
        }
        this.#wound(CORE_DAMAGE[Math.min(aliens.length, CORE_DAMAGE.length) - 1], { col, aliens });
        return true;
    }

    /** @param {number} blow @param {{col: number, aliens: import('./Alien.js').Alien[]}} by */
    #wound(blow, { col, aliens }) {
        const wasAngry = this.isAngry;
        const damage = Math.min(this.hp, blow);
        this.hp -= damage;
        this.#rest = Math.max(this.#rest, DAZE);
        this.#emit({ type: Ev.BOSS_HIT, col, aliens, damage });
        this.core = -1;
        if (this.isDown) this.#fall();
        else this.#suffer(this.isAngry && !wasAngry);
    }

    /** @param {boolean} isFed this hit has taken half of its life */
    #suffer(isFed) {
        if (isFed) this.#emit({ type: Ev.BOSS_ANGRY });
        if (isFed && this.#life.angry) this.#change(this.#life.angry);
        else if (this.#shutter?.strike()) this.#emit({ type: Ev.BOSS_SHUT });
    }

    /** Other tricks, in the middle of the fight. @param {Tricks} tricks */
    #change(tricks) {
        this.#arm(tricks);
        this.#forging = tricks.iron?.rivets ?? 0;
        this.#emit({ type: Ev.BOSS_ARM, tricks: TRICKS.filter((name) => tricks[name]) });
    }

    /** The end, or so it seems: with another life it comes back after a while. */
    #fall() {
        if (this.life === this.#lives.length - 1) {
            this.#emit({ type: Ev.BOSS_DOWN, isLast: Boolean(this.#data.isLast) });
            return;
        }
        this.life++;
        this.#fill();
        this.#arm({});
        this.#rising = REBIRTH_TICKS;
        this.#emit({ type: Ev.BOSS_BREAK });
    }

    /** @returns {boolean} true when the next life begins */
    #rise() {
        if (--this.#rising > 0) return false;
        this.#emit({ type: Ev.BOSS_BORN });
        this.#change(this.#life);
        return true;
    }

    /**
     * Something has gone off: the bombs that reach it, the armours that break and the rockets that take off.
     * @param {{spots: import('./Grid.js').Spot[], cracks: number}} blast
     */
    feel({ spots, cracks }) {
        if (this.isDown || this.isRising) return;
        this.#spin(spots);
        if (this.#rockets) this.#coming = spots.filter(({ alien, col }) => isRocket(alien) && alien.upright && this.covers(col));
        this.#loosen(cracks + spots.filter(({ alien }) => alien.kind === Kind.ARMOR).length);
    }

    /** The explosion is over: the rockets below it arrive. @returns {boolean} true when they hurt it */
    struck() {
        const rockets = this.#coming;
        this.#coming = [];
        if (rockets.length === 0 || this.isDown || this.isRising) return false;
        this.#wound(this.#rockets.damage * rockets.length, { col: rockets[0].col, aliens: rockets.map(({ alien }) => alien) });
        return true;
    }

    #loosen(count) {
        if (count === 0 || !this.isShut) return;
        const opens = this.#shutter.loosen(count);
        this.#emit({ type: opens ? Ev.BOSS_OPEN : Ev.BOSS_RIVET });
    }

    /** A bomb that reaches it makes its head spin. */
    #spin(spots) {
        if (!this.#bombs || !spots.some(({ alien, col, row }) => alien.kind === Kind.BOMB && this.isNear(col, row))) return;
        this.#dizzy = this.#bombs.dizzy;
        this.#emit({ type: Ev.BOSS_DIZZY });
    }

    /** The fire of a bomb goes one cell further: from the first row it touches the ship. */
    isNear(col, row) {
        return row === 0 && col >= this.col - 1 && col <= this.col + BOSS_WIDTH;
    }

    /**
     * A bomb for a gap below it, when it has one ready.
     * @param {import('./Grid.js').Grid} grid
     * @returns {number | null} the column to close
     */
    drop(grid) {
        if (this.#reload > 0 || this.isDizzy || this.col !== this.#goal) return null;
        const gaps = grid.cols.flatMap((_, col) => (this.isOpen(col, grid) ? [col] : []));
        if (gaps.length === 0) return null;
        this.#reload = this.#bombs.dropEvery;
        const col = gaps[this.#rng.int(0, gaps.length - 1)];
        this.#emit({ type: Ev.BOSS_DROP, col });
        return col;
    }

    /** Put an armour, or a rocket, on one of the aliens that have just come out below it. @param {import('./Grid.js').Grid} grid */
    plate(grid) {
        if (!this.#shutter && !this.#rockets) return;
        const below = grid.cols.filter((_, col) => this.covers(col)).map(([first]) => first).filter(canMatch);
        if (below.length === 0) return;
        const alien = below[this.#rng.int(0, below.length - 1)];
        alien.kind = this.#shutter ? Kind.ARMOR : Kind.ROCKET;
        alien.upright = !this.#shutter;
    }

    /** Its iron has just closed: put the armours that open it on the formation, never where they would stop a column. @param {import('./Grid.js').Grid} grid */
    forge(grid) {
        if (this.#forging === 0) return;
        const free = grid.cols.flatMap((list) => list.slice(0, -1)).filter(canMatch);
        const aliens = [];
        while (aliens.length < this.#forging && free.length > 0) aliens.push(...free.splice(this.#rng.int(0, free.length - 1), 1));
        for (const alien of aliens) alien.kind = Kind.ARMOR;
        this.#forging = 0;
        this.#emit({ type: Ev.BOSS_FORGE, aliens });
    }

    /** Choose a core among the aliens there are, when it has none or nobody has it. @param {import('./Alien.js').Alien[]} aliens */
    look(aliens) {
        if (this.isRising) return;
        const species = [...new Set(aliens.filter(canMatch).map((alien) => alien.species))].sort((a, b) => a - b);
        if (species.length === 0 || species.includes(this.core)) return;
        const others = species.filter((each) => each !== this.#last);
        const choices = others.length > 0 ? others : species;
        this.core = choices[this.#rng.int(0, choices.length - 1)];
        this.#last = this.core;
    }

    /** @returns {boolean} true when it has just come back to life, and the formation with it */
    step() {
        if (this.isRising) return this.#rise();
        if (this.isDizzy) this.#dizzy--;
        else if (!this.isDown) this.#roam();
        return false;
    }

    #roam() {
        this.#reload -= this.pace;
        if (this.col !== this.#goal) this.#glide();
        else if ((this.#rest -= this.pace) <= 0) this.#leave();
    }

    #glide() {
        if (++this.#slide < BOSS_SLIDE) return;
        this.#slide = 0;
        this.col += Math.sign(this.#goal - this.col);
    }

    /** Choose another place. */
    #leave() {
        this.#rest = this.#data.moveEvery;
        const step = this.#rng.int(1, LAST_COL);
        this.#goal = (this.col + step) % (LAST_COL + 1);
    }
}
