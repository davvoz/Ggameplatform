import { Kind } from '../sim/Alien.js';
import { BOMB_BLAST, SPECIES_BLASTS } from './blastStyles.js';
import { disc } from './shapes.js';

const GLOW_LIFE = 26;
const GLOW_RINGS = [1, 0.68, 0.4];
const GLOW_OPACITY = 0.13;
const GLOW_REACH = 34;
const BLINK_AT = 8;

/**
 * Explosions with a face: each species, the bomb and the armour have their own
 * figure and their own small drawings flying around.
 */
export class Blasts {
    #sprites;
    #blasts = [];
    #bits = [];
    #glows = [];

    /** @param {import('./Sprites.js').Sprites} sprites */
    constructor(sprites) {
        this.#sprites = sprites;
    }

    clear() {
        this.#blasts = [];
        this.#bits = [];
        this.#glows = [];
    }

    /** @param {import('../sim/Alien.js').Alien} alien @param {{x: number, y: number}} at */
    explode({ species, kind }, at, power = 1) {
        const style = kind === Kind.BOMB ? BOMB_BLAST : SPECIES_BLASTS[species];
        this.#blasts.push({ style, at: { ...at }, power, age: 0 });
        for (const bit of style.bits()) this.throwBit({ ...bit, species, x: at.x + bit.x, y: at.y + bit.y });
        this.#glows.push({ at: { ...at }, color: style.light, reach: GLOW_REACH * power * (kind === Kind.BOMB ? 2 : 1), age: 0 });
    }

    /** The helmet opens in two halves. */
    crack({ x, y }) {
        this.#sprites.helmetHalves.forEach((image, i) => {
            const side = i * 2 - 1;
            this.#bits.push(newBit([image], { x: x + side * 4, y, vx: side * 1.5, vy: -2.4, gravity: 0.2, life: 40 }));
        });
    }

    /** One of the drawings of bitData.js, with its own motion. */
    throwBit({ name, species = 0, ...motion }) {
        this.#bits.push(newBit(this.#sprites.bit(name, species), motion));
    }

    tick() {
        for (const bit of this.#bits) moveBit(bit);
        this.#bits = this.#bits.filter((bit) => bit.age < bit.life);
        this.#blasts = this.#blasts.filter((blast) => ++blast.age < blast.style.life);
        this.#glows = this.#glows.filter((glow) => ++glow.age < GLOW_LIFE);
    }

    /** The light of the explosions on the field, under the aliens. */
    drawGlow(ctx) {
        ctx.save();
        for (const { at, color, reach, age } of this.#glows) {
            const fade = 1 - age / GLOW_LIFE;
            ctx.globalAlpha = GLOW_OPACITY * fade;
            for (const part of GLOW_RINGS) disc(ctx, at.x, at.y, reach * part, color);
        }
        ctx.restore();
    }

    draw(ctx) {
        for (const { style, at, power, age } of this.#blasts) style.draw(ctx, at, age / style.life, power);
        for (const bit of this.#bits) drawBit(ctx, bit);
    }
}

function newBit(frames, { delay = 0, gravity = 0, drag = 0.98, loop = 0, ...motion }) {
    return { frames, gravity, drag, loop, age: -delay, ...motion };
}

function moveBit(bit) {
    bit.age++;
    if (bit.age < 0) return;
    bit.x += bit.vx;
    bit.y += bit.vy;
    bit.vx *= bit.drag;
    bit.vy = bit.vy * bit.drag + bit.gravity;
}

/** Looping drawings turn, the others shrink frame by frame. */
function drawBit(ctx, { frames, x, y, age, life, loop }) {
    const left = life - age;
    if (age < 0 || (left < BLINK_AT && age % 2)) return;
    const frame = loop > 0 ? Math.floor(age / loop) % frames.length : Math.floor((age / life) * frames.length);
    const image = frames[Math.min(frames.length - 1, frame)];
    ctx.drawImage(image, Math.round(x - image.width / 2), Math.round(y - image.height / 2));
}
