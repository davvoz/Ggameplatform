import { C, comboColor } from '../config/Palette.js';

/** a single explosion is not a combo yet */
export const COMBO_SHOWN = 2;
export const COMBO_SCALE = 4;
const PUNCH_SCALE = 6;
const PUNCH_TICKS = 4;
const REST_OPACITY = 0.62;
const DIGITS_H = 28;
const BAR_W = 66;
const HURRY = 0.35;
const LIGHT_GAP = 12;
const LIGHT_LENGTH = 6;
const MAX_EMBERS = 60;
/** the sparks stay close to the walls: the middle is for the explosions */
const EMBER_BAND = 13;
/** the glow of the field changes colour this much slower than the counter: no strobe */
const GLOW_CALM = 5;

/**
 * The combo, behind the aliens: a giant counter with the time left, the lights
 * running along the field and the sparks rising by its walls. Higher tiers burn more.
 */
export class ComboView {
    #font;
    #layout;
    #embers = [];
    #punch = 0;
    #age = 0;

    /** @param {import('./Font.js').Font} font @param {import('./Layout.js').Layout} layout */
    constructor(font, layout) {
        this.#font = font;
        this.#layout = layout;
    }

    /** Centre of the counter. */
    get center() {
        const { centerX, lineY } = this.#layout;
        return { x: centerX, y: lineY - 44 };
    }

    clear() {
        this.#embers = [];
        this.#punch = 0;
    }

    /** One more hit: the counter jumps. */
    punch(ticks = PUNCH_TICKS) {
        this.#punch = Math.max(this.#punch, ticks);
    }

    /** The blocks of the counter, for when it falls to pieces. */
    blocks(count) {
        const { x, y } = this.center;
        return this.#font.blocks(String(count), x, y - DIGITS_H / 2, COMBO_SCALE);
    }

    /** @param {import('../sim/Combo.js').Combo} combo */
    tick({ tier }) {
        this.#age++;
        if (this.#punch > 0) this.#punch--;
        for (let i = 0; i < tier && this.#embers.length < MAX_EMBERS; i++) {
            if (Math.random() < 0.5) this.#embers.push(this.#newEmber(tier));
        }
        for (const ember of this.#embers) {
            ember.x += Math.sin((this.#age + ember.phase) / 7) * 0.4;
            ember.y -= ember.speed;
            ember.life--;
        }
        this.#embers = this.#embers.filter((ember) => ember.life > 0);
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {import('../sim/Combo.js').Combo} combo
     */
    draw(ctx, combo) {
        const color = comboColor(combo.tier, this.#age);
        if (combo.tier > 0) this.#drawLights(ctx, combo.tier, color);
        for (const { x, y, life, color: tint } of this.#embers) {
            const size = life > 24 ? 2 : 1;
            ctx.fillStyle = tint;
            ctx.fillRect(Math.round(x), Math.round(y), size, size);
        }
        if (combo.count >= COMBO_SHOWN) this.#drawCounter(ctx, combo, color);
    }

    #newEmber(tier) {
        const { left, right, lineY } = this.#layout;
        const inside = Math.random() ** 2 * EMBER_BAND;
        return {
            x: Math.random() < 0.5 ? left + inside : right - inside, y: lineY, phase: Math.random() * 40,
            speed: 0.5 + Math.random() * (0.5 + tier * 0.25), life: 30 + Math.random() * 50,
            color: comboColor(tier, this.#age + Math.random() * 28),
        };
    }

    /** Lights climbing the sides of the field, faster and longer at every tier. */
    #drawLights(ctx, tier, color) {
        const { left, right, boardTop, lineY } = this.#layout;
        const glow = 0.03 + 0.015 * (1 + Math.sin(this.#age / 8));
        ctx.save();
        ctx.globalAlpha = glow;
        ctx.fillStyle = comboColor(tier, this.#age / GLOW_CALM);
        ctx.fillRect(left, boardTop, right - left, lineY - boardTop);
        ctx.restore();
        ctx.fillStyle = color;
        const offset = Math.floor((this.#age * (0.5 + tier * 0.4)) % LIGHT_GAP);
        const length = LIGHT_LENGTH + tier;
        for (let y = lineY - offset; y > boardTop; y -= LIGHT_GAP) {
            const top = Math.max(boardTop, y - length);
            for (const x of [left - 2, right]) ctx.fillRect(x, top, 2, y - top);
        }
    }

    #drawCounter(ctx, { count, multiplier, charge }, color) {
        const { x, y } = this.center;
        const jump = this.#punch > 0;
        const scale = jump ? PUNCH_SCALE : COMBO_SCALE;
        const hurry = charge < HURRY && this.#age % 8 < 4;
        ctx.save();
        ctx.globalAlpha = jump ? 1 : REST_OPACITY;
        this.#font.draw(ctx, String(count), x, y - (DIGITS_H * scale) / COMBO_SCALE / 2, { scale, align: 'center', color: jump && this.#punch % 2 ? C.white : color });
        ctx.globalAlpha = 1;
        this.#font.draw(ctx, 'COMBO', x, y + 20, { align: 'center' });
        const barY = y + 30;
        const from = Math.round(x - BAR_W / 2);
        ctx.fillStyle = C.ink;
        ctx.fillRect(from - 1, barY - 1, BAR_W + 2, 5);
        ctx.fillStyle = hurry ? C.red : color;
        ctx.fillRect(from, barY, Math.round(BAR_W * charge), 3);
        if (multiplier > 1) this.#font.draw(ctx, `POINTS X${multiplier}`, x, barY + 6, { align: 'center', color });
        ctx.restore();
    }
}
