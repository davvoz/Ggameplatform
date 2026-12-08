import { Ev } from '../Events.js';
import { Enemy } from './Enemy.js';

/** how fast the train goes under it, in pixels per tick */
const SPEED = 5;
/** distances ahead of the screen where it shouts DUCK! */
const WARNINGS = [300, 20];

/**
 * A low road bridge over the line. The train rushes under it, so on screen it
 * sweeps from right to left at the train's speed: whoever stands taller than
 * the gap under its deck is knocked down, Nonna and soldiers alike. Crouch
 * under it, or be down in a flat wagon; up on a container there is no escape.
 * Its y is the underside of the deck. It is scenery: it cannot be shot.
 */
export class LowBridge extends Enemy {
    countsForArena = false;
    #warned = 0;
    #hit = { kind: 'crush', x: 0, y: 0, dirX: -1, byPlayer: false };

    get targetable() {
        return false;
    }

    think(world) {
        this.vx = -SPEED;
        this.vy = 0;
        const ahead = this.x - this.w / 2 - world.camera.right;
        if (this.#warned < WARNINGS.length && ahead < WARNINGS[this.#warned]) {
            this.#warned++;
            const pb = world.player.body;
            world.events.emit(Ev.TELEGRAPH, pb.x, pb.y, 0, 0, 'duck');
        }
        this.#sweep(world);
    }

    #sweep(world) {
        const pb = world.player.body;
        if (this.#under(pb)) world.player.hurt(world, 'bridge');
        for (const e of world.enemies) {
            if (!e.targetable || e.isBoss || e.flying || !this.#under(e)) continue;
            this.#hit.x = e.x;
            this.#hit.y = e.y - e.h;
            world.killEnemy(e, this.#hit);
        }
    }

    /** Overlaps the deck and stands taller than the gap under it. */
    #under(body) {
        return Math.abs(body.x - this.x) < (body.w + this.w) / 2 && body.y - body.h < this.y;
    }
}
