import { C } from '../config/Palette.js';
import { RAMPS } from '../config/Ramps.js';
import { VIEW_H } from '../config/Tuning.js';
import { ROCK_FRAMES } from './art/rocks.js';
import { BossView } from './BossView.js';
import { EnemyView } from './EnemyView.js';
import { dot, frameOf, place } from './place.js';
import { ShipView } from './ShipView.js';
import { TerrainView } from './TerrainView.js';

const TRAIL = 0.025;
const FIELD_DASHES = 16;
/** a drifting rock turns one step every this many pixels it travels */
const ROLL_STEP = 5;
/** a thrown rock spins this many steps a second */
const VOLLEY_SPIN = 24;

/** The trail of a thrown rock tells what it can do. */
const trailOf = (rock) => {
    if (rock.pierce) return { color: C.flame, length: TRAIL * 2 };
    if (rock.homing) return { color: C.waver, length: TRAIL * 1.5 };
    return { color: C.field, length: TRAIL };
};

/** Draws the run: the ground, rocks, magnet field, the fork, enemies and bosses, shots and the ship. */
export class WorldView {
    #sprites;
    #enemies;
    #bosses;
    #ship;
    #terrain;

    /** @param {{sprites: import('./Sprites.js').Sprites, font: import('./Font.js').Font, effects: import('./Effects.js').Effects}} app */
    constructor({ sprites, font, effects }) {
        this.#sprites = sprites;
        this.#enemies = new EnemyView(sprites);
        this.#bosses = new BossView(sprites, effects);
        this.#ship = new ShipView({ sprites, font });
        this.#terrain = new TerrainView(sprites);
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {import('../sim/World.js').World} world
     * @param {number} clock seconds, for animation even when the world stands still
     */
    draw(ctx, world, clock) {
        this.#terrain.draw(ctx, world, clock);
        this.#terrain.drawFork(ctx, world, clock);
        if (world.holding) this.#field(ctx, world, clock);
        for (const rock of world.rocks) {
            const frames = this.#sprites.rocks[rock.variant];
            place(ctx, frames[Math.floor(Math.abs(rock.x + rock.variant * 37) / ROLL_STEP) % ROCK_FRAMES], rock.x, rock.y);
        }
        this.#capsules(ctx, world, clock);
        const alive = world.enemies.filter((enemy) => !enemy.dead);
        for (const boss of alive.filter((enemy) => enemy.def.boss)) this.#bosses.draw(ctx, boss, world, clock);
        for (const enemy of alive.filter((one) => !one.def.boss)) this.#enemies.draw(ctx, enemy, world, clock);
        this.#volleys(ctx, world, clock);
        this.#shots(ctx, world, clock);
        if (world.state !== 'dead') this.#ship.draw(ctx, world, clock);
        if (world.perks.has('slow')) this.#slowTint(ctx, world, clock);
    }

    /** Capsules bob and blink, so they never pass for a rock. */
    #capsules(ctx, world, clock) {
        for (const [i, capsule] of world.capsules.entries()) {
            const art = this.#sprites.perks[capsule.kind];
            const lit = Math.floor(clock * 6 + i) % 4 === 0;
            const bob = Math.round(Math.sin(clock * 4 + i) * 1.5);
            place(ctx, lit ? art.lit : art.capsule, capsule.x, capsule.y + bob);
        }
    }

    /** Slow motion: the screen turns a cold blue, with lines that drift down. */
    #slowTint(ctx, world, clock) {
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = C.slow;
        ctx.fillRect(0, 0, world.width, VIEW_H);
        ctx.globalAlpha = 0.08;
        const drift = Math.floor(clock * 12) % 6;
        for (let y = drift; y < VIEW_H; y += 6) ctx.fillRect(0, y, world.width, 1);
        ctx.globalAlpha = 1;
    }

    /** The pull: a turning dashed ring and a line to every rock in its grip. */
    #field(ctx, world, clock) {
        const { x, y } = world.ship;
        ctx.strokeStyle = world.full ? C.gold : C.field;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        for (const rock of [...world.rocks, ...world.capsules].filter((one) => one.pulled)) {
            ctx.moveTo(Math.round(x) + 0.5, Math.round(y) + 0.5);
            ctx.lineTo(Math.round(rock.x) + 0.5, Math.round(rock.y) + 0.5);
        }
        ctx.stroke();
        ctx.globalAlpha = 0.6;
        const mega = world.perks.has('magnet');
        ctx.fillStyle = (world.full && C.gold) || (mega && C.field) || C.fieldDim;
        const turn = -clock * 1.5;
        const range = world.magnetRange;
        const dashes = mega ? FIELD_DASHES * 2 : FIELD_DASHES;
        for (let i = 0; i < dashes; i++) {
            const angle = turn + (i / dashes) * Math.PI * 2;
            ctx.fillRect(Math.round(x + Math.cos(angle) * range), Math.round(y + Math.sin(angle) * range), 2, 2);
        }
        ctx.globalAlpha = 1;
    }

    /** Thrown rocks spin fast, with a streak behind that tells their perk. */
    #volleys(ctx, world, clock) {
        ctx.globalAlpha = 0.6;
        for (const rock of world.volleys) {
            const { color, length } = trailOf(rock);
            ctx.strokeStyle = color;
            ctx.beginPath();
            ctx.moveTo(Math.round(rock.x) + 0.5, Math.round(rock.y) + 0.5);
            ctx.lineTo(Math.round(rock.x - rock.vx * length) + 0.5, Math.round(rock.y - rock.vy * length) + 0.5);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
        for (const rock of world.volleys) {
            const frames = this.#sprites.charged[rock.variant];
            place(ctx, frames[(Math.floor(clock * VOLLEY_SPIN) + rock.id) % ROCK_FRAMES], rock.x, rock.y);
        }
    }

    /** Enemy plasma: a throbbing ball with a short dim wake. */
    #shots(ctx, world, clock) {
        const frame = frameOf(this.#sprites.plasma, clock, 12);
        for (const shot of world.shots) {
            dot(ctx, RAMPS.plasma[1], shot.x - shot.vx * 0.04, shot.y - shot.vy * 0.04);
            dot(ctx, RAMPS.plasma[0], shot.x - shot.vx * 0.07, shot.y - shot.vy * 0.07);
            place(ctx, frame, shot.x, shot.y);
        }
    }
}
