import { SHIP } from '../config/Tuning.js';
import { approach } from './math.js';

/** The player's ship: flies toward a target at one steady speed, however much it carries. */
export class Ship {
    hull = SHIP.hull;
    maxHull = SHIP.hull;
    /** px/s, raised by upgrades */
    speed = SHIP.speed;
    /** seconds of protection left after a hit */
    guard = 0;

    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.target = { x, y };
    }

    step(dt) {
        approach(this, this.target, this.speed * dt);
        this.guard = Math.max(0, this.guard - dt);
    }
}
