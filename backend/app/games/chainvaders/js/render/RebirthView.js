import { C } from '../config/Palette.js';
import { disc, ring } from './shapes.js';

const TWO_PI = Math.PI * 2;
/** when the pieces start to come back */
const GATHER = 0.4;
const FAR = 130;
const BEAT = 34;
const RINGS = 3;
const HEART = '#ff4fa0';
/** how much each piece may be late */
const LATE = 0.35;

/**
 * Between two lives of the mothership: its heart still beats, and the pieces
 * come back from all around to build something else.
 */
export class RebirthView {
    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {Object} scene
     * @param {{x: number, y: number}} scene.place centre of the ship
     * @param {{x: number, y: number}} scene.core centre of its heart
     * @param {{x: number, y: number, color: string}[]} scene.chunks the pieces, from the centre
     * @param {number} scene.part 0 just broken, 1 whole again
     * @param {number} scene.age
     */
    draw(ctx, { place, core, chunks, part, age }) {
        const gathered = Math.max(0, (part - GATHER) / (1 - GATHER));
        if (gathered > 0) drawPieces(ctx, place, chunks, gathered);
        drawHeart(ctx, core, part, age);
    }
}

/** It beats faster and faster. */
function drawHeart(ctx, { x, y }, part, age) {
    const beat = Math.round(BEAT * (1 - part * 0.6));
    const push = age % beat < 6 ? 2 : 0;
    for (let i = 0; i < RINGS; i++) {
        const t = ((age + (i * beat) / RINGS) % beat) / beat;
        ring(ctx, { x, y, radius: 6 + t * 26, hole: 5 + t * 26 }, t < 0.5 ? HEART : '#7a1c4c');
    }
    disc(ctx, x, y, 6 + push, C.ink);
    disc(ctx, x, y, 5 + push, HEART);
    disc(ctx, x - 1, y - 1, 2 + push, C.white);
}

/** Each piece flies on its own spiral and ends in its place. */
function drawPieces(ctx, { x, y }, chunks, gathered) {
    chunks.forEach((chunk, i) => {
        const late = ((i * 7) % 13) / 13 * LATE;
        const t = Math.min(1, Math.max(0, (gathered - late) / (1 - LATE)));
        if (t === 0) return;
        const left = (1 - t) ** 2;
        const angle = (i * 2.4) % TWO_PI + left * 3;
        ctx.fillStyle = left > 0.5 ? C.gold : chunk.color;
        ctx.fillRect(Math.round(x + chunk.x * t + Math.cos(angle) * FAR * left), Math.round(y + chunk.y * t + Math.sin(angle) * FAR * left), 2, 2);
    });
}
