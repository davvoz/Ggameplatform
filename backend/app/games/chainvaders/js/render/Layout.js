import { COLS, MAX_ROWS, OVERFLOW_ROWS } from '../config/Tuning.js';

export const CELL_W = 18;
export const CELL_H = 16;
export const HUD_H = 27;
const MARGIN = 3;
const SHIP_SPACE = 26;
const EXAMPLE_TOP = 84;
const EXAMPLE_SHIP = 166;
const FIELD_W = COLS * CELL_W;
const MIN_W = FIELD_W + MARGIN * 2;
const MIN_H = HUD_H + (MAX_ROWS + OVERFLOW_ROWS) * CELL_H + SHIP_SPACE;
/** on a tall phone the ship stays at a comfortable distance from the line */
const MAX_PLAY_H = MIN_H + 44;

/**
 * Where things are, in game pixels. The picture always fills the window: one
 * game pixel is a whole number of screen pixels, and what is left shows more sky.
 */
export class Layout {
    /** screen pixels of a game pixel */
    scale = 1;
    w = MIN_W;
    h = MIN_H;
    left = MARGIN;
    top = 0;
    bottom = MIN_H;
    /** the title shows a small example under the logo instead of the whole field */
    example = false;
    /** rows above the formation, taken by the mothership */
    roof = 0;

    /** @param {number} width @param {number} height device pixels */
    fit(width, height) {
        this.scale = Math.max(1, Math.floor(Math.min(width / MIN_W, height / MIN_H)));
        this.w = Math.max(MIN_W, Math.ceil(width / this.scale));
        this.h = Math.max(MIN_H, Math.ceil(height / this.scale));
        this.left = Math.floor((this.w - FIELD_W) / 2);
        const playH = Math.min(this.h, MAX_PLAY_H);
        this.top = Math.floor((this.h - playH) / 2);
        this.bottom = this.top + playH;
    }

    get fieldW() {
        return FIELD_W;
    }

    get right() {
        return this.left + FIELD_W;
    }

    get centerX() {
        return this.left + FIELD_W / 2;
    }

    get boardTop() {
        return this.top + (this.example ? EXAMPLE_TOP : HUD_H);
    }

    /** Where the formation hangs from. */
    get deckY() {
        return this.boardTop + this.roof * CELL_H;
    }

    /** The line the invaders must not cross. */
    get lineY() {
        return this.boardTop + MAX_ROWS * CELL_H;
    }

    get shipY() {
        return this.example ? this.top + EXAMPLE_SHIP : this.bottom - 15;
    }

    /** Centre of a column. */
    colX(col) {
        return this.left + col * CELL_W + CELL_W / 2;
    }

    /** Centre of a row. */
    rowY(row) {
        return this.deckY + row * CELL_H + CELL_H / 2;
    }

    /** The column under a horizontal position. */
    colAt(x) {
        return Math.min(COLS - 1, Math.max(0, Math.floor((x - this.left) / CELL_W)));
    }
}
