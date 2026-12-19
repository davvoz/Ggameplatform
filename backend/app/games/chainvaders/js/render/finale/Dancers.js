import { C, SPECIES_TONES } from '../../config/Palette.js';
import { Kind } from '../../sim/Alien.js';

const STEP = 19;
const SPEED = 0.35;
const HOP = 7;
const KINDS = [Kind.NORMAL, Kind.ARMOR, Kind.NORMAL, Kind.ROCKET, Kind.NORMAL, Kind.BOMB, Kind.NORMAL];
/** one out of so many is the ship, dancing with them */
const SHIP_EVERY = 12;

/** The aliens dance in line along the bottom, on the beat of the song. */
export class Dancers {
    #sprites;

    /** @param {import('../Sprites.js').Sprites} sprites */
    constructor(sprites) {
        this.#sprites = sprites;
    }

    /** @param {{w: number, y: number, age: number, beat: number}} floor y: under their feet; beat: ticks of a hop */
    draw(ctx, { w, y, age, beat }) {
        const shift = age * SPEED;
        const first = Math.floor(-shift / STEP) - 1;
        for (let i = first; i * STEP + shift < w + STEP; i++) {
            const number = ((i % 420) + 420) % 420;
            const hop = Math.abs(Math.sin(((age / beat) + (number % 2) / 2) * Math.PI)) * HOP;
            const { canvas } = this.#who(number, Math.floor(age / beat) % 2);
            const x = Math.round(i * STEP + shift);
            ctx.fillStyle = C.ink;
            ctx.fillRect(x - 5, y - 1, 10, 2);
            ctx.drawImage(canvas, x - (canvas.width >> 1), Math.round(y - canvas.height - hop));
        }
    }

    #who(number, pose) {
        if (number % SHIP_EVERY === 0) return this.#sprites.ship;
        return this.#sprites.alien({ kind: KINDS[number % KINDS.length], species: number % SPECIES_TONES.length }, pose);
    }
}
