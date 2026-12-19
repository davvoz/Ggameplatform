import { C, SPECIES_TONES } from '../config/Palette.js';
import { CELL_H, CELL_W } from './Layout.js';

const PULL_LIFE = 15;
const PULL_WAVES = 5;
const SHOT_LIFE = 16;
const SHOT_RISE = 5;
const LAND_LIFE = 8;
const REFUSE_LIFE = 26;

/**
 * What the player does, each with its own sign: magnetic waves come down for a
 * grab, a solid comet goes up for a shot, a red cross says no.
 */
export class Gestures {
    #layout;
    #sprites;
    #signs = [];
    #draws = {
        pull: (ctx, sign) => this.#drawPull(ctx, sign),
        shot: (ctx, sign) => this.#drawShot(ctx, sign),
        land: (ctx, sign) => this.#drawLanding(ctx, sign),
    };

    /** @param {import('./Sprites.js').Sprites} sprites @param {import('./Layout.js').Layout} layout */
    constructor(sprites, layout) {
        this.#sprites = sprites;
        this.#layout = layout;
    }

    clear() {
        this.#signs = [];
    }

    pull(col, row, species) {
        this.#add('pull', PULL_LIFE, { col, row, species });
    }

    shoot(col, row, species) {
        this.#add('shot', SHOT_LIFE, { col, row, species });
    }

    land(col, row) {
        this.#add('land', LAND_LIFE, { col, row });
    }

    refuse(col, row) {
        this.#signs = this.#signs.filter(({ kind }) => kind !== 'refuse');
        this.#add('refuse', REFUSE_LIFE, { col, row });
    }

    tick() {
        this.#signs = this.#signs.filter((sign) => ++sign.age < sign.life);
    }

    /** Under the aliens. */
    draw(ctx) {
        for (const sign of this.#signs) this.#draws[sign.kind]?.(ctx, sign);
    }

    /** Over everything. */
    drawRefusal(ctx) {
        const sign = this.#signs.find(({ kind }) => kind === 'refuse');
        if (!sign || sign.age % 8 >= 6) return;
        const [cross] = this.#sprites.bit('cross');
        const shake = sign.age < 10 ? (sign.age % 4) - 1.5 : 0;
        const x = this.#layout.colX(sign.col) + shake - cross.width / 2;
        ctx.drawImage(cross, Math.round(x), Math.round(this.#layout.rowY(sign.row) - cross.height / 2));
    }

    #add(kind, life, place) {
        this.#signs.push({ kind, life, age: 0, ...place });
    }

    /** Curved waves, wide at the prey and narrow at the magnet, running down. */
    #drawPull(ctx, { col, row, species, age }) {
        const { main, light } = SPECIES_TONES[species];
        const x = this.#layout.colX(col);
        const top = this.#layout.rowY(row);
        const height = this.#layout.shipY - 10 - top;
        const t = age / PULL_LIFE;
        for (let i = 0; i < PULL_WAVES; i++) {
            const part = i / PULL_WAVES + t * 1.4;
            if (part > 1 || part < t * 0.9) continue;
            const half = Math.round(9 - part * 3);
            const y = Math.round(top + part * height);
            ctx.fillStyle = C.ink;
            ctx.fillRect(x - half - 1, y - 4, half * 2 + 2, 8);
            ctx.fillStyle = age < 2 ? C.white : main;
            ctx.fillRect(x - half + 2, y, half * 2 - 4, 3);
            ctx.fillRect(x - half, y - 3, 3, 5);
            ctx.fillRect(x + half - 3, y - 3, 3, 5);
            ctx.fillStyle = light;
            ctx.fillRect(x - half + 3, y, half * 2 - 6, 1);
        }
    }

    /** A comet: wide and bright at the head, thin at the tail, which catches up. */
    #drawShot(ctx, { col, row, species, age }) {
        const { main, light, dark } = SPECIES_TONES[species];
        const x = this.#layout.colX(col);
        const from = this.#layout.shipY - 12;
        const to = this.#layout.rowY(row);
        const head = Math.round(from + (to - from) * Math.min(1, age / SHOT_RISE));
        const tail = Math.round(from + (to - from) * Math.max(0, (age - SHOT_RISE) / (SHOT_LIFE - SHOT_RISE)));
        const length = Math.max(1, tail - head);
        for (let y = head; y < tail; y++) {
            const width = 1 - (y - head) / length;
            for (const [size, color] of [[7, dark], [5, main], [2, light]]) {
                const half = Math.round(size * width);
                ctx.fillStyle = color;
                ctx.fillRect(x - half, y, half * 2, 1);
            }
        }
    }

    /** Two pairs of strokes that jump away from the point of impact. */
    #drawLanding(ctx, { col, row, age }) {
        const x = this.#layout.colX(col);
        const y = this.#layout.rowY(row) + CELL_H / 2;
        const far = CELL_W / 2 + age;
        const length = Math.max(1, 6 - age);
        ctx.fillStyle = C.white;
        for (const dy of [-5, 0]) {
            ctx.fillRect(x + far, y + dy, length, 2);
            ctx.fillRect(x - far - length, y + dy, length, 2);
        }
    }
}
