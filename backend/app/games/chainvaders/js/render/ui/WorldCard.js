import { NeonFloor } from '../NeonFloor.js';
import { Raster } from '../Raster.js';

const HORIZON = 0.66;
const SMALL_COLS = 5;
const SMALL_ROWS = 2;
const SMALL_STEP = 18;
const POSE_TICKS = 26;
const SHADOW = 'rgba(5, 4, 14, 0.55)';

/** The picture of a world: its hero, big, in front of a formation under its own sky. */
export class WorldCard {
    #sprites;
    #icons;
    /** the skies, painted once for each world and size */
    #skies = new Map();

    /** @param {{sprites: import('../Sprites.js').Sprites, icons: import('./Icons.js').Icons}} parts */
    constructor({ sprites, icons }) {
        this.#sprites = sprites;
        this.#icons = icons;
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {(typeof import('../../config/Worlds.js').WORLDS)[number]} world
     * @param {{x: number, y: number, w: number, h: number}} box
     */
    draw(ctx, world, { x, y, w, h }, age) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        ctx.drawImage(this.#sky(world, w, h), x, y);
        this.#formation(ctx, world, { x, y, w }, age);
        this.#hero(ctx, world, { x, y, w, h }, age);
        ctx.restore();
    }

    #sky({ id, theme }, w, h) {
        const key = `${id}:${w}x${h}`;
        if (!this.#skies.has(key)) {
            const raster = new Raster(w, h);
            raster.rect(0, 0, w, h, theme.circuit);
            new NeonFloor({ w, h, horizon: Math.round(h * HORIZON), centerX: Math.round(w / 2) }, theme).paint(raster, theme);
            this.#skies.set(key, raster.toCanvas());
        }
        return this.#skies.get(key);
    }

    #formation(ctx, { kind }, { x, y, w }, age) {
        const pose = Math.floor(age / POSE_TICKS) % 2;
        const left = x + Math.round((w - SMALL_COLS * SMALL_STEP) / 2);
        for (let i = 0; i < SMALL_COLS * SMALL_ROWS; i++) {
            const col = i % SMALL_COLS;
            const row = Math.floor(i / SMALL_COLS);
            // the world's own alien stands out here and there
            const special = kind !== 'mother' && (col + row * 2) % 4 === 1;
            const { canvas } = this.#sprites.alien({ kind: special ? kind : 'normal', species: (col + row * 3) % 5 }, (pose + col) % 2);
            ctx.drawImage(canvas, left + col * SMALL_STEP, y + 3 + row * (SMALL_STEP - 2));
        }
    }

    #hero(ctx, { kind, species }, { x, y, w, h }, age) {
        const pose = Math.floor(age / POSE_TICKS) % 2;
        const picture = kind === 'mother' ? this.#icons.mothership : this.#sprites.alien({ kind, species }, pose).canvas;
        const scale = Math.max(2, Math.min(Math.floor((w - 12) / picture.width), Math.floor((h * 0.72) / picture.height)));
        const [width, height] = [picture.width * scale, picture.height * scale];
        const left = Math.round(x + (w - width) / 2);
        const top = Math.round(y + h - height - 5 + Math.sin(age / 18) * 2);
        ctx.fillStyle = SHADOW;
        ctx.fillRect(left + scale * 2, y + h - 5, width - scale * 4, 3);
        ctx.drawImage(picture, left, top, width, height);
    }

    /** A closed world: its picture goes dark behind a lock. */
    lock(ctx, { x, y, w, h }) {
        ctx.fillStyle = 'rgba(8, 7, 20, 0.78)';
        ctx.fillRect(x, y, w, h);
        const { lock } = this.#icons;
        const scale = 3;
        ctx.drawImage(lock, Math.round(x + (w - lock.width * scale) / 2), Math.round(y + (h - lock.height * scale) / 2), lock.width * scale, lock.height * scale);
    }
}
