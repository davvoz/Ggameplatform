import { Physics } from '../config/Tuning.js';

/**
 * Anything that stands, walks and falls: x is the centre, y the feet.
 * Movement is plain integration in fixed ticks, so it is the same on every
 * device.
 */
export class Body {
    x = 0;
    y = 0;
    vx = 0;
    vy = 0;
    w = 10;
    h = 10;
    onGround = false;
    /** @type {import('./Terrain.js').Platform | null} */
    platform = null;
    /** ticks during which platforms are ignored (dropping through) */
    dropTicks = 0;
    /** true when a blocker stopped the horizontal move this tick */
    blocked = false;
    /** the blocker that did */
    blockedBy = null;

    get left() { return this.x - this.w / 2; }
    get top() { return this.y - this.h; }
    get cy() { return this.y - this.h / 2; }
}

/**
 * Move a body for one tick against terrain and blockers.
 *
 * @param {Body} body
 * @param {import('./Terrain.js').Terrain} terrain
 * @param {{x: number, y: number, w: number, h: number, active: boolean, only?: number}[]} blockers solid boxes;
 *   `only` (-1 or 1) makes one stop moves in that direction alone
 * @param {number} [gravity]
 * @param {number} [maxFall]
 * @returns {boolean} true if it landed this tick
 */
export function moveBody(body, terrain, blockers, gravity = Physics.gravity, maxFall = Physics.maxFall) {
    const halfW = body.w / 2;
    body.blocked = false;
    body.blockedBy = null;
    if (body.vx !== 0) moveAcross(body, blockers, halfW);
    if (body.dropTicks > 0) body.dropTicks--;
    if (body.onGround && followSurface(body, terrain, halfW)) return false;
    return fall(body, terrain, halfW, gravity, maxFall);
}

/** Horizontal step: the first blocker in the way stops it flush against its side. */
function moveAcross(body, blockers, halfW) {
    body.x += body.vx;
    for (const b of blockers) {
        if (!stops(b, body, halfW)) continue;
        body.x = body.vx > 0 ? b.x - halfW : b.x + b.w + halfW;
        body.blocked = true;
        body.blockedBy = b;
        body.vx = 0;
    }
}

/** Whether blocker b overlaps the body and stands against its move; a one-way wall only stops moves in its direction. */
function stops(b, body, halfW) {
    if (!b.active) return false;
    if (b.only && b.only !== Math.sign(body.vx)) return false;
    if (body.y <= b.y || body.y - body.h >= b.y + b.h) return false;
    return body.x + halfW > b.x && body.x - halfW < b.x + b.w;
}

/** Walking: sticks to the platform or the ground. False when it walked off and starts falling. */
function followSurface(body, terrain, halfW) {
    if (body.platform) {
        if (terrain.stillOn(body.platform, body.x, halfW)) {
            body.y = body.platform.y;
            return true;
        }
        body.platform = null;
        body.onGround = false;
        return false;
    }
    const gy = terrain.groundY(body.x);
    if (gy - body.y <= 6) {
        body.y = gy;
        return true;
    }
    body.onGround = false;
    return false;
}

/** Airborne: gravity, then landing on a platform it crossed or on the ground. True if it landed. */
function fall(body, terrain, halfW, gravity, maxFall) {
    const prevY = body.y;
    body.vy = Math.min(body.vy + gravity, maxFall);
    body.y += body.vy;
    if (body.vy < 0) return false;

    if (body.dropTicks === 0) {
        const p = terrain.platformCrossed(body.x, halfW, prevY, body.y);
        if (p) {
            body.y = p.y;
            body.vy = 0;
            body.onGround = true;
            body.platform = p;
            return true;
        }
    }
    const gy = terrain.groundY(body.x);
    if (body.y >= gy) {
        body.y = gy;
        body.vy = 0;
        body.onGround = true;
        body.platform = null;
        return true;
    }
    return false;
}
