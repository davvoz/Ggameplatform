import { C } from '../config/Palette.js';
import { Kind } from '../sim/Alien.js';

const NEWS = {
    [Kind.BOMB]: ['BOMB!', 'FIRE IT ANYWHERE'],
    [Kind.ARMOR]: ['ARMOUR!', 'BLAST NEXT TO IT'],
    [Kind.ROCKET]: ['ROCKET!', 'IT CLEARS ITS LINE'],
};
/** The end of a fight in a word. */
export const VERDICTS = {
    won: { text: 'CLEARED!', colors: [C.gold, C.white] },
    invaded: { text: 'INVADED!', colors: [C.red, C.white] },
    shots: { text: 'NO SHOTS!', colors: [C.red, C.white] },
};
const BANNER_LIFE = 120;
const NEWS_LIFE = 190;
const GO_TICKS = 24;
const HURRY = 0.8;
const SHIP_ROOM = 22;

const padded = (score) => String(score).padStart(6, '0');

/** Everything written over a fight: the bar at the top, the count and the banners. */
export class FightOverlay {
    #font;
    #sprites;
    #layout;

    /** @param {{sprites: import('./Sprites.js').Sprites, font: import('./Font.js').Font, layout: import('./Layout.js').Layout}} parts */
    constructor({ font, sprites, layout }) {
        this.#font = font;
        this.#sprites = sprites;
        this.#layout = layout;
    }

    /** The dark bar at the top, with the time left to the next row at its bottom. */
    bar(ctx, rowProgress) {
        const { left, top, w, boardTop, fieldW } = this.#layout;
        ctx.fillStyle = C.ink;
        ctx.fillRect(0, 0, w, boardTop);
        ctx.fillStyle = '#2c2750';
        ctx.fillRect(left, top + 22, fieldW, 3);
        ctx.fillStyle = rowProgress > HURRY ? C.red : C.cyan;
        ctx.fillRect(left, top + 22, Math.round(fieldW * rowProgress), 3);
    }

    /** What a Survivor run shows on the bar. @param {{score: number, wave: number}} state */
    score(ctx, { score, wave }) {
        const { left, top } = this.#layout;
        const text = padded(score);
        if (text.length > 6) this.#font.draw(ctx, text, left + 1, top + 8);
        else this.#font.draw(ctx, text, left + 1, top + 4, { scale: 2 });
        this.#font.draw(ctx, 'WAVE', left + 86, top + 3, { color: C.grey, align: 'center' });
        this.#font.draw(ctx, String(wave), left + 86, top + 12, { color: C.gold, align: 'center' });
    }

    /** Words of advice, in the free space between the line and the ship. @param {string[]} lines */
    hint(ctx, lines) {
        const { w, centerX, lineY } = this.#layout;
        ctx.fillStyle = 'rgba(11, 10, 26, 0.82)';
        ctx.fillRect(0, lineY + 4, w, 3 + lines.length * 11);
        lines.forEach((line, i) => this.#font.draw(ctx, line, centerX, lineY + 7 + i * 11, { align: 'center', color: C.cyan }));
    }

    /** @param {{left: number, brief: string[]}} state brief: the level and what it asks, if any */
    countdown(ctx, { left, brief }) {
        const { centerX, lineY } = this.#layout;
        const go = left <= GO_TICKS;
        this.#font.draw(ctx, go ? 'GO!' : 'READY?', centerX, lineY - 40, { scale: 3, align: 'center', color: go ? C.gold : C.white });
        brief.forEach((line, i) => this.#font.draw(ctx, line, centerX, lineY - 63 + i * 12, { align: 'center', color: i === 0 ? C.white : C.gold }));
    }

    bannerOpen({ news, age }) {
        return age <= (news ? NEWS_LIFE : BANNER_LIFE);
    }

    /** The name of the wave and, the first time, its new alien. */
    banner(ctx, { wave, news, age }) {
        if (!this.bannerOpen({ news, age })) return;
        const { w, centerX, lineY, shipY } = this.#layout;
        const height = news ? 46 : 22;
        const open = Math.min(1, age / 8);
        // in the free space between the line and the ship
        const y = Math.min(lineY + 4, shipY - SHIP_ROOM - height);
        ctx.fillStyle = 'rgba(11, 10, 26, 0.82)';
        ctx.fillRect(0, Math.round(y + (height / 2) * (1 - open)), w, Math.round(height * open));
        if (open < 1) return;
        this.#font.draw(ctx, `WAVE ${wave}`, centerX, y + 4, { scale: 2, align: 'center', color: C.gold });
        if (news) this.#news(ctx, news, y + 20, age);
    }

    /** How the fight has ended. @param {import('../app/missions.js').Verdict} kind */
    verdict(ctx, kind, age) {
        this.#verdict(ctx, { ...VERDICTS[kind], age });
    }

    #verdict(ctx, { text, age, colors: [main, other] }) {
        const { centerX, lineY } = this.#layout;
        this.#font.draw(ctx, text, centerX, lineY - 60, { scale: age < 5 ? 3 : 2, align: 'center', color: age % 12 < 6 ? main : other });
    }

    /** A new alien: its picture, its name and how to deal with it. */
    #news(ctx, kind, y, age) {
        const { centerX } = this.#layout;
        const [name, advice] = NEWS[kind];
        const { canvas } = this.#sprites.alien({ kind, species: 0 }, Math.floor(age / 10) % 2);
        const left = centerX - (this.#font.measure(name) + canvas.width + 4) / 2;
        ctx.drawImage(canvas, Math.round(left), y);
        this.#font.draw(ctx, name, left + canvas.width + 4, y + 4, { color: C.red });
        this.#font.draw(ctx, advice, centerX, y + 16, { align: 'center' });
    }
}
