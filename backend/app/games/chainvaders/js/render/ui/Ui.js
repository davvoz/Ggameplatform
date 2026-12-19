import { C, RAINBOW } from '../../config/Palette.js';
import { mix } from '../colors.js';
import { Icons } from './Icons.js';
import { GOLD_LOOK, WeeklyCard } from './WeeklyCard.js';

const LINE_H = 10;
const ICON_GAP = 4;
const RISE = 14;
const HEADER_MIN_SIDE = 34;
const SIDE = 6;

const KINDS = {
    primary: { fill: C.red, edge: '#a3123c', text: C.white },
    gold: GOLD_LOOK,
    normal: { fill: '#3b3478', edge: '#231d47', text: C.white },
    disabled: { fill: '#231f42', edge: '#19162f', text: '#6a6596' },
};

/**
 * @typedef {Object} Button
 * @property {string} id
 * @property {number} x
 * @property {number} y
 * @property {number} w
 * @property {number} h
 * @property {string} [label]
 * @property {HTMLCanvasElement} [icon] in front of the label
 * @property {'primary' | 'normal' | 'gold'} [kind]
 * @property {(ctx: CanvasRenderingContext2D, box: {x: number, y: number, w: number, h: number}) => void} [face] draws what is on it, instead of icon and label
 * @property {boolean} [disabled]
 * @property {boolean} [custom] the screen draws it
 * @property {boolean} [hover] false: the mouse must press it to choose it
 */

/** The pieces every menu is made of, so that the whole game keeps one look. */
export class Ui {
    icons = new Icons();
    weekly = new WeeklyCard(this);
    #font;
    #layout;

    /** @param {{font: import('../Font.js').Font, layout: import('../Layout.js').Layout}} parts */
    constructor({ font, layout }) {
        this.#font = font;
        this.#layout = layout;
    }

    /** @param {Object} [style] the same as Font.draw, centred unless it says otherwise */
    text(ctx, text, x, y, style) {
        this.#font.draw(ctx, text, x, y, { align: 'center', ...style });
    }

    measure(text, scale) {
        return this.#font.measure(text, scale);
    }

    veil(ctx, opacity) {
        ctx.fillStyle = `rgba(11, 10, 26, ${opacity.toFixed(2)})`;
        ctx.fillRect(0, 0, this.#layout.w, this.#layout.h);
    }

    /** A box with cut corners, thicker at the bottom. */
    panel(ctx, { x, y, w, h }, { fill, edge }) {
        const [left, top] = [Math.round(x), Math.round(y)];
        ctx.fillStyle = C.ink;
        ctx.fillRect(left, top - 1, w, h + 2);
        ctx.fillRect(left - 1, top, w + 2, h);
        ctx.fillStyle = edge;
        ctx.fillRect(left, top, w, h);
        ctx.fillStyle = fill;
        ctx.fillRect(left, top, w, h - 3);
    }

    /**
     * @param {Button} button
     * @param {{focused: boolean, pressed: boolean, appear: number, age: number}} state appear: 0 to 1, rising into place
     */
    button(ctx, button, { focused, pressed, appear, age }) {
        if (appear <= 0) return;
        const { w, h, kind = 'normal', disabled } = button;
        const look = KINDS[disabled ? 'disabled' : kind];
        const x = Math.round(button.x);
        const y = Math.round(button.y + (1 - appear) * RISE) + (pressed ? 2 : 0);
        const fill = focused ? mix(look.fill, C.white, 0.18) : look.fill;
        this.panel(ctx, { x, y, w, h: pressed ? h - 2 : h }, { fill, edge: pressed ? fill : look.edge });
        if (focused) this.#brackets(ctx, { x, y, w, h }, age);
        if (button.face) button.face(ctx, { x, y, w, h });
        else this.label(ctx, button, { x, y: y + Math.floor((h - LINE_H) / 2), color: look.text });
    }

    /** Icon and words in the middle of a width. */
    label(ctx, { label = '', icon, w }, { x, y, color }) {
        const iconW = icon ? icon.width + ICON_GAP : 0;
        const left = Math.round(x + (w - this.measure(label) - iconW) / 2);
        if (icon) ctx.drawImage(icon, left, Math.round(y + LINE_H / 2 - icon.height / 2) - 1);
        this.text(ctx, label, left + iconW, y, { color, align: 'left' });
    }

    /** Four corners that breathe around what has the focus. */
    #brackets(ctx, box, age) {
        this.corners(ctx, box, { gap: age % 40 < 20 ? 2 : 3, color: C.gold });
    }

    corners(ctx, { x, y, w, h }, { gap, color, size = 4 }) {
        const [left, top, right, bottom] = [x - gap, y - gap, x + w + gap, y + h + gap].map(Math.round);
        ctx.fillStyle = color;
        for (const [cornerX, cornerY, toX, toY] of [[left, top, 1, 1], [right, top, -1, 1], [left, bottom, 1, -1], [right, bottom, -1, -1]]) {
            ctx.fillRect(toX > 0 ? cornerX : cornerX - size, cornerY - (toY > 0 ? 0 : 1), size, 1);
            ctx.fillRect(toX > 0 ? cornerX : cornerX - 1, toY > 0 ? cornerY : cornerY - size, 1, size);
        }
    }

    /** The name of a screen at the top, as big as it fits between the page's buttons. */
    header(ctx, text, color = C.white) {
        const { w } = this.#layout;
        if (this.measure(text, 2) <= w - HEADER_MIN_SIDE * 2) this.text(ctx, text, w / 2, 6, { scale: 2, color });
        else this.text(ctx, text, SIDE, 8, { align: 'left', color });
    }

    /** Stars won out of the ones there are, with the star first. @param {number} x left side */
    starCount(ctx, text, x, y) {
        ctx.drawImage(this.icons.star, Math.round(x), Math.round(y) - 2);
        this.text(ctx, text, x + this.icons.star.width + 2, y, { align: 'left', color: C.gold });
    }

    starCountWidth(text) {
        return this.icons.star.width + 2 + this.measure(text);
    }

    /** The logo's letters, each on its own wave. */
    rainbow(ctx, text, y, age) {
        const scale = 3;
        let x = this.#layout.centerX - this.measure(text, scale) / 2;
        [...text].forEach((char, i) => {
            const lift = Math.round(Math.sin(age / 12 + i * 0.7) * 2);
            this.text(ctx, char, x, y + lift, { scale, align: 'left', color: RAINBOW[i % RAINBOW.length] });
            x += this.measure(char, scale) + scale;
        });
    }

    /** XP or a level won, on a strip at the top. @param {{lines: string[], age: number}} state */
    reward(ctx, { lines, age }) {
        const { centerX, top } = this.#layout;
        const height = lines.length * LINE_H + 4;
        const y = top + 3 + Math.min(0, age * 3 - 24);
        const width = Math.max(...lines.map((line) => this.measure(line))) + 12;
        ctx.fillStyle = C.ink;
        ctx.fillRect(Math.round(centerX - width / 2) - 1, y - 1, width + 2, height + 2);
        ctx.fillStyle = '#1560c8';
        ctx.fillRect(Math.round(centerX - width / 2), y, width, height);
        lines.forEach((line, i) => this.text(ctx, line, centerX, y + 3 + i * LINE_H, { color: i === 0 ? C.white : C.gold }));
    }
}
