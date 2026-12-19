import { C } from '../config/Palette.js';
import { MAX_STARS } from '../config/Worlds.js';

const STARS_X = 74;
const ROOM = 72;
const NUMBER_H = 2;
const HURRY = 5;
const BOSS_BAR = { w: 68, h: 6 };
/** one for each body */
const BOSS_NAMES = ['MOTHERSHIP', 'THE QUEEN'];
const DIM = '#2c2750';

/**
 * @typedef {Object} LevelStatus
 * @property {{left: number, label: string, species?: number, kind?: string}[]} parts what is still to do
 * @property {{count: number, margin: number | null, unit: string}} stars
 * @property {{left: number, total: number} | null} shots when they are counted
 * @property {{form: number, strength: number, maxHp: number, isAngry: boolean, isDizzy: boolean, isShut: boolean} | null} boss
 */

/** The bar at the top of a level: what is left to do and the stars still to win. */
export class LevelHud {
    #font;
    #sprites;
    #layout;
    #icons;

    constructor({ font, sprites, layout, icons }) {
        this.#font = font;
        this.#sprites = sprites;
        this.#layout = layout;
        this.#icons = icons;
    }

    /** @param {LevelStatus} status */
    draw(ctx, { parts, stars, shots, boss }) {
        const { left, top } = this.#layout;
        if (boss) this.#boss(ctx, boss, left, top);
        else if (shots) this.#single(ctx, { left: shots.left, label: 'SHOTS' }, left, top);
        else if (parts.length === 1) this.#single(ctx, parts[0], left, top);
        else parts.forEach((part, i) => this.#small(ctx, part, left + i * 36, top));
        this.#stars(ctx, stars, left + STARS_X, top);
        if (shots) this.#pips(ctx, shots, stars.margin);
    }

    #single(ctx, { left: count, label, species }, x, y) {
        let at = x + 1;
        if (species !== undefined) at += this.#alien(ctx, { species }, at - 1, y + 2);
        const text = String(count);
        this.#font.draw(ctx, text, at, y + 4, { scale: NUMBER_H });
        at += this.#font.measure(text, NUMBER_H) + 4;
        const fits = at + this.#font.measure(label) <= x + ROOM;
        if (species === undefined && fits) this.#font.draw(ctx, label, at, y + 11, { color: C.gold });
    }

    #small(ctx, { left: count, species, kind }, x, y) {
        const at = x + this.#alien(ctx, { species, kind }, x, y + 2);
        this.#font.draw(ctx, count > 0 ? String(count) : 'OK', at, y + 7, { color: count > 0 ? C.white : C.gold });
    }

    /** @returns {number} the room it takes */
    #alien(ctx, { species = 0, kind = 'normal' }, x, y) {
        const { canvas } = this.#sprites.alien({ kind, species }, 0);
        ctx.drawImage(canvas, x, y);
        return canvas.width + 2;
    }

    #boss(ctx, { form, strength, maxHp, isAngry, isDizzy, isShut }, x, y) {
        this.#font.draw(ctx, BOSS_NAMES[form], x + 1, y + 3, { color: C.gold });
        const { w, h } = BOSS_BAR;
        ctx.fillStyle = DIM;
        ctx.fillRect(x + 1, y + 13, w, h);
        ctx.fillStyle = isShut ? C.steelDark : bossColor(isAngry, isDizzy);
        ctx.fillRect(x + 1, y + 13, Math.round(w * strength), h);
        ctx.fillStyle = C.ink;
        for (let i = 1; i < maxHp; i++) ctx.fillRect(x + 1 + Math.round((w * i) / maxHp), y + 13, 1, h);
    }

    /** The stars still lit and, in a race against time, when the next goes out. */
    #stars(ctx, { count, margin, unit }, x, y) {
        const { tinyStar, emptyTinyStar } = this.#icons;
        const step = tinyStar.width - 1;
        for (let i = 0; i < MAX_STARS; i++) ctx.drawImage(i < count ? tinyStar : emptyTinyStar, x + i * step, y + 1);
        if (margin === null || unit !== 'seconds') return;
        const seconds = Math.ceil(margin);
        this.#font.draw(ctx, `${seconds}S`, x + (step * MAX_STARS) / 2, y + 12, { align: 'center', color: seconds <= HURRY ? C.red : C.white });
    }

    /** A mark for each shot: the golden ones do not cost a star. */
    #pips(ctx, { left: count, total }, margin) {
        const { left, top, fieldW } = this.#layout;
        const step = fieldW / total;
        for (let i = 0; i < total; i++) {
            const spent = i < total - count;
            const safe = margin === null || i < total - count + margin;
            ctx.fillStyle = spent ? DIM : pipColor(safe);
            ctx.fillRect(Math.round(left + i * step), top + 22, Math.round(step) - 2, 3);
        }
    }
}

function bossColor(isAngry, isDizzy) {
    if (isDizzy) return C.gold;
    return isAngry ? C.red : C.cyan;
}

const pipColor = (safe) => (safe ? C.gold : C.steelDark);
