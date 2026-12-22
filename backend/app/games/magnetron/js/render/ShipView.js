import { C } from '../config/Palette.js';
import { RAMPS } from '../config/Ramps.js';
import { ROCK_FRAMES } from './art/rocks.js';
import { dot, place } from './place.js';

const FIRE = RAMPS.fire;
const BLINK = 0.08;
const SHIELD_RADIUS = 11;
/** px the target must be above or below the ship before it rolls */
const ROLL = 3;
/** the nozzle and the two magnet tips, in pixels of the ship's mask */
const NOZZLE = { x: 0, y: 6 };
const TIPS = [{ x: 18, y: 3 }, { x: 18, y: 9 }];
/** rocks in orbit turn this many steps a second */
const ORBIT_TURN = 9;

/** The ship: it rolls as it climbs or dives, its jet roars when it moves, its magnet sparks while it pulls. */
export class ShipView {
    #sprites;
    #font;

    constructor({ sprites, font }) {
        this.#sprites = sprites;
        this.#font = font;
    }

    draw(ctx, world, clock) {
        const { ship } = world;
        world.orbitPoints().forEach((point, i) => {
            const frames = this.#sprites.charged[point.variant];
            place(ctx, frames[(Math.floor(clock * ORBIT_TURN) + i * 3) % ROCK_FRAMES], point.x, point.y);
        });
        if (ship.guard > 0 && Math.floor(ship.guard / BLINK) % 2 === 0) return;
        const [ox, oy] = place(ctx, this.#frame(ship), ship.x, ship.y);
        this.#jet(ctx, ox + NOZZLE.x - 1, oy + NOZZLE.y, ship, clock);
        if (world.holding) this.#sparks(ctx, ox, oy, world, clock);
        if (world.perks.shield) this.#bubble(ctx, ship.x, ship.y, clock);
        if (world.load > 0) {
            const color = world.full ? C.gold : C.field;
            this.#font.draw(ctx, world.full ? 'MAX' : String(world.load), ship.x, ship.y - world.orbitRadius - 12, { color, align: 'center' });
        }
    }

    #frame(ship) {
        const rise = ship.target.y - ship.y;
        if (rise < -ROLL) return this.#sprites.ship.climb;
        if (rise > ROLL) return this.#sprites.ship.dive;
        return this.#sprites.ship.level;
    }

    /** The jet: a white-hot root and a flickering tail, longer while the ship moves. */
    #jet(ctx, x, y, ship, clock) {
        const moving = Math.hypot(ship.target.x - ship.x, ship.target.y - ship.y) > 2;
        const reach = (moving ? 6 : 4) + (Math.floor(clock * 30) % 3);
        for (let i = 0; i < reach; i++) {
            const tone = FIRE[Math.max(1, 5 - Math.floor((i * 5) / reach))];
            dot(ctx, tone, x - i, y);
            if (i < reach - 3) {
                dot(ctx, FIRE[Math.max(1, 3 - i)], x - i, y - 1);
                dot(ctx, FIRE[Math.max(1, 3 - i)], x - i, y + 1);
            }
        }
    }

    /** While the magnet pulls, its tips spark and the field shimmers between them. */
    #sparks(ctx, ox, oy, world, clock) {
        const hot = Math.floor(clock * 16) % 2 === 0;
        for (const tip of TIPS) dot(ctx, hot ? C.white : C.field, ox + tip.x, oy + tip.y);
        const arc = Math.floor(clock * 20) % 5;
        dot(ctx, world.full ? C.gold : C.field, ox + TIPS[0].x + 1, oy + TIPS[0].y + 1 + arc);
    }

    /** The shield: a bubble that shimmers round the ship. */
    #bubble(ctx, x, y, clock) {
        ctx.strokeStyle = Math.floor(clock * 8) % 2 === 0 ? C.shield : C.white;
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(Math.round(x) + 0.5, Math.round(y) + 0.5, SHIELD_RADIUS, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
    }
}
