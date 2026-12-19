import { C, SPECIES_TONES } from '../../config/Palette.js';
import { polar, ring } from '../shapes.js';

const RISE = { ticks: 26, speed: 1 };
const TRAIL = 7;
/** how much bigger than the alien its firework is */
const SPREAD = 2.6;
const OPEN_TICKS = 16;
const LIFE = 88;
const FALL = 0.016;
const TWINKLE = 34;
const MOST = 14;
/** light around the alien: a ring that opens and sparks that go on */
const RING = { ticks: 14, reach: 34 };
const SPARKS = { count: 18, reach: 46, ticks: 44 };
/** dots almost touch: the alien must be recognised at once */
const DOT = 4;

/** Fireworks that open in the shape of the aliens. */
export class Fireworks {
    #sprites;
    #onBurst;
    #rockets = [];
    #bursts = [];

    /** @param {import('../Sprites.js').Sprites} sprites @param {() => void} onBurst */
    constructor(sprites, onBurst) {
        this.#sprites = sprites;
        this.#onBurst = onBurst;
    }

    get isEmpty() {
        return this.#rockets.length + this.#bursts.length === 0;
    }

    /** @param {{x: number, y: number}} to where it opens @param {number} ground where it leaves from */
    launch(to, ground) {
        if (this.#rockets.length + this.#bursts.length >= MOST) return;
        this.#rockets.push({ to, ground, species: Math.floor(Math.random() * SPECIES_TONES.length), age: 0 });
    }

    tick() {
        for (const rocket of this.#rockets) rocket.age += RISE.speed;
        for (const { to, species } of this.#rockets.filter(({ age }) => age >= RISE.ticks)) {
            this.#bursts.push({ ...to, species, age: 0 });
            this.#onBurst();
        }
        this.#rockets = this.#rockets.filter(({ age }) => age < RISE.ticks);
        this.#bursts = this.#bursts.filter((burst) => ++burst.age < LIFE);
    }

    draw(ctx) {
        for (const rocket of this.#rockets) drawRocket(ctx, rocket);
        for (const burst of this.#bursts) this.#drawBurst(ctx, burst);
    }

    /** The alien opens, stays to be seen, then comes down twinkling. */
    #drawBurst(ctx, { x, y, species, age }) {
        const { chunks } = this.#sprites.alien({ kind: 'normal', species }, 0);
        const open = 1 - (1 - Math.min(1, age / OPEN_TICKS)) ** 3;
        const drop = FALL * Math.max(0, age - OPEN_TICKS) ** 2;
        drawLight(ctx, { x, y, species, age });
        chunks.forEach((chunk, i) => {
            if (age > LIFE - TWINKLE && (age + i * 5) % 7 < 3 + (age - LIFE + TWINKLE) / 12) return;
            ctx.fillStyle = age < 5 ? C.white : chunk.color;
            const size = age > LIFE - TWINKLE ? Math.ceil(((LIFE - age) / TWINKLE) * DOT) : DOT;
            ctx.fillRect(Math.round(x + chunk.x * SPREAD * open), Math.round(y + chunk.y * SPREAD * open + drop * (1 + (i % 4) * 0.12)), size, size);
        });
    }
}

function drawLight(ctx, { x, y, species, age }) {
    const { main, light } = SPECIES_TONES[species];
    if (age < RING.ticks) {
        const radius = 8 + (age / RING.ticks) * RING.reach;
        ring(ctx, { x, y, radius, hole: radius - 5 * (1 - age / RING.ticks) }, age < 4 ? C.white : light);
    }
    if (age > SPARKS.ticks) return;
    const t = 1 - (1 - age / SPARKS.ticks) ** 3;
    ctx.fillStyle = age % 6 < 3 ? C.white : main;
    for (let i = 0; i < SPARKS.count; i++) {
        const spot = polar({ x, y }, SPARKS.reach * t * (i % 2 ? 1 : 0.82), (i / SPARKS.count) * Math.PI * 2);
        ctx.fillRect(Math.round(spot.x), Math.round(spot.y + t * 8), i % 2 ? 2 : 1, 2);
    }
}

function drawRocket(ctx, { to, ground, species, age }) {
    const at = (tick) => ground + (to.y - ground) * (1 - (1 - Math.max(0, tick) / RISE.ticks) ** 2);
    for (let i = TRAIL; i >= 0; i--) {
        ctx.fillStyle = i === 0 ? C.white : SPECIES_TONES[species].main;
        ctx.fillRect(Math.round(to.x + Math.sin((age - i) / 3)), Math.round(at(age - i)), i < 3 ? 2 : 1, i < 3 ? 2 : 1);
    }
}
