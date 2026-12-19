import { C, SPECIES_TONES } from '../config/Palette.js';
import { BOSS_ROWS, BOSS_WIDTH, REBORN_AT } from '../config/Tuning.js';
import { CELL_H, CELL_W } from './Layout.js';
import { RebirthView } from './RebirthView.js';
import { CORE_Y, bakeBoss, bakeQueen } from './bossSprite.js';
import { ShutterView } from './ShutterView.js';
import { ring } from './shapes.js';

/** the stars around its head go out as it comes to its senses */
const STARS = { count: 3, rx: 21, ry: 5, y: -11, turn: 14 };
const DIZZY_CORE_TICKS = 7;
const DIZZY_SWAY = 4;
const DROP_KICK = -4;

const GLIDE = 0.12;
const HIT_LIFE = 16;
const SHIELD_LIFE = 22;
const KICK = 7;
/** for its dome not to end under the bar at the top */
const LOWER = 2;
const LAMP_TICKS = 18;
/** it burns for a while before it goes to pieces */
const DEATH = { life: 64, every: 5, reachX: 24, reachY: 12 };

/** Draws the mothership, with the species that hurts it in its core. */
export class BossView {
    #sprites;
    #layout;
    /** one picture for each colour of the hull, painted the first time it is needed */
    #fleet = new Map();
    #ship;
    /** the pictures of what comes back after its first life, painted only if it happens */
    #queen = null;
    #rebirth = new RebirthView();
    /** @type {ShutterView} */
    #shutter;
    /** @type {number | null} */
    #x = null;
    #age = 0;
    #hit = 0;
    #shield = 0;
    #kick = 0;
    /** ticks since it was beaten, null before */
    #dying = null;
    /** the very last one burns until the scene changes */
    #burnsOn = false;

    /** @param {import('./Sprites.js').Sprites} sprites @param {import('./Layout.js').Layout} layout */
    constructor(sprites, layout) {
        this.#sprites = sprites;
        this.#layout = layout;
    }

