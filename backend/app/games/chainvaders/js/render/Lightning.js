import { C } from '../config/Palette.js';
import { line } from './shapes.js';

const LIFE = 16;
const STEP = 4;
const JITTER = 5;
const REDRAW_TICKS = 2;

/** Electric arcs between the aliens that are about to explode. */
export class Lightning {
    #arcs = [];

    clear() {
        this.#arcs = [];
    }

    /** Join every place to the nearest one already joined. */
    link(places, color) {
        places.forEach((place, i) => {
            if (i === 0) return;
            const distance = ({ x, y }) => Math.hypot(x - place.x, y - place.y);
            const nearest = places.slice(0, i).reduce((best, other) => (distance(other) < distance(best) ? other : best));
            this.arc(nearest, place, color);
        });
    }

    arc(from, to, color) {
        this.#arcs.push({ from, to, color, age: 0, path: crooked(from, to) });
    }

    tick() {
        for (const arc of this.#arcs) {
            arc.age++;
            if (arc.age % REDRAW_TICKS === 0) arc.path = crooked(arc.from, arc.to);
        }
        this.#arcs = this.#arcs.filter((arc) => arc.age < LIFE);
    }

    /** @param {CanvasRenderingContext2D} ctx */
    draw(ctx) {
        for (const { path, color, age } of this.#arcs) {
            const thick = age < LIFE / 2 ? 3 : 2;
            stroke(ctx, path, { color: C.ink, thick: thick + 2 });
            stroke(ctx, path, { color, thick });
            stroke(ctx, path, { color: C.white });
        }
    }
}

/** A broken line: the points stray from the straight one, the ends do not. */
function crooked(from, to) {
    const count = Math.max(2, Math.round(Math.hypot(to.x - from.x, to.y - from.y) / STEP));
    return Array.from({ length: count + 1 }, (_, i) => {
        const stray = i === 0 || i === count ? 0 : JITTER;
        return {
            x: from.x + ((to.x - from.x) * i) / count + (Math.random() - 0.5) * stray,
            y: from.y + ((to.y - from.y) * i) / count + (Math.random() - 0.5) * stray,
        };
    });
}

function stroke(ctx, path, brush) {
    for (let i = 1; i < path.length; i++) line(ctx, path[i - 1], path[i], brush);
}
