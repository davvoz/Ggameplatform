import { SKIES } from '../config/Ramps.js';
import { VIEW_H } from '../config/Tuning.js';
import { hash } from './pixels.js';
import { SKY_TILE, nebulaTile, horizonArt, starTile } from './art/sky.js';

/** px/s of each layer, far to near: the nebula, two star fields, the planet's horizon between them */
const NEBULA_SPEED = 3;
const STAR_LAYERS = [{ count: 90, speed: 7, shade: 0 }, { count: 36, speed: 18, shade: 1 }];
const PLANET_SPEED = 2;
/** seconds a new sector's sky takes to fade in */
const FADE = 2.5;
const TWINKLERS = 14;
const NEAR_SPEED = 34;

/**
 * Deep space, a different sky for each altitude: a winding nebula, the rim of a
 * giant planet drifting along the bottom, star fields at three depths, a few stars that flare.
 * Every star is a single dot (or a tiny cross): a streak would read as a bullet.
 */
export class Backdrop {
    #skies = SKIES.map((sky, i) => ({
        nebula: nebulaTile(sky.ramp, i * 3 + 1),
        stars: STAR_LAYERS.map((layer, j) => ({ ...layer, canvas: starTile(layer.count, [sky.stars[layer.shade]], i * 10 + j) })),
        planet: sky.planet && horizonArt(sky.planet, i * 2 + 1),
        twinkle: sky.stars,
    }));
    #shown = 0;
    #previous = null;
    #changedAt = 0;

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} width of the view
     * @param {number} time seconds of flight
     * @param {number} [sky] which sky (an index of SKIES); a new one fades in
     */
    draw(ctx, width, time, sky = 0) {
        const index = sky % this.#skies.length;
        if (index !== this.#shown) {
            this.#previous = this.#shown;
            this.#shown = index;
            this.#changedAt = time;
        }
        const fade = Math.min(1, Math.max(0, (time - this.#changedAt) / FADE));
        if (this.#previous !== null && fade < 1) this.#sky(ctx, this.#skies[this.#previous], width, time);
        ctx.globalAlpha = this.#previous === null ? 1 : fade;
        this.#sky(ctx, this.#skies[this.#shown], width, time);
        ctx.globalAlpha = 1;
    }

    #sky(ctx, sky, width, time) {
        tile(ctx, sky.nebula, width, time * NEBULA_SPEED);
        tile(ctx, sky.stars[0].canvas, width, time * sky.stars[0].speed);
        if (sky.planet) {
            const span = width + sky.planet.width;
            const x = width - ((time * PLANET_SPEED + width * 0.6) % span);
            ctx.drawImage(sky.planet, Math.round(x), VIEW_H - sky.planet.height);
        }
        tile(ctx, sky.stars[1].canvas, width, time * sky.stars[1].speed);
        this.#twinkle(ctx, sky.twinkle, width, time);
    }

    /** The nearest stars: bright dots that flare into small crosses now and then. */
    #twinkle(ctx, colors, width, time) {
        const span = width + 8;
        for (let i = 0; i < TWINKLERS; i++) {
            const x = Math.round(span - ((hash(i, 1, 4) * span + time * NEAR_SPEED) % span) - 4);
            const y = Math.round(hash(i, 2, 4) * (VIEW_H - 8) + 4);
            const flare = Math.sin(time * (1.5 + hash(i, 3, 4) * 2) + i * 2.1);
            ctx.fillStyle = flare > 0.6 ? colors[2] : colors[1];
            ctx.fillRect(x, y, 1, 1);
            if (flare <= 0.85) continue;
            ctx.fillStyle = colors[1];
            ctx.fillRect(x - 1, y, 1, 1);
            ctx.fillRect(x + 1, y, 1, 1);
            ctx.fillRect(x, y - 1, 1, 1);
            ctx.fillRect(x, y + 1, 1, 1);
        }
    }
}

/** A layer that wraps round, scrolled left by `offset` pixels. */
function tile(ctx, canvas, width, offset) {
    const start = -(Math.round(offset) % SKY_TILE);
    for (let x = start; x < width; x += SKY_TILE) ctx.drawImage(canvas, x, 0);
}
