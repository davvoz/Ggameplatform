import { CHAIN_COLORS, C, RAINBOW } from '../config/Palette.js';

export const MAX_SHAKE = 9;
const MAX_DEBRIS = 1400;
const GRAVITY = 0.16;
const TEXT_LIFE = 48;
const WAVE_LIFE = 24;
const WAVE_DOTS = 44;
const WAVE_SPEED = 6;
const TWO_PI = Math.PI * 2;
/** a strip of paper seen from its sides while it turns: width and height */
const PAPER = [[4, 2], [3, 1], [1, 2], [1, 4], [2, 3]];
const PAPER_TURN = 4;
/** air under the paper */
const PAPER_FALL = 0.05;
const PAPER_DRAG = 0.93;

/** Everything that flies, flashes and shakes. Only for the eye: no rules here. */
export class Effects {
    #debris = [];
    #waves = [];
    #texts = [];
    shake = 0;
    flash = 0;

    clear() {
        this.#debris = [];
        this.#waves = [];
        this.#texts = [];
        this.shake = 0;
        this.flash = 0;
    }

    addShake(amount) {
        this.shake = Math.min(MAX_SHAKE, this.shake + amount);
    }

    /** Break a sprite into its own pixels. */
    shatter(sprite, x, y, power = 1) {
        for (const chunk of sprite.chunks) {
            const angle = Math.atan2(chunk.y, chunk.x) + (Math.random() - 0.5);
            const speed = (0.6 + Math.random() * 2.2) * power;
            this.#addDebris({
                x: x + chunk.x, y: y + chunk.y, color: chunk.color, size: Math.random() < 0.3 ? 3 : 2,
                vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1, life: 24 + Math.random() * 26,
            });
        }
    }

    /** Blocks that fall apart: a broken counter or word. */
    crumble(blocks, size, color, push = 0) {
        for (const { x, y } of blocks) {
            this.#addDebris({
                x, y, size, color: Math.random() < 0.3 ? C.white : color,
                vx: (Math.random() - 0.5) * (2 + push), vy: -Math.random() * (1.5 + push), life: 26 + Math.random() * 22,
            });
        }
    }

    /** Paper of every colour, shot to one side (1 right, -1 left). */
    confetti(x, y, side, count) {
        for (let i = 0; i < count; i++) {
            this.#addDebris({
                x, y, paper: true, color: RAINBOW[i % RAINBOW.length],
                vx: side * (0.5 + Math.random() * 7), vy: -3 - Math.random() * 10, life: 50 + Math.random() * 40,
            });
        }
    }

    /** A great circle of dots that opens over the whole field. */
    wave(x, y, color) {
        this.#waves.push({ x, y, color, age: 0 });
    }

    /** A few sparks. */
    spark(x, y, color, count, speed = 1.6) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * TWO_PI;
            this.#addDebris({ x, y, color, size: 1, vx: Math.cos(angle) * speed * Math.random(), vy: Math.sin(angle) * speed, life: 10 + Math.random() * 12 });
        }
    }

    /** A text that jumps out and floats up. */
    say(text, x, y, { color = C.white, scale = 1, life = TEXT_LIFE } = {}) {
        this.#texts.push({ text, x, y, color, scale, life, age: 0 });
    }

    tick() {
        for (const bit of this.#debris) {
            bit.x += bit.vx;
            bit.y += bit.vy;
            bit.vy = bit.paper ? bit.vy * PAPER_DRAG + PAPER_FALL : bit.vy + GRAVITY;
            bit.vx *= bit.paper ? PAPER_DRAG : 0.97;
            bit.life--;
        }
        this.#debris = this.#debris.filter((bit) => bit.life > 0);
        this.#waves = this.#waves.filter((wave) => ++wave.age < WAVE_LIFE);
        this.#texts = this.#texts.filter((text) => ++text.age < text.life);
        this.shake = this.shake > 0.3 ? this.shake * 0.86 : 0;
        this.flash = Math.max(0, this.flash - 0.08);
    }

    /** @param {CanvasRenderingContext2D} ctx */
    draw(ctx) {
        for (const wave of this.#waves) drawWave(ctx, wave);
        for (const bit of this.#debris) {
            ctx.fillStyle = bit.color;
            const [w, h] = sizeOf(bit);
            ctx.fillRect(Math.round(bit.x), Math.round(bit.y), w, h);
        }
    }

    drawTexts(ctx, font) {
        for (const { text, x, y, color, scale, age, life } of this.#texts) {
            const blink = age > life - 12 && age % 4 < 2;
            if (blink) continue;
            const pop = age < 4 ? scale + 1 : scale;
            const tint = age < 6 && age % 2 === 0 ? C.white : color;
            font.draw(ctx, text, x, y - age * 0.3 - (pop - scale) * 3, { color: tint, scale: pop, align: 'center' });
        }
    }

    #addDebris(bit) {
        if (this.#debris.length < MAX_DEBRIS) this.#debris.push(bit);
    }
}

export const chainColor = (chain) => CHAIN_COLORS[Math.min(chain, CHAIN_COLORS.length) - 1];

function drawWave(ctx, { x, y, color, age }) {
    const radius = age * WAVE_SPEED;
    const size = age < WAVE_LIFE / 2 ? 3 : 2;
    ctx.fillStyle = age < 4 ? C.white : color;
    for (let i = 0; i < WAVE_DOTS; i++) {
        const angle = (i / WAVE_DOTS) * TWO_PI;
        ctx.fillRect(Math.round(x + Math.cos(angle) * radius), Math.round(y + Math.sin(angle) * radius), size, size);
    }
}

function sizeOf({ paper, life, size }) {
    if (paper) return PAPER[Math.floor(life / PAPER_TURN) % PAPER.length];
    return life < 8 ? [1, 1] : [size, size];
}
