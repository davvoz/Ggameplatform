import { C } from '../config/Palette.js';
import { isRocket } from '../sim/Grid.js';
import { CELL_H, CELL_W } from './Layout.js';
import { PixelCanvas } from './PixelCanvas.js';
import { turned } from './Sprites.js';

const SPEED = 11;
const BEAM_LIFE = 16;
const SMOKE_LIFE = 18;
/** a cloud behind a rocket every so many pixels */
const SMOKE_STEP = 5;
/** the colours of the trail, from its edge to its middle, and how much of the line each takes */
const BEAM = [[C.orange, 0.9], [C.gold, 0.6], [C.white, 0.3]];
const NOSE_UP = ['..r..', '.rrr.', '.sos.', '.sos.', '.sos.', 'rsdsr', 'r.n.r', '..y..'];

const bake = (rows) => PixelCanvas.fromRows(rows, { r: C.red, s: C.steel, o: C.white, d: C.steelDark, n: C.orange, y: C.gold }).outline(C.ink).toCanvas();

/**
 * Rockets: the line about to be swept lights up, then one flies to each end of
 * it. Which line is always clear, before and after.
 */
export class RocketView {
    #layout;
    /** by direction: left and right, up and down */
    #pictures;
    #beams = [];
    #rockets = [];
    #smoke = [];
    #age = 0;

    /** @param {import('./Layout.js').Layout} layout */
    constructor(layout) {
        this.#layout = layout;
        const down = [...NOSE_UP].reverse();
        this.#pictures = { '-1,0': bake(turned(NOSE_UP)), '1,0': bake(turned(down)), '0,-1': bake(NOSE_UP), '0,1': bake(down) };
    }

    clear() {
        this.#beams = [];
        this.#rockets = [];
        this.#smoke = [];
    }

    /** @param {boolean} upright @param {{x: number, y: number}} from */
    launch(upright, from) {
        this.#beams.push({ upright, from, left: BEAM_LIFE });
        for (const way of [-1, 1]) this.#rockets.push({ x: from.x, y: from.y, dx: upright ? 0 : way, dy: upright ? way : 0 });
    }

    tick() {
        this.#age++;
        for (const rocket of this.#rockets) this.#fly(rocket);
        this.#rockets = this.#rockets.filter((rocket) => this.#isInside(rocket));
        this.#smoke = this.#smoke.filter((cloud) => --cloud.left > 0);
        this.#beams = this.#beams.filter((beam) => --beam.left > 0);
    }

    #fly(rocket) {
        for (let gone = 0; gone < SPEED; gone += SMOKE_STEP) {
            this.#smoke.push({ x: rocket.x + rocket.dx * gone, y: rocket.y + rocket.dy * gone, left: SMOKE_LIFE });
        }
        rocket.x += rocket.dx * SPEED;
        rocket.y += rocket.dy * SPEED;
    }

    #isInside({ x, y }) {
        const { left, right, boardTop, lineY } = this.#layout;
        return x > left && x < right && y > boardTop && y < lineY;
    }

    /** The lines that are about to be swept. @param {{alien: import('../sim/Alien.js').Alien}[]} spots @param {import('./Actors.js').Actors} actors */
    drawLanes(ctx, spots, actors) {
        ctx.fillStyle = this.#age % 6 < 3 ? 'rgba(255, 196, 64, 0.5)' : 'rgba(255, 120, 40, 0.34)';
        for (const { alien } of spots) {
            if (alien.pop > 0 && isRocket(alien)) this.#fillLine(ctx, alien.upright, actors.place(alien), 1);
        }
    }

    draw(ctx) {
        for (const { upright, from, left } of this.#beams) {
            for (const [color, share] of BEAM) {
                ctx.fillStyle = color;
                this.#fillLine(ctx, upright, from, (share * left) / BEAM_LIFE);
            }
        }
        for (const { x, y, left } of this.#smoke) {
            const size = Math.ceil((left / SMOKE_LIFE) * 5);
            ctx.fillStyle = left > SMOKE_LIFE * 0.7 ? C.gold : C.grey;
            ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
        }
        for (const { x, y, dx, dy } of this.#rockets) {
            const picture = this.#pictures[`${dx},${dy}`];
            ctx.drawImage(picture, Math.round(x - picture.width / 2), Math.round(y - picture.height / 2));
        }
    }

    /** A whole row or column of the field. @param {number} share how much of its thickness */
    #fillLine(ctx, upright, { x, y }, share) {
        const { left, fieldW, deckY, lineY } = this.#layout;
        const size = Math.max(1, Math.round((upright ? CELL_W : CELL_H) * share));
        if (upright) ctx.fillRect(Math.round(x - size / 2), deckY, size, lineY - deckY);
        else ctx.fillRect(left, Math.round(y - size / 2), fieldW, size);
    }
}
