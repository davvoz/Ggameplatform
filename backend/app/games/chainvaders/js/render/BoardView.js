import { C, SPECIES_TONES } from '../config/Palette.js';
import { BOLT_TICKS, GUN_CHARGE, MAX_ROWS } from '../config/Tuning.js';
import { Kind } from '../sim/Alien.js';
import { CELL_H, CELL_W } from './Layout.js';

const DENY_LIFE = 14;
/** the others step back while a group burns */
const VEIL = 0.5;
const VEIL_CHANGE = 0.3;
const HALO_WHITE = 6;
const SIGHT_LOCK = 0.55;
const MARCH_TICKS = 28;
const MARCH_TICKS_DANGER = 12;

/** Draws the fight: the formation, the ship and the bolts. */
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
     * @param {{field: boolean, ship: boolean, behind: () => void, between: () => void}} show
     *     behind draws between the field and the aliens, between under those that burn only
     */
    draw(ctx, sim, { field, ship, behind, between }) {
        const layout = this.#layout;
        if (field) this.#drawField(ctx, sim);
        behind();
        if (ship && sim.stun === 0) this.#drawAim(ctx, sim);
        ctx.save();
        if (field) {
            // new rows slide out from under the score bar
            ctx.beginPath();
            ctx.rect(0, layout.boardTop, layout.w, layout.h);
            ctx.clip();
        }
        const spots = sim.grid.spots;
        for (const { alien, col } of spots) if (alien.pop === 0) this.#drawAlien(ctx, alien, col, sim.inDanger);
        if (field) this.#drawVeil(ctx);
        between();
        for (const { alien, col } of spots) if (alien.pop > 0) this.#drawBurning(ctx, alien, col);
        ctx.restore();
        for (const bolt of sim.bolts) this.#drawBolt(ctx, bolt);
        if (ship) this.#drawShip(ctx, sim);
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
        if (alien.charge > 0) this.#drawCharge(ctx, alien, place);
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

    /** Burning aliens, gunners about to fire and refused grabs tremble. */
    #shiver(alien, col) {
        if (alien.pop > 0 || alien.charge > GUN_CHARGE / 3) return (this.#age % 2) * 2 - 1;
        const refused = this.#denied.left > 0 && this.#denied.col === col && alien.kind === Kind.ARMOR;
        return refused ? (this.#denied.left % 4) - 2 : 0;
    }

    /** The sight of the gunner: dots first, a full line when the shot is near. */
    #drawCharge(ctx, alien, { x, y }) {
        const near = alien.charge > GUN_CHARGE * SIGHT_LOCK;
        ctx.fillStyle = near && this.#age % 6 < 3 ? C.gold : C.red;
        const end = this.#layout.shipY - 12;
        for (let at = Math.round(y + 12); at < end; at += 6) ctx.fillRect(Math.round(x) - 1, at, 2, near ? 6 : 2);
        const size = 1 + Math.round((alien.charge / GUN_CHARGE) * 5);
        ctx.fillStyle = this.#age % 4 < 2 ? C.white : C.red;
        ctx.fillRect(Math.round(x - size / 2), Math.round(y + 8), size, size);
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
        if (alarm) this.#drawAlarm(ctx, sim.grid.cols);
    }

    #drawAlarm(ctx, cols) {
        const layout = this.#layout;
        ctx.fillStyle = 'rgba(255, 59, 84, 0.16)';
        cols.forEach((list, col) => {
            if (list.length >= MAX_ROWS) ctx.fillRect(layout.colX(col) - CELL_W / 2, layout.boardTop, CELL_W, layout.shipY - layout.boardTop);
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
        // under a gunner about to fire only its red sight must be seen
        const targeted = sim.grid.bottom(col)?.charge > 0;
        for (let y = layout.shipY - 18 - (this.#age >> 1) % 6; y > end && !targeted; y -= 6) ctx.fillRect(x - 1, y, 2, 2);
        if (row >= 0) drawCorners(ctx, x, layout.rowY(row), this.#age % 40 < 20 ? 0 : 1);
    }

    #drawBolt(ctx, { col, row, left }) {
        const layout = this.#layout;
        const from = layout.rowY(row) + CELL_H / 2;
        const y = Math.round(from + (layout.shipY - from) * (1 - left / BOLT_TICKS));
        const x = layout.colX(col);
        ctx.fillStyle = C.red;
        ctx.fillRect(x - 3, y - 8, 6, 12);
        ctx.fillStyle = C.gold;
        ctx.fillRect(x - 2, y - 6, 4, 10);
        ctx.fillStyle = C.white;
        ctx.fillRect(x - 1, y - 2, 2, 6);
    }

    #drawShip(ctx, sim) {
        const { canvas, flash } = this.#sprites.ship;
        const hurt = sim.stun > 0;
        const tremble = hurt ? (this.#age % 2) * 2 - 1 : 0;
        const x = Math.round(this.#actors.shipX - canvas.width / 2) + tremble;
        const y = Math.round(this.#layout.shipY - canvas.height / 2 + this.#actors.recoil);
        if (!hurt) this.#drawFlames(ctx, x, y + canvas.height, canvas.width);
        ctx.drawImage(hurt && this.#age % 8 < 4 ? flash : canvas, x, y);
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

function drawCorners(ctx, x, y, grow) {
    const w = CELL_W / 2 + grow;
    const h = CELL_H / 2 + grow;
    ctx.fillStyle = C.white;
    for (const top of [y - h, y + h - 1]) {
        ctx.fillRect(x - w, top, 4, 1);
        ctx.fillRect(x + w - 4, top, 4, 1);
    }
    for (const left of [x - w, x + w - 1]) {
        ctx.fillRect(left, y - h, 1, 4);
        ctx.fillRect(left, y + h - 4, 1, 4);
    }
}
