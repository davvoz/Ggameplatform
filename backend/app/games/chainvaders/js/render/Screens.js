import { C, RAINBOW, SPECIES_TONES } from '../config/Palette.js';
import { Kind } from '../sim/Alien.js';

const NEWS = {
    [Kind.BOMB]: ['BOMB!', 'FIRE IT ANYWHERE'],
    [Kind.ARMOR]: ['ARMOUR!', 'BLAST NEXT TO IT'],
    [Kind.GUNNER]: ['GUNNER!', "DON'T STAY BELOW"],
};
const BANNER_LIFE = 120;
const NEWS_LIFE = 190;
const COUNT_UP_TICKS = 50;
const ROW_DELAY = 14;
const GO_TICKS = 24;
const HURRY = 0.8;
const SHIP_ROOM = 22;
const MAX_NAME = 11;
const LINE_H = 10;

const padded = (score) => String(score).padStart(6, '0');
const nameOf = ({ name }) => name.toUpperCase().slice(0, MAX_NAME);
const blink = (age, period = 50) => age % period < period * 0.65;

/** Everything written over the fight: score, title, banners and results. */
export class Screens {
    #font;
    #sprites;
    #layout;

    /** @param {{sprites: import('./Sprites.js').Sprites, font: import('./Font.js').Font, layout: import('./Layout.js').Layout}} parts */
    constructor({ font, sprites, layout }) {
        this.#font = font;
        this.#sprites = sprites;
        this.#layout = layout;
    }

    hud(ctx, sim, shownScore) {
        const { left, right, top, w, boardTop } = this.#layout;
        ctx.fillStyle = C.ink;
        ctx.fillRect(0, 0, w, boardTop);
        const text = padded(shownScore);
        if (text.length > 6) this.#font.draw(ctx, text, left + 1, top + 8);
        else this.#font.draw(ctx, text, left + 1, top + 4, { scale: 2 });
        this.#font.draw(ctx, 'WAVE', left + 86, top + 3, { color: C.grey, align: 'center' });
        this.#font.draw(ctx, String(sim.wave), left + 86, top + 12, { color: C.gold, align: 'center' });
        // how long before the next row
        const full = right - left;
        ctx.fillStyle = '#2c2750';
        ctx.fillRect(left, top + 22, full, 3);
        ctx.fillStyle = sim.rowProgress > HURRY ? C.red : C.cyan;
        ctx.fillRect(left, top + 22, Math.round(full * sim.rowProgress), 3);
    }