    /** @param {string} [hull] */
    dress(hull) {
        if (!this.#fleet.has(hull)) this.#fleet.set(hull, { ship: bakeBoss(hull), shutter: new ShutterView(hull) });
        const { ship, shutter } = this.#fleet.get(hull);
        this.#ship = ship;
        this.#shutter = shutter;
    }

    clear() {
        this.#x = null;
        this.#hit = 0;
        this.#shield = 0;
        this.#kick = 0;
        this.#dying = null;
        this.#burnsOn = false;
        this.#shutter?.clear();
    }

    /** Where its centre is. */
    get place() {
        const { boardTop } = this.#layout;
        const sway = Math.sin(this.#age / 22) * 1.5;
        return { x: this.#x ?? 0, y: boardTop + (BOSS_ROWS * CELL_H) / 2 + LOWER + sway - this.#kick };
    }

    /** Where its core is. */
    get core() {
        const { x, y } = this.place;
        return { x, y: y + CORE_Y };
    }

    hit() {
        this.#hit = HIT_LIFE;
        this.#kick = KICK;
    }

    /** A bomb leaves the hatch. */
    drop() {
        this.#kick = DROP_KICK;
    }

    refuse() {
        this.#shield = SHIELD_LIFE;
    }

    rattle() {
        this.#shutter.rattle();
    }

    /** @param {{burnsOn?: boolean}} [how] burnsOn: it never goes to pieces */
    die({ burnsOn = false } = {}) {
        this.#dying = 0;
        this.#burnsOn = burnsOn;
    }

    /**
     * @param {import('../sim/Boss.js').Boss} boss
     * @returns {{spots: {x: number, y: number}[], falls: boolean, forms: boolean}} where it burns now, and whether it goes to pieces, or is whole again
     */
    tick(boss) {
        this.#age++;
        const target = this.#layout.colX(boss.col) + ((BOSS_WIDTH - 1) * CELL_W) / 2;
        this.#x = this.#x === null ? target : this.#x + (target - this.#x) * GLIDE;
        this.#hit = Math.max(0, this.#hit - 1);
        this.#shield = Math.max(0, this.#shield - 1);
        this.#kick *= 0.82;
        this.#shutter.tick(boss.isShut);
        return { ...this.#burn(), forms: this.#form(boss) };
    }

    /** The pieces come together: it is the queen. */
    #form({ form }) {
        if (form === 0 || this.#dying === null || this.#ship === this.#queen) return false;
        this.#dying = null;
        this.#queen ??= bakeQueen();
        this.#ship = this.#queen;
        this.hit();
        return true;
    }

    #burn() {
        if (this.#dying === null) return { spots: [], falls: false };
        this.#dying++;
        const burns = !this.#isGone && this.#dying % DEATH.every === 1;
        const { x, y } = this.place;
        const spread = (reach) => (Math.random() * 2 - 1) * reach;
        return {
            spots: burns ? [{ x: x + spread(DEATH.reachX), y: y + spread(DEATH.reachY) }] : [],
            falls: this.#dying === DEATH.life && !this.#burnsOn,
        };
    }

    get #isGone() {
        return this.#dying !== null && this.#dying >= DEATH.life && !this.#burnsOn;
    }

    /** For the pieces it breaks into. */
    get chunks() {
        return this.#ship.chunks;
    }

    /** The beam the formation hangs from: above it there is only the mothership. */
    drawDeck(ctx) {
        const { left, fieldW, deckY } = this.#layout;
        ctx.fillStyle = C.ink;
        ctx.fillRect(left - 2, deckY - 3, fieldW + 4, 4);
        ctx.fillStyle = C.steelDark;
        ctx.fillRect(left - 2, deckY - 3, fieldW + 4, 2);
        ctx.fillStyle = '#39406a';
        for (let x = left; x < left + fieldW; x += CELL_W) ctx.fillRect(x - 1, deckY - 3, 2, 2);
    }

    /** @param {CanvasRenderingContext2D} ctx @param {import('../sim/Boss.js').Boss} boss */
    draw(ctx, boss) {
        if (this.#isGone) {
            if (boss.isRising) this.#drawRebirth(ctx, boss.risingAge);
            return;
        }
        const { x, y } = this.place;
        const tremble = this.#tremble(boss);
        const picture = this.#picture(boss);
        ctx.drawImage(picture, Math.round(x - picture.width / 2) + tremble, Math.round(y - picture.height / 2));
        if (boss.core >= 0 && this.#dying === null) this.#drawCore(ctx, this.#coreOf(boss), { x: x + tremble, y: y + CORE_Y });
        if (boss.rivets.total > 0) this.#shutter.draw(ctx, { x: x + tremble, y: y + CORE_Y }, boss.rivets);
        if (this.#shield > 0) this.#drawShield(ctx, x, y);
        if (boss.isDizzy && this.#dying === null) this.#drawStars(ctx, x + tremble, y, boss.dizziness);
    }

    #drawRebirth(ctx, risingAge) {
        this.#queen ??= bakeQueen();
        const part = Math.max(0, (risingAge - DEATH.life) / (REBORN_AT - DEATH.life));
        this.#rebirth.draw(ctx, { place: this.place, core: this.core, chunks: this.#queen.chunks, part, age: this.#age });
    }

    #tremble({ isDizzy }) {
        if (this.#hit > 0 || this.#dying !== null) return (this.#age % 2) * 2 - 1;
        return isDizzy ? Math.round(Math.sin(this.#age / 6) * DIZZY_SWAY) : 0;
    }

    #drawStars(ctx, x, y, left) {
        const frames = this.#sprites.bit('star');
        const count = Math.ceil(left * STARS.count);
        for (let i = 0; i < count; i++) {
            const angle = this.#age / STARS.turn + (i * Math.PI * 2) / STARS.count;
            const star = frames[Math.floor(this.#age / 8 + i) % frames.length];
            ctx.drawImage(star, Math.round(x + Math.cos(angle) * STARS.rx - star.width / 2), Math.round(y + STARS.y + Math.sin(angle) * STARS.ry - star.height / 2));
        }
    }

    #picture({ isAngry }) {
        const { calm, angry, flash } = this.#ship;
        const burning = this.#dying !== null && this.#age % 6 < 2;
        if (burning || (this.#hit > 0 && this.#hit % 6 > 2)) return flash;
        return (isAngry ? angry : calm)[Math.floor(this.#age / LAMP_TICKS) % 2];
    }

    /** While it is dizzy every species hurts it: the core shows them all, in turn. */
    #coreOf({ isDizzy, core }) {
        return isDizzy ? Math.floor(this.#age / DIZZY_CORE_TICKS) % SPECIES_TONES.length : core;
    }

    #drawCore(ctx, species, { x, y }) {
        const { main } = SPECIES_TONES[species];
        const beat = this.#age % 30 < 15 ? 0 : 1;
        ring(ctx, { x, y, radius: 10 + beat, hole: 9 + beat }, main);
        const { canvas } = this.#sprites.alien({ kind: 'normal', species }, Math.floor(this.#age / LAMP_TICKS) % 2);
        ctx.drawImage(canvas, Math.round(x - canvas.width / 2), Math.round(y - canvas.height / 2));
    }

    #drawShield(ctx, x, y) {
        if (this.#shield % 6 > 3) return;
        ctx.fillStyle = C.cyan;
        for (let i = -27; i <= 27; i += 3) {
            const drop = Math.round(Math.sqrt(Math.max(0, 1 - (i / 29) ** 2)) * 9);
            ctx.fillRect(Math.round(x + i) - 1, Math.round(y + 10 + drop), 3, 2);
        }
    }
}
