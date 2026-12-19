import { C, RAINBOW, SPECIES_TONES } from '../../config/Palette.js';
import { Kind } from '../../sim/Alien.js';
import { line, polar, ring } from '../shapes.js';
import { outCubic, progress } from '../ui/ease.js';
import { slam } from './slam.js';

const LENGTH = 300;
const FADE = 26;
const WAVE = { every: 5, speed: 9, thick: 11 };
const STARS = { count: 90, speed: 0.016, tail: 0.07 };
const CROWD = { count: 22, speed: 0.0085, reach: 0.95, near: 0.1, maxScale: 5 };
const DEBRIS = { speed: 0.028, life: 80 };
const SHIP_SCALE = 2;
const WORDS = [{ at: 34, until: 148, lines: ['THE HIVE', 'IS NO MORE!'] }, { at: 160, until: LENGTH, lines: ['EVERYBODY', 'IS FREE!'] }];
const KINDS = [Kind.NORMAL, Kind.NORMAL, Kind.ARMOR, Kind.NORMAL, Kind.ROCKET, Kind.BOMB];
const FLAME = [C.white, C.gold, C.orange, C.red];

/** Something that comes towards the player: a direction, and how far it still is (1 to 0). */
const flier = (depth) => ({ angle: Math.random() * Math.PI * 2, far: 0.12 + Math.random() * 0.88, depth });

/** Second act: the great explosion, and the ship rides it home among all the aliens it has set free. */
export class Escape {
    length = LENGTH;
    #app;
    #chunks;
    #age = 0;
    #stars = Array.from({ length: STARS.count }, () => flier(Math.random()));
    #crowd = Array.from({ length: CROWD.count }, (_, i) => ({ ...flier(1 + i / CROWD.count), species: i % SPECIES_TONES.length, kind: KINDS[i % KINDS.length] }));

    /** @param {{ship: import('../bossSprite.js').Ship, app: import('../../screens/Screen.js').App}} parts */
    constructor({ ship, app }) {
        this.#app = app;
        this.#chunks = ship.chunks;
    }

    get #center() {
        const { w, h } = this.#app.layout;
        return { x: w / 2, y: h * 0.42 };
    }

    tick() {
        this.#age++;
        if (this.#age === 1) this.#app.audio.play('finaleBoom');
        if (WORDS.some(({ at }) => at === this.#age)) this.#app.audio.play('slam');
        for (const star of this.#stars) {
            star.depth -= STARS.speed;
            if (star.depth <= 0.02) Object.assign(star, flier(1));
        }
        for (const alien of this.#crowd) {
            alien.depth -= CROWD.speed;
            if (alien.depth <= CROWD.near) Object.assign(alien, flier(1));
        }
    }

    draw(ctx) {
        const { w, h } = this.#app.layout;
        ctx.fillStyle = C.ink;
        ctx.fillRect(0, 0, w, h);
        this.#drawStars(ctx);
        this.#drawWaves(ctx);
        this.#drawDebris(ctx);
        this.#drawCrowd(ctx);
        this.#drawShip(ctx);
        this.#drawWords(ctx);
        const white = 1 - progress(this.#age, 0, FADE);
        if (white > 0) this.#veil(ctx, white);
    }

    #veil(ctx, opacity) {
        const { w, h } = this.#app.layout;
        ctx.fillStyle = `rgba(255, 255, 255, ${opacity.toFixed(2)})`;
        ctx.fillRect(0, 0, w, h);
    }

    /** Where something is on the screen: the nearer, the further from the centre. */
    #project({ angle, far, depth }) {
        const { w, h } = this.#app.layout;
        return polar(this.#center, ((far * Math.hypot(w, h)) / 9) / Math.max(0.02, depth), angle);
    }

    /** Streaks of light, as fast as the escape. */
    #drawStars(ctx) {
        for (const star of this.#stars) {
            const color = star.depth < 0.35 ? C.white : '#6a7bd8';
            line(ctx, this.#project({ ...star, depth: star.depth + STARS.tail }), this.#project(star), { color, thick: star.depth < 0.25 ? 2 : 1 });
        }
    }

    /** The rainbow of the explosion, ring after ring. */
    #drawWaves(ctx) {
        const { w, h } = this.#app.layout;
        const far = Math.hypot(w, h);
        RAINBOW.forEach((color, i) => {
            const radius = (this.#age - i * WAVE.every) * WAVE.speed;
            if (radius > 0 && radius < far) ring(ctx, { ...this.#center, radius, hole: Math.max(0, radius - WAVE.thick) }, color);
        });
    }

    /** The pieces of the queen fly past, bigger and bigger. */
    #drawDebris(ctx) {
        if (this.#age > DEBRIS.life) return;
        const { x, y } = this.#center;
        const grow = 2 + (this.#age * DEBRIS.speed * 2) ** 2 * 2;
        const size = Math.min(9, Math.round(2 + this.#age / 9));
        this.#chunks.forEach((chunk, i) => {
            if (i % 3) return;
            const turn = this.#age * 0.01 * ((i % 5) - 2);
            const { x: px, y: py } = polar({ x, y }, Math.hypot(chunk.x, chunk.y) * grow, Math.atan2(chunk.y, chunk.x) + turn);
            ctx.fillStyle = chunk.color;
            ctx.fillRect(Math.round(px), Math.round(py), size, size);
        });
    }

    /** The far ones first, or they would cover the near ones. */
    #drawCrowd(ctx) {
        for (const alien of this.#crowd.filter(({ depth }) => depth < 1).sort((a, b) => b.depth - a.depth)) {
            const { canvas } = this.#app.sprites.alien(alien, Math.floor(this.#age / 8) % 2);
            const { x, y } = this.#project({ ...alien, far: 0.25 + alien.far * CROWD.reach });
            const scale = Math.min(CROWD.maxScale, Math.max(1, Math.round(0.55 / alien.depth)));
            const [w, h] = [canvas.width * scale, canvas.height * scale];
            ctx.drawImage(canvas, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
        }
    }

    /** It comes in from below, swings, and leaves faster than light. */
    #drawShip(ctx) {
        const { w, h } = this.#app.layout;
        const { canvas } = this.#app.sprites.ship;
        const coming = outCubic(progress(this.#age, 20, 50));
        const leaving = progress(this.#age, LENGTH - 34, 34) ** 3;
        const x = w / 2 + Math.sin(this.#age / 17) * 18 * (1 - leaving);
        const y = h + 30 - (h * 0.3) * coming - leaving * h * 1.1;
        const [sw, sh] = [canvas.width * SHIP_SCALE, canvas.height * SHIP_SCALE];
        FLAME.forEach((color, i) => {
            const width = 12 - i * 2;
            const height = 5 + Math.round(Math.random() * 3) + Math.round(leaving * 30);
            ctx.fillStyle = color;
            ctx.fillRect(Math.round(x - width / 2), Math.round(y + sh / 2 - 4 + i * (height - 1)), width, height);
        });
        ctx.drawImage(canvas, Math.round(x - sw / 2), Math.round(y - sh / 2), sw, sh);
    }

    #drawWords(ctx) {
        const words = WORDS.find(({ at, until }) => this.#age >= at && this.#age < until);
        if (!words) return;
        const { w, h } = this.#app.layout;
        words.lines.forEach((text, i) => slam(ctx, this.#app.ui, text, {
            x: w / 2, y: h * 0.2 + i * 28, age: this.#age - words.at - i * 14, room: w, color: i === 0 ? C.white : C.gold,
        }));
    }
}