    /** @param {{age: number, best: number, leader: import('../platform/PlatformGateway.js').Leader | null, caption: string, finger: {col: number, down: boolean}}} state */
    title(ctx, { age, best, leader, caption, finger }) {
        const { centerX, top, bottom, shipY } = this.#layout;
        this.#font.draw(ctx, 'CHAIN', centerX, top + 18, { scale: 3, align: 'center' });
        this.#rainbow(ctx, 'VADERS', top + 44, age);

        const hand = this.#sprites.finger.canvas;
        const lift = finger.down ? 8 : 12;
        ctx.drawImage(hand, Math.round(this.#layout.colX(finger.col) - hand.width / 2), shipY + lift);
        this.#font.draw(ctx, caption, centerX, shipY - 34, { align: 'center', color: C.gold });

        if (blink(age)) this.#button(ctx, 'TAP TO START', bottom - 41);
        if (leader) this.#font.draw(ctx, `1. ${nameOf(leader)} ${leader.score}`, centerX, bottom - 21, { align: 'center', color: C.gold });
        if (best > 0) this.#font.draw(ctx, `BEST ${best}`, centerX, bottom - 10, { align: 'center' });
    }

    countdown(ctx, left) {
        const { centerX, lineY } = this.#layout;
        const go = left <= GO_TICKS;
        this.#font.draw(ctx, go ? 'GO!' : 'READY?', centerX, lineY - 40, { scale: 3, align: 'center', color: go ? C.gold : C.white });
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

    paused(ctx) {
        this.#veil(ctx, 0.7);
        const { centerX, h } = this.#layout;
        this.#font.draw(ctx, 'PAUSED', centerX, h / 2 - 24, { scale: 3, align: 'center' });
        this.#font.draw(ctx, 'TAP TO RESUME', centerX, h / 2 + 8, { align: 'center', color: C.gold });
    }

    invaded(ctx, age) {
        const { centerX, lineY } = this.#layout;
        this.#font.draw(ctx, 'INVADED!', centerX, lineY - 60, { scale: age < 5 ? 3 : 2, align: 'center', color: age % 12 < 6 ? C.red : C.white });
    }

    /** @param {{result: Object, best: number, isNewBest: boolean, leader: import('../platform/PlatformGateway.js').Leader | null, age: number, canRestart: boolean}} state */
    results(ctx, { result, best, isNewBest, leader, age, canRestart }) {
        this.#veil(ctx, Math.min(0.86, age / 25));
        const { centerX, left, right, top, bottom } = this.#layout;
        const y = top + 30;
        this.#font.draw(ctx, 'SCORE', centerX, y, { align: 'center', scale: 2, color: C.grey });
        const counted = Math.round(result.score * Math.min(1, age / COUNT_UP_TICKS));
        this.#font.draw(ctx, String(counted), centerX, y + 22, { align: 'center', scale: 3, color: C.gold });
        if (age > COUNT_UP_TICKS) this.#record(ctx, { y: y + 50, best, isNewBest, age });

        const rows = [
            ['WAVE', result.wave, C.cyan], ['ALIENS', result.kills, SPECIES_TONES[2].main],
            ['BEST COMBO', result.bestCombo, C.gold], ['BEST CHAIN', `X${result.bestChain}`, C.red],
        ];
        if (leader) rows.push(['WEEK TOP', leader.score, C.white]);
        rows.forEach(([label, value, color], i) => {
            if (age < COUNT_UP_TICKS + (i + 1) * ROW_DELAY) return;
            const rowY = y + 80 + i * 14;
            this.#font.draw(ctx, label, left + 10, rowY);
            this.#font.draw(ctx, String(value), right - 10, rowY, { align: 'right', color });
        });
        if (canRestart && blink(age)) this.#button(ctx, 'PLAY AGAIN', bottom - 40);
    }

    /** XP or a level won, on a strip at the top. @param {{lines: string[], age: number}} state */
    reward(ctx, { lines, age }) {
        const { centerX, top } = this.#layout;
        const height = lines.length * LINE_H + 4;
        const y = top + 3 + Math.min(0, age * 3 - 24);
        const width = Math.max(...lines.map((line) => this.#font.measure(line))) + 12;
        ctx.fillStyle = C.ink;
        ctx.fillRect(Math.round(centerX - width / 2) - 1, y - 1, width + 2, height + 2);
        ctx.fillStyle = '#1560c8';
        ctx.fillRect(Math.round(centerX - width / 2), y, width, height);
        lines.forEach((line, i) => this.#font.draw(ctx, line, centerX, y + 3 + i * LINE_H, { align: 'center', color: i === 0 ? C.white : C.gold }));
    }

    #record(ctx, { y, best, isNewBest, age }) {
        const { centerX } = this.#layout;
        if (isNewBest) this.#font.draw(ctx, 'NEW BEST!', centerX, y, { align: 'center', scale: 2, color: age % 16 < 8 ? C.red : C.white });
        else this.#font.draw(ctx, `BEST ${best}`, centerX, y + 4, { align: 'center' });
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

    #rainbow(ctx, text, y, age) {
        const scale = 3;
        let x = this.#layout.centerX - this.#font.measure(text, scale) / 2;
        [...text].forEach((char, i) => {
            const lift = Math.round(Math.sin(age / 12 + i * 0.7) * 2);
            this.#font.draw(ctx, char, x, y + lift, { scale, color: RAINBOW[i % RAINBOW.length] });
            x += this.#font.measure(char, scale) + scale;
        });
    }

    #button(ctx, text, y) {
        const width = this.#font.measure(text) + 18;
        const x = Math.round(this.#layout.centerX - width / 2);
        ctx.fillStyle = C.ink;
        ctx.fillRect(x - 1, y - 6, width + 2, 21);
        ctx.fillStyle = '#a3123c';
        ctx.fillRect(x, y - 5, width, 19);
        ctx.fillStyle = C.red;
        ctx.fillRect(x, y - 5, width, 16);
        this.#font.draw(ctx, text, this.#layout.centerX, y, { align: 'center' });
    }

    #veil(ctx, opacity) {
        ctx.fillStyle = `rgba(11, 10, 26, ${opacity.toFixed(2)})`;
        ctx.fillRect(0, 0, this.#layout.w, this.#layout.h);
    }
}
