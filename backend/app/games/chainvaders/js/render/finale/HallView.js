import { C, RAINBOW, comboColor } from '../../config/Palette.js';
import { LEVELS_PER_WORLD, MAX_STARS, WORLDS } from '../../config/Worlds.js';
import { mix } from '../colors.js';
import { disc } from '../shapes.js';
import { outCubic, progress } from '../ui/ease.js';
import { slam } from './slam.js';

/** heights of the pieces, from top to bottom: what is left of the screen goes between them */
const PIECES = { title: 52, total: 24, medals: 37, rank: 36, button: 32, floor: 24 };
const GAP = { least: 3, most: 18 };
const LINE = 26;
/** half of a firework */
const MIN_SKY = 24;
const TITLE = ['GALAXY', 'SAVED!'];
const TITLE_DELAY = 14;
const MEDAL = { radius: 11, step: 25, wide: 34, from: 3, ticks: 10 };
const BAR = { w: 112, h: 5 };
const POP_TICKS = 12;
/** stars flying from a medal to the total, and how long each takes */
const FLYING = { count: 4, ticks: 22, apart: 8, until: 32 };
const ALL_STARS = LEVELS_PER_WORLD * MAX_STARS;

/** The hall of fame at the end of the game: a medal for each world, all the stars and the rank they are worth. */
export class HallView {
    #ui;
    #layout;
    #sprites;

    /** @param {import('../../screens/Screen.js').App} app */
    constructor({ ui, layout, sprites }) {
        this.#ui = ui;
        this.#layout = layout;
        this.#sprites = sprites;
    }

    /** The top of each piece. @returns {Record<keyof typeof PIECES, number>} */
    get rows() {
        const { h } = this.#layout;
        const heights = Object.values(PIECES);
        const free = h - heights.reduce((sum, each) => sum + each, 0);
        const gap = Math.min(GAP.most, Math.max(GAP.least, Math.floor(free / (heights.length + 1))));
        let y = h - heights.reduce((sum, each) => sum + each + gap, 0);
        // a tall screen: the words go up a little, the dancers stay on the floor
        const lift = Math.round((y - gap) * 0.6);
        return Object.fromEntries(Object.entries(PIECES).map(([name, height]) => {
            const top = y - (name === 'floor' ? 0 : lift);
            y += height + gap;
            return [name, top];
        }));
    }

    get floorY() {
        return this.#layout.h - 5;
    }

    /** Where there is nothing written: the width of the words, and the heights free above and below them. */
    get sky() {
        const { title, button } = this.rows;
        return { words: BAR.w + 40, above: [MIN_SKY, Math.max(MIN_SKY, title - MIN_SKY)], below: [button + 50, this.floorY - 60] };
    }

    /** The centre of the medal of a world. */
    medal(world) {
        const { w } = this.#layout;
        const step = Math.min(MEDAL.wide, Math.max(MEDAL.step, Math.floor((w - 20) / WORLDS.length)));
        return { x: Math.round(w / 2 + (world - (WORLDS.length - 1) / 2) * step), y: this.rows.medals + MEDAL.radius + 1 };
    }

