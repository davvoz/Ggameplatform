import { mix } from './colors.js';

const LINE_GAP = 32;
const MAX_LINES = 40;
const DEPTH_STEP = 0.32;
const DEPTH_LINES = 16;
/** closer than this to the horizon the lines would melt into a stain */
const FIRST_ROW = 4;
const SHADES = 10;
/** lines that cover more than this part of a row fade out, for the same reason */
const MAX_COVER = 0.55;
const HAZE = [0.34, 0.2, 0.12, 0.06];
const HAZE_STEP = 3;

/** A grid of light running towards the player, under a thin bright horizon. */
export class NeonFloor {
    #w;
    #horizon;
    #height;
    #centerX;
    #shades;
    #phase = 0;

    /**
     * @param {{w: number, h: number, horizon: number, centerX: number}} place
     * @param {{sky: string, line: string}} theme
     */
    constructor({ w, h, horizon, centerX }, { sky, line }) {
        this.#w = w;
        this.#horizon = horizon;
        this.#height = h - horizon;
        this.#centerX = centerX;
        this.#shades = Array.from({ length: SHADES }, (_, i) => mix(sky, line, (i + 1) / SHADES));
    }

    /** What never moves: the horizon and the lines that run away to it. */
    paint(raster, { sky, line, glow }) {
        HAZE.forEach((strength, i) => {
            raster.rect(0, this.#horizon - (i + 1) * HAZE_STEP, this.#w, HAZE_STEP, mix(sky, line, strength));
        });
        for (let row = FIRST_ROW; row < this.#height; row++) {
            for (let i = -MAX_LINES; i <= MAX_LINES; i++) this.#paintLine(raster, i, row);
        }
        raster.rect(0, this.#horizon, this.#w, 1, mix(line, glow, 0.5));
    }

    /** @param {number} speed rows of the grid in a tick */
    tick(speed) {
        this.#phase = (this.#phase + speed) % 1;
    }

    draw(ctx) {
        for (let i = 0; i < DEPTH_LINES; i++) {
            const row = Math.round(this.#height / (1 + (i - this.#phase) * DEPTH_STEP));
            if (row < FIRST_ROW || row >= this.#height) continue;
            ctx.fillStyle = this.#shade(row);
            ctx.fillRect(0, this.#horizon + row, this.#w, 1);
        }
    }

    #paintLine(raster, i, row) {
        const clearness = 1 - Math.abs(i) / row / MAX_COVER;
        if (clearness <= 0) return;
        const ends = [row, row + 1].map((at) => Math.round((i * LINE_GAP * at) / this.#height));
        const from = Math.min(...ends);
        raster.rect(this.#centerX + from, this.#horizon + row, Math.max(1, Math.abs(ends[1] - ends[0])), 1, this.#shade(row, Math.min(1, clearness * 2)));
    }

    /** Far lines are darker. @param {number} [strength] 0 to 1 */
    #shade(row, strength = 1) {
        return this.#shades[Math.min(SHADES - 1, Math.floor((row / this.#height) * strength * SHADES))];
    }
}
