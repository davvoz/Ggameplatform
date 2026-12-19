import { C, COMBO_LOOKS, comboColor } from '../config/Palette.js';
import { measure } from './Font.js';
import { TIER_FIGURES } from './tierFigures.js';

const LIFE = 70;
const SCALE = 3;
/** free pixels at the sides of the screen */
const EDGE = 2;
const LETTER_DELAY = 2;
const FALL_TICKS = 8;
const FALL_FROM = 80;
const BOUNCE_TICKS = 10;
const FIGURE_TICKS = 34;

/** The name of a new tier: the letters slam down one by one over a figure of light. */
export class TierSplash {
    #font;
    #layout;
    #tier = 0;
    #age = LIFE;

    /** @param {import('./Font.js').Font} font @param {import('./Layout.js').Layout} layout */
    constructor(font, layout) {
        this.#font = font;
        this.#layout = layout;
    }

    get active() {
        return this.#age < LIFE;
    }

    get #top() {
        return this.#layout.lineY + 4;
    }

    get #text() {
        return COMBO_LOOKS[this.#tier - 1].name;
    }

    show(tier) {
        this.#tier = tier;
        this.#age = 0;
    }

    clear() {
        this.#age = LIFE;
    }

    /** @returns {{blocks: {x: number, y: number}[], color: string} | null} the pieces, when it breaks */
    tick() {
        if (!this.active) return null;
        this.#age++;
        if (this.active) return null;
        const blocks = this.#letters.flatMap(({ char, x }) => this.#font.blocks(char, x + measure(char, SCALE) / 2, this.#top, SCALE));
        return { blocks, color: comboColor(this.#tier, this.#age) };
    }

    /** The figure of the tier, opening behind the aliens. */
    drawFigure(ctx) {
        if (this.#age >= FIGURE_TICKS) return;
        ctx.fillStyle = comboColor(this.#tier, this.#age);
        TIER_FIGURES[this.#tier - 1](ctx, { x: this.#layout.centerX, y: this.#top + 10 }, this.#age);
    }

    drawLetters(ctx) {
        if (!this.active) return;
        this.#letters.forEach(({ char, x }, i) => {
            const age = this.#age - i * LETTER_DELAY;
            if (age <= 0) return;
            const white = age < FALL_TICKS + 6 && age % 4 < 2;
            const color = white ? C.white : comboColor(this.#tier, this.#age + i * 4);
            this.#font.draw(ctx, char, x, this.#top + lift(age), { scale: SCALE, color });
        });
    }

    /** Where each letter goes: a long name on a narrow screen is set tighter. */
    get #letters() {
        const { w, centerX } = this.#layout;
        const chars = [...this.#text];
        const widths = chars.map((char) => measure(char, SCALE));
        const ink = widths.reduce((sum, width) => sum + width, 0);
        const gaps = chars.length - 1;
        const gap = Math.min(SCALE, Math.floor((w - EDGE * 2 - ink) / gaps));
        let x = Math.round(centerX - (ink + gap * gaps) / 2);
        return chars.map((char, i) => {
            const letter = { char, x };
            x += widths[i] + gap;
            return letter;
        });
    }
}

/** Height of a letter: it falls, bounces once and then floats. */
function lift(age) {
    if (age < FALL_TICKS) return -FALL_FROM * (1 - (age / FALL_TICKS) ** 2);
    const rest = age - FALL_TICKS;
    if (rest < BOUNCE_TICKS) return -Math.sin((rest / BOUNCE_TICKS) * Math.PI) * 7;
    return Math.sin((rest - BOUNCE_TICKS) / 5) * 1.5;
}
