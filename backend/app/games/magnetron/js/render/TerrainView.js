import { GROUNDS, RAMPS } from '../config/Ramps.js';
import { FORK } from '../config/Stages.js';
import { TERRAIN } from '../config/Terrain.js';
import { CHUNK, paintChunk } from './art/terrain.js';
import { FORK_LAMPS } from './art/ground.js';
import { dot } from './place.js';

/** how fast the lamps of the fork chase along it */
const LAMP_RATE = 8;
/** px/s a shimmer runs along the spike tips, and how far apart two shimmers are */
const SHIMMER_SPEED = 40;
const SHIMMER_GAP = 28;
/** how many columns of a shimmer are lit */
const SHIMMER_WIDTH = 7;

/**
 * The ground and the fork's wedge. The ground is painted a chunk at a time as
 * it scrolls in and kept until it scrolls out. It is drawn on whole pixels of
 * the scroll, the same ones the ground enemies use, so nothing slides on it.
 */
export class TerrainView {
    #sprites;
    /** @type {Map<number, HTMLCanvasElement | null>} */
    #chunks = new Map();
    /** the look of the ground: the last altitude that had any */
    #style = 'surface';

    constructor(sprites) {
        this.#sprites = sprites;
    }

    /** Where screen x 0 is in the ground, in whole pixels. */
    static offset(terrain) {
        return Math.round(terrain.scrolled);
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {import('../sim/World.js').World} world
     * @param {number} clock seconds, for the shimmer on the spikes
     */
    draw(ctx, world, clock) {
        const { terrain } = world;
        const { band } = world.stage;
        if (band.terrain.floor || band.terrain.ceiling) this.#style = band.id;
        const offset = TerrainView.offset(terrain);
        const first = Math.floor(offset / CHUNK);
        const last = Math.floor((offset + world.width) / CHUNK);
        for (let i = first; i <= last; i++) {
            const chunk = this.#chunk(terrain, i);
            if (chunk) ctx.drawImage(chunk, i * CHUNK - offset, 0);
        }
        for (const key of this.#chunks.keys()) if (key < first) this.#chunks.delete(key);
        TerrainView.#shimmer(ctx, terrain, offset, world.width, clock);
    }

    /** A glint that keeps running along the spike tips, so danger catches the eye. */
    static #shimmer(ctx, terrain, offset, width, clock) {
        const tall = TERRAIN.spikes.height;
        const run = Math.floor(clock * SHIMMER_SPEED);
        for (let x = 0; x < width; x++) {
            const column = offset + x;
            if ((((column + run) % SHIMMER_GAP) + SHIMMER_GAP) % SHIMMER_GAP >= SHIMMER_WIDTH) continue;
            const here = terrain.column(column);
            if (here.floorSpike === tall) dot(ctx, RAMPS.plasma[4], x, here.floor - 1);
            if (here.ceilingSpike === tall) dot(ctx, RAMPS.plasma[4], x, here.ceiling + 1);
        }
    }

    /** The wedge of the fork, and its lamps chasing toward its tip. */
    drawFork(ctx, world, clock) {
        const { fork } = world;
        if (!fork) return;
        const left = Math.round(fork.x);
        ctx.drawImage(this.#sprites.ground.wedge, left - 1, FORK.y - FORK.half - 1);
        const lit = Math.floor(clock * LAMP_RATE) % FORK_LAMPS.length;
        FORK_LAMPS.forEach((x, i) => {
            const on = (FORK_LAMPS.length - 1 - i) === lit;
            dot(ctx, on ? RAMPS.hazard[2] : RAMPS.hazard[0], left + x, FORK.y);
        });
    }

    #chunk(terrain, index) {
        if (this.#chunks.has(index)) return this.#chunks.get(index);
        const from = index * CHUNK;
        if (from + CHUNK + 1 > terrain.made) return null;
        const chunk = paintChunk((column) => terrain.column(column), from, GROUNDS[this.#style], terrain.pads);
        this.#chunks.set(index, chunk);
        return chunk;
    }
}
