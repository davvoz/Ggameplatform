import { C } from '../config/Palette.js';
import { PixelCanvas } from './PixelCanvas.js';
import { bakeShutter } from './bossSprite.js';

const GLIDE = 0.16;
/** how far a rivet moves when one next to it has just gone */
const RATTLE_LIFE = 18;
const RIVET = { w: 7, h: 5, step: 6 };
const HALF = 12;
const RIVET_ROWS = [
    '.ggggg.',
    'gwwgggo',
    'ggggggo',
    'ggggooo',
    '.ooooo.',
];
const HOLE = '#0f1420';

/**
 * The iron over the core of the mothership: two halves held together by
 * golden rivets, one for each armour still to break.
 */
export class ShutterView {
    #plates;
    #rivet;
    /** 0 closed, 1 open */
    #open = 0;
    #rattle = 0;

    /** @param {string} [hull] the colour of the ship */
    constructor(hull) {
        this.#plates = bakeShutter(hull).toCanvas();
        this.#rivet = PixelCanvas.fromRows(RIVET_ROWS, { g: C.gold, w: C.white, o: C.orange }).outline(C.ink).toCanvas();
    }

    clear() {
        this.#open = 0;
        this.#rattle = 0;
    }

    /** Something has hit the iron. */
    rattle() {
        this.#rattle = RATTLE_LIFE;
    }

    /** @param {boolean} isShut */
    tick(isShut) {
        this.#open += ((isShut ? 0 : 1) - this.#open) * GLIDE;
        this.#rattle = Math.max(0, this.#rattle - 1);
    }

    /** Where a rivet is, from the centre of the dome. */
    static rivetY(index, total) {
        return (index - (total - 1) / 2) * RIVET.step;
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {{x: number, y: number}} core the centre of the dome
     * @param {{left: number, total: number}} rivets
     */
    draw(ctx, { x, y }, rivets) {
        const { width, height } = this.#plates;
        const shown = Math.round(HALF * (1 - this.#open));
        const shift = this.#rattle % 4 > 1 ? 1 : 0;
        const [left, top] = [Math.round(x - width / 2) + shift, Math.round(y - height / 2)];
        if (shown > 0) {
            ctx.drawImage(this.#plates, 0, 0, shown, height, left, top, shown, height);
            ctx.drawImage(this.#plates, width - shown, 0, shown, height, left + width - shown, top, shown, height);
        }
        if (rivets.left > 0 && shown > HALF - 2) this.#drawRivets(ctx, left + width / 2, y, rivets);
    }

    #drawRivets(ctx, x, y, { left, total }) {
        for (let i = 0; i < total; i++) {
            const at = Math.round(y + ShutterView.rivetY(i, total));
            if (i < left) ctx.drawImage(this.#rivet, Math.round(x - this.#rivet.width / 2), Math.round(at - this.#rivet.height / 2));
            else {
                ctx.fillStyle = HOLE;
                ctx.fillRect(Math.round(x) - 3, at - 1, 2, 2);
                ctx.fillRect(Math.round(x) + 1, at - 1, 2, 2);
            }
        }
    }
}