    /** Where the rank is written. */
    get rankPlace() {
        return { x: this.#layout.w / 2, y: this.rows.rank + 8 };
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {{age: number, count: ReturnType<import('../../app/FinaleTally.js').FinaleTally['at']>, rankAge: number}} state rankAge: ticks since the last rank was won
     */
    draw(ctx, { age, count, rankAge }) {
        const { w } = this.#layout;
        const { title } = this.rows;
        TITLE.forEach((text, i) => slam(ctx, this.#ui, text, { x: w / 2, y: title + 2 + i * LINE, age: age - i * TITLE_DELAY, room: w }));
        this.#drawTotal(ctx, count.total);
        count.worlds.forEach((world, i) => this.#drawMedal(ctx, i, world));
        count.worlds.forEach((world, i) => this.#drawFlying(ctx, i, world));
        this.#drawRank(ctx, count, { age, rankAge });
    }

    get #star() {
        return this.#ui.icons.bigStar;
    }

    /** Where the stars go. */
    get #totalPlace() {
        return { x: this.#layout.w / 2 - 34, y: this.rows.total + 11 };
    }

    #drawTotal(ctx, total) {
        const star = this.#star;
        const { x, y } = this.#totalPlace;
        const size = Math.round(star.width * 0.75);
        ctx.drawImage(star, Math.round(x - size / 2), Math.round(y - size / 2), size, size);
        const text = String(total);
        const left = x + 17;
        this.#ui.text(ctx, text, left, y - 11, { scale: 3, align: 'left', color: C.gold });
        this.#ui.text(ctx, `/${WORLDS.length * ALL_STARS}`, left + this.#ui.measure(text, 3) + 5, y + 3, { align: 'left', color: C.grey });
    }

    /** It falls on its place from near the player. */
    #drawMedal(ctx, index, { age, count }) {
        if (age < 0) return;
        const { accent, shade, kind, species } = WORLDS[index];
        const { x, y } = this.medal(index);
        const scale = MEDAL.from + (1 - MEDAL.from) * outCubic(progress(age, 0, MEDAL.ticks));
        const isPerfect = count === ALL_STARS;
        const radius = MEDAL.radius * scale;
        disc(ctx, x, y, radius + 1, C.ink);
        disc(ctx, x, y, radius, isPerfect ? RAINBOW[Math.floor(age / 6) % RAINBOW.length] : C.gold);
        disc(ctx, x, y, radius * 0.8, age < 5 ? C.white : mix(shade, C.ink, 0.25));
        const picture = kind === 'mother' ? this.#ui.icons.mothership : this.#sprites.alien({ kind, species }, Math.floor(age / 14) % 2).canvas;
        const fit = scale * Math.min(1, (MEDAL.radius * 1.7) / picture.width);
        const [pw, ph] = [picture.width * fit, picture.height * fit].map(Math.round);
        ctx.drawImage(picture, Math.round(x - pw / 2), Math.round(y - ph / 2), pw, ph);
        this.#ui.text(ctx, String(count), x, y + MEDAL.radius + 5, { color: isPerfect ? C.gold : accent });
    }

    /** A few stars leave the medal while it is being counted. */
    #drawFlying(ctx, index, { age, count }) {
        if (age < 0 || age > FLYING.until + FLYING.ticks || count === 0) return;
        const { tinyStar } = this.#ui.icons;
        const from = this.medal(index);
        const to = this.#totalPlace;
        for (let i = 0; i < FLYING.count; i++) {
            const t = (age - i * FLYING.apart) / FLYING.ticks;
            if (t <= 0 || t >= 1) continue;
            const x = from.x + (to.x - from.x) * t;
            const y = from.y + (to.y - from.y) * t ** 2 + Math.sin(t * Math.PI) * 12;
            ctx.drawImage(tinyStar, Math.round(x - tinyStar.width / 2), Math.round(y - tinyStar.height / 2));
        }
    }

    /** The rank, and how far the next one is. */
    #drawRank(ctx, { total, rank: { index, rank, next, part } }, { age, rankAge }) {
        const ui = this.#ui;
        const { x } = this.rankPlace;
        const y = this.rows.rank;
        const isNew = rankAge < POP_TICKS;
        const color = rank.color ?? comboColor(5, age);
        ui.text(ctx, rank.name, x, isNew ? y - 4 : y, { scale: isNew ? 3 : 2, color: isNew && rankAge % 4 < 2 ? C.white : color });
        const left = Math.round(x - BAR.w / 2);
        const top = y + 20;
        ctx.fillStyle = C.ink;
        ctx.fillRect(left - 1, top - 1, BAR.w + 2, BAR.h + 2);
        ctx.fillStyle = '#2c2750';
        ctx.fillRect(left, top, BAR.w, BAR.h);
        ctx.fillStyle = color;
        ctx.fillRect(left, top, Math.round(BAR.w * part), BAR.h);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fillRect(left, top, Math.round(BAR.w * part), 1);
        ui.text(ctx, next ? wayTo(next, total) : 'EVERY STAR IS YOURS!', x, top + BAR.h + 4, { color: index === 0 ? C.grey : C.white });
    }
}

function wayTo({ stars, name }, total) {
    const missing = stars - total;
    return `${missing} ${missing === 1 ? 'STAR' : 'STARS'} TO ${name}`;
}
