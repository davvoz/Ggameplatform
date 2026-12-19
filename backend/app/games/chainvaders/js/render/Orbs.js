import { C } from '../config/Palette.js';
import { disc } from './shapes.js';

const SPEED = 0.034;
const TRAIL = 9;
const HEAD = 4;
const SWING = 70;

/** The energy of an explosion: one comet that flies in a curve into the combo counter. */
export class Orbs {
    #orbs = [];

    clear() {
        this.#orbs = [];
    }

    launch(from, to, color) {
        const bend = { x: (from.x + to.x) / 2 + (Math.random() - 0.5) * SWING * 2, y: Math.min(from.y, to.y) - Math.random() * SWING * 0.4 };
        this.#orbs.push({ from, bend, to, color, t: -Math.random() * 0.15 });
    }

    /** @returns {{x: number, y: number, color: string}[]} the orbs that have just arrived */
    tick() {
        for (const orb of this.#orbs) orb.t += SPEED;
        const arrived = this.#orbs.filter((orb) => orb.t >= 1);
        this.#orbs = this.#orbs.filter((orb) => orb.t < 1);
        return arrived.map(({ to, color }) => ({ ...to, color }));
    }

    /** @param {CanvasRenderingContext2D} ctx */
    draw(ctx) {
        for (const orb of this.#orbs) {
            for (let i = TRAIL; i >= 0; i--) {
                const { x, y } = along(orb, orb.t - i * SPEED * 0.6);
                disc(ctx, x, y, HEAD * (1 - i / (TRAIL + 1)), orb.color);
                if (i === 0) disc(ctx, x, y, HEAD - 2, C.white);
            }
        }
    }
}

/** A point of the curve, slow at the start and fast at the end. */
function along({ from, bend, to }, time) {
    const t = Math.max(0, time) ** 1.7;
    const u = 1 - t;
    const on = (axis) => u * u * from[axis] + 2 * u * t * bend[axis] + t * t * to[axis];
    return { x: on('x'), y: on('y') };
}
