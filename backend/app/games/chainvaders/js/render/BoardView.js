import { C, SPECIES_TONES } from '../config/Palette.js';
import { Kind } from '../sim/Alien.js';
import { isRocket } from '../sim/Grid.js';
import { CELL_H, CELL_W } from './Layout.js';

const DENY_LIFE = 14;
/** the others step back while a group burns */
const VEIL = 0.5;
const VEIL_CHANGE = 0.3;
const HALO_WHITE = 6;
const ARROW_TICKS = 30;
const MARCH_TICKS = 28;
const MARCH_TICKS_DANGER = 12;

/** Draws the fight: the formation and the ship. */
export class BoardView {
    #sprites;
    #actors;
    #layout;
    #veil = 0;
    #denied = { col: -1, left: 0 };
    #age = 0;

    /**
     * @param {import('./Sprites.js').Sprites} sprites
     * @param {import('./Actors.js').Actors} actors
     * @param {import('./Layout.js').Layout} layout
     */
    constructor(sprites, actors, layout) {
        this.#sprites = sprites;
        this.#actors = actors;
        this.#layout = layout;
    }

    deny(col) {
        this.#denied = { col, left: DENY_LIFE };
    }

    /** @param {boolean} burning true while some aliens are about to explode */
    tick(burning) {
        this.#age++;
        this.#veil += ((burning ? VEIL : 0) - this.#veil) * VEIL_CHANGE;
        if (this.#denied.left > 0) this.#denied.left--;
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {import('../sim/Simulation.js').Simulation} sim
     * @param {{field: boolean, ship: boolean, behind: () => void, between: () => void, above: () => void}} show
     *     behind draws between the field and the aliens, between under those that burn only, above over them all
     */
    draw(ctx, sim, { field, ship, behind, between, above }) {
        const layout = this.#layout;
        if (field) this.#drawField(ctx, sim);
        behind();
        if (ship) this.#drawAim(ctx, sim);
        ctx.save();
        if (field) {
            // new rows slide out from under the score bar, or the mothership
            ctx.beginPath();
            ctx.rect(0, layout.deckY, layout.w, layout.h);
            ctx.clip();
        }
        const spots = sim.grid.spots;
        this.#drawCalm(ctx, spots.filter(({ alien }) => alien.pop === 0), sim.inDanger);
        if (field) this.#drawVeil(ctx);
        between();
        for (const { alien, col } of spots) if (alien.pop > 0) this.#drawBurning(ctx, alien, col);
        ctx.restore();
        above();
        if (ship) this.#drawShip(ctx);
        if (!ship) return;
        const travelling = sim.shots.flatMap((shot) => shot.aliens);
        for (const alien of [...sim.held, ...travelling]) this.#drawAlien(ctx, alien, -1, false);
    }

    /** @param {number} col -1 for an alien out of the formation */
    #drawAlien(ctx, alien, col, danger) {
        const place = this.#actors.place(alien);
        const frame = Math.floor(this.#age / (danger ? MARCH_TICKS_DANGER : MARCH_TICKS)) % 2;
        const sprite = this.#sprites.alien(alien, frame);
        const image = alien.pop % 4 > 1 ? sprite.flash : sprite.canvas;
        const step = col >= 0 ? frame : 0;
        const x = Math.round(place.x - sprite.canvas.width / 2) + this.#shiver(alien, col);
        const y = Math.round(place.y - sprite.canvas.height / 2 - this.#actors.bumpOf(col)) + step;
        ctx.drawImage(image, x, y);
    }

    /** The aliens that are not about to explode, and over them the arrows of the rockets. */
    #drawCalm(ctx, spots, danger) {
        for (const { alien, col } of spots) this.#drawAlien(ctx, alien, col, danger);
        for (const { alien } of spots) if (isRocket(alien)) this.#drawArrows(ctx, alien);
    }

    /** At the two sides a rocket flies to: they beat outwards. */
    #drawArrows(ctx, alien) {
        const { x, y } = this.#actors.place(alien);
        const beat = this.#age % ARROW_TICKS < ARROW_TICKS / 2 ? 0 : 1;
        this.#sprites.arrows[alien.upright ? 'upright' : 'across'].forEach((image, i) => {
            const way = i * 2 - 1;
            const left = x + (alien.upright ? 0 : way * (CELL_W / 2 - 1 + beat)) - image.width / 2;
            const top = y + (alien.upright ? way * (CELL_H / 2 - 1 + beat) : 0) - image.height / 2;
            ctx.drawImage(image, Math.round(left), Math.round(top));
        });
    }

    #drawVeil(ctx) {
        if (this.#veil < 0.02) return;
        const { left, boardTop, fieldW, lineY } = this.#layout;
        ctx.fillStyle = `rgba(7, 6, 16, ${this.#veil.toFixed(2)})`;
        ctx.fillRect(left - 2, boardTop, fieldW + 4, lineY - boardTop + CELL_H * 2);
    }

    /** An alien about to explode: in front of the others, inside a bright contour. */
    #drawBurning(ctx, alien, col) {
        const { x, y } = this.#actors.place(alien);
        const { halo } = this.#sprites.alien(alien, 0);
        if (alien.pop > HALO_WHITE || alien.pop % 2) ctx.drawImage(halo, Math.round(x - halo.width / 2), Math.round(y - halo.height / 2));
        this.#drawAlien(ctx, alien, col, false);
    }

    /** Burning aliens and refused grabs tremble. */
    #shiver(alien, col) {
        if (alien.pop > 0) return (this.#age % 2) * 2 - 1;
        const refused = this.#denied.left > 0 && this.#denied.col === col && alien.kind === Kind.ARMOR;
        return refused ? (this.#denied.left % 4) - 2 : 0;
    }

    /** Faint lanes and the line that must not be crossed. */
    #drawField(ctx, sim) {
        const layout = this.#layout;
        const height = layout.lineY - layout.boardTop;
        ctx.fillStyle = 'rgba(9, 8, 20, 0.88)';
        ctx.fillRect(layout.left - 2, layout.boardTop, layout.fieldW + 4, height);
        ctx.fillStyle = 'rgba(150, 150, 255, 0.035)';
        for (let col = 0; col < sim.grid.cols.length; col += 2) ctx.fillRect(layout.colX(col) - CELL_W / 2, layout.boardTop, CELL_W, height);

        const alarm = sim.inDanger && this.#age % 20 < 10;
        ctx.fillStyle = alarm ? C.red : '#5a4a8a';
        for (let x = layout.left; x < layout.right; x += 6) ctx.fillRect(x, layout.lineY, 4, alarm ? 2 : 1);
        if (alarm) this.#drawAlarm(ctx, sim);
    }

    #drawAlarm(ctx, { grid, maxRows }) {
        const layout = this.#layout;
        ctx.fillStyle = 'rgba(255, 59, 84, 0.16)';
        grid.cols.forEach((list, col) => {
            if (list.length >= maxRows) ctx.fillRect(layout.colX(col) - CELL_W / 2, layout.boardTop, CELL_W, layout.shipY - layout.boardTop);
        });
    }

    /** What the next tap will do: corners on the prey, or where the shot lands. */
    #drawAim(ctx, sim) {
        const layout = this.#layout;
        const col = sim.shipCol;
        const x = layout.colX(col);
        const [loaded] = sim.held;
        const length = sim.grid.cols[col].length;
        const row = loaded ? length : length - 1;
        ctx.fillStyle = loaded ? SPECIES_TONES[loaded.species].light : C.grey;
        const end = layout.rowY(row) + CELL_H / 2 + 3;
        for (let y = layout.shipY - 18 - (this.#age >> 1) % 6; y > end; y -= 6) ctx.fillRect(x - 1, y, 2, 2);
        const target = { x, ...this.#targetOf(sim, row) };
        if (row >= 0) drawCorners(ctx, target, this.#age % 40 < 20 ? 0 : 1);
    }

    /** In gold when the shot hurts the mothership: on its core, or where a bomb goes off next to it. */
    #targetOf({ boss, held, shipCol, grid }, row) {
        const layout = this.#layout;
        if (boss?.isOpen(shipCol, grid) && boss.fears(held)) return { y: layout.rowY(-1), color: C.gold };
        const isFuse = held[0]?.kind === Kind.BOMB && boss?.isNear(shipCol, row);
        return { y: layout.rowY(row), color: isFuse ? C.gold : C.white };
    }

    #drawShip(ctx) {
        const { canvas } = this.#sprites.ship;
        const x = Math.round(this.#actors.shipX - canvas.width / 2);
        const y = Math.round(this.#layout.shipY - canvas.height / 2 + this.#actors.recoil);
        this.#drawFlames(ctx, x, y + canvas.height, canvas.width);
        ctx.drawImage(canvas, x, y);
    }

    #drawFlames(ctx, x, y, width) {
        const length = this.#age % 6 < 3 ? 5 : 3;
        ctx.fillStyle = C.orange;
        ctx.fillRect(x + 4, y - 2, 3, length);
        ctx.fillRect(x + width - 7, y - 2, 3, length);
        ctx.fillStyle = C.gold;
        ctx.fillRect(x + width / 2 - 2, y - 2, 4, length + 1);
    }
}

function drawCorners(ctx, { x, y, color }, grow) {
    const w = CELL_W / 2 + grow;
    const h = CELL_H / 2 + grow;
    ctx.fillStyle = color;
    for (const top of [y - h, y + h - 1]) {
        ctx.fillRect(x - w, top, 4, 1);
        ctx.fillRect(x + w - 4, top, 4, 1);
    }
    for (const left of [x - w, x + w - 1]) {
        ctx.fillRect(left, y - h, 1, 4);
        ctx.fillRect(left, y + h - 4, 1, 4);
    }
}
