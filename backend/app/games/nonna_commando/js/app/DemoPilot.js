import { Btn } from '../sim/Buttons.js';

/** ticks ahead to guess where a leaping boss comes down */
const LANDING_LOOKAHEAD = 20;
/** how far to the side of a raining boss she stands */
const RAIN_CLEAR = 80;

/** A flying boss is shot from right under its belly, out of its gun's reach. */
function underBelly(dx) {
    if (Math.abs(dx) < 12) return 0;
    return dx > 0 ? 1 : -1;
}

/** Where a shot falling on her will land, or null if it will not land on her soon. */
function landingOn(s, b) {
    if (!s.active) return null;
    const t = ticksToFall(s, b.y - 14);
    if (t === null || t > 45) return null;
    const landX = s.x + s.vx * t;
    // shells go off where they land: clear the whole blast
    const reach = s.def.explode ? s.def.explode + 8 : 16;
    return Math.abs(landX - b.x) < reach ? landX : null;
}

/** A walking target standing on something higher than her, close enough to jump up next to it. */
function canClimbTo(b, target, dx) {
    return !target.flying && !target.isBoss && b.onGround && b.y - target.y > 16 && Math.abs(dx) < 90;
}

/** Ticks until a shot comes down to height y, following its gravity; null if it never does. */
function ticksToFall(s, y) {
    const dy = y - s.y;
    const g = s.def.gravity ?? 0;
    if (g <= 0) return s.vy >= 0.3 && dy >= 0 ? dy / s.vy : null;
    const disc = s.vy * s.vy + 2 * g * dy;
    if (disc < 0) return null;
    const t = (Math.sqrt(disc) - s.vy) / g;
    return t >= 0 ? t : null;
}

/** Free ground she has in a direction, up to the screen edge or a boss standing there. */
function roomTo(w, b, dir) {
    let wall = dir > 0 ? w.camera.right - 20 : w.camera.x + 20;
    const boss = w.boss;
    if (boss && !boss.flying && !boss.dead && (boss.x - b.x) * dir > 0) {
        const side = boss.x - dir * (boss.w / 2 + 10);
        wall = dir > 0 ? Math.min(wall, side) : Math.max(wall, side);
    }
    return (wall - b.x) * dir;
}

/** Gets out from under a boss coming down from a leap, as its shadow shows. */
function clearLanding(w, b) {
    const boss = w.boss;
    if (!boss || boss.flying || boss.dead || boss.onGround) return 0;
    const landX = boss.x + boss.vx * LANDING_LOOKAHEAD;
    if (Math.abs(landX - b.x) >= boss.w / 2 + 16) return 0;
    const away = b.x >= landX ? 1 : -1;
    return roomTo(w, b, away) > 10 ? away : -away;
}

/**
 * Reads the Supremo's warnings as a player does: a jump just before the low
 * laser (ThroneMech fires it at tick 56 of the attack), a crouch under the high
 * one, a crouch when it swoops low across the arena (from tick 30).
 */
function bossMoveDanger(w) {
    const boss = w.boss;
    if (boss?.state === 'swoop') return boss.t >= 26 ? 'high' : null;
    if (boss?.state !== 'laser' || !boss.laserY) return null;
    if (boss.laserY < 15) return boss.t >= 52 && boss.t <= 54 ? 'low' : null;
    return boss.t >= 48 && boss.t < 90 ? 'high' : null;
}

/** Out of the fan a hovering boss rains down: it is widest right under it. */
function outOfFan(dx) {
    if (Math.abs(dx) >= RAIN_CLEAR) return 0;
    return dx > 0 ? -1 : 1;
}

/** Never walks into a boss standing on the ground: touching it hurts. */
function keepOffBoss(w, b, move) {
    const boss = w.boss;
    if (!move || !boss || boss.flying || boss.dead) return move;
    const dx = boss.x - b.x;
    return Math.sign(dx) === move && Math.abs(dx) < boss.w / 2 + 16 ? 0 : move;
}

/** Bosses are fought from further away, and never from too close: out of reach of their stomps and charges. */
function bossDistance(boss, dx, facing) {
    if (boss.flying) return boss.state === 'rain' ? outOfFan(dx) : underBelly(dx);
    const toward = dx > 0 ? 1 : -1;
    if (Math.abs(dx) < 50 + boss.w / 2) return -toward;
    if (Math.abs(dx) < 110) return (dx > 0) === (facing > 0) ? 0 : toward;
    return toward;
}

/**
 * A player made of rules: it plays the attract mode behind the title screen,
 * and the tests use it to play whole runs. It reads the simulation (which a
 * human cannot) but presses the same buttons a human would, and it is
 * deterministic, so its runs can be replayed.
 *
 * skill: 0..1, how often it reacts to danger in time.
 */
export class DemoPilot {
    #skill;
    #tick = 0;
    #jumpHold = 0;
    #dropHold = 0;

    constructor(skill = 1) {
        this.#skill = skill;
    }

    /** @param {import('../sim/Simulation.js').Simulation} sim */
    buttons(sim) {
        this.#tick++;
        if (sim.phase !== 'play') return this.#tick % 20 === 0 ? Btn.FIRE : 0;
        const w = sim.world;
        const p = sim.player;
        const b = p.body;
        const target = this.#target(w, b);
        const react = this.#reacts();

        // movement: push right unless there is something to deal with
        let [move, bits] = target ? this.#engage(w, p, b, target) : [1, 0];
        move = this.#steer(w, b, react, move);
        if (move > 0) bits |= Btn.RIGHT;
        if (move < 0) bits |= Btn.LEFT;

        bits |= Btn.FIRE;
        if (target?.isBoss && this.#tick % 70 === 0 && p.bombs > 2) bits |= Btn.BOMB;

        // danger
        const danger = react ? bossMoveDanger(w) ?? this.#danger(w, b) : null;
        if (danger === 'low' && b.onGround) this.#jumpHold = 14;
        if (danger === 'high') bits |= Btn.DOWN;
        return this.#holds(bits, b);
    }

    /** A tied kid just ahead pulls her on; a shot falling on her pushes her aside. */
    #steer(w, b, react, move) {
        for (const h of w.hostages) {
            if (h.tied && h.x > b.x && h.x - b.x < 120) move = 1;
        }
        const dodge = react ? this.#sidestep(w, b) || clearLanding(w, b) : 0;
        return keepOffBoss(w, b, dodge || move);
    }

    /** Moves and aims at the target. @returns {[number, number]} move direction and buttons */
    #engage(w, p, b, target) {
        const dx = target.x - b.x;
        let move = this.#approach(w, p, b, target, dx);
        let bits = 0;
        const above = (b.y - b.h / 2) - (target.y - target.h / 2);
        const below = target.y - b.y;
        if (b.platform && below > 24 && this.#tick % 40 === 0) this.#dropHold = 2;
        // up on a ledge, out of her line of fire: jump up to it
        if (canClimbTo(b, target, dx) && this.#tick % 30 === 0) this.#jumpHold = 14;
        if (!b.onGround && below > 20 && Math.abs(dx) < 40) bits |= Btn.DOWN;
        if (above > 34 && Math.abs(dx) < 70) {
            bits |= Btn.UP;
            // closer to overhead than to the diagonal: stand still and shoot straight up
            move = Math.abs(dx) > above * 0.41 ? Math.sign(dx) : 0;
        } else if (!target.flying && b.onGround && move === 0 && (target.h < 22 || below > 6)) bits |= Btn.DOWN;
        return [move, bits];
    }

    /** Where to walk to keep the target at a good shooting distance. */
    #approach(w, p, b, target, dx) {
        if (p.state === 'respawn' && target.isBoss) return 0;
        if (target.isBoss) return bossDistance(target, dx, p.facing);
        // down in a pit (a flat wagon): go down after it, shots fly over its head
        if (!target.flying && b.onGround && !b.platform && target.y - b.y > 20 && Math.abs(dx) < 140) return Math.sign(dx);
        const toward = dx > 0 ? 1 : -1;
        if (Math.abs(dx) < 28 && target.x > w.camera.x + 60) return -toward;
        if (Math.abs(dx) < 70) return (dx > 0) === (p.facing > 0) ? 0 : toward;
        return toward;
    }

    /** Finishes held jumps and drops, and climbs over blocked steps. */
    #holds(bits, b) {
        if (this.#dropHold > 0) {
            this.#dropHold--;
            return (bits | Btn.DOWN | Btn.JUMP) & ~Btn.UP;
        }
        if (this.#jumpHold > 0) {
            this.#jumpHold--;
            bits |= Btn.JUMP;
            bits &= ~Btn.DOWN;
        }
        // climb over blocked steps
        if (b.blocked && b.onGround && this.#tick % 30 === 0) this.#jumpHold = 10;
        return bits;
    }

    #reacts() {
        if (this.#skill >= 1) return true;
        // deterministic pseudo random from the tick
        const h = Math.imul(this.#tick ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
        return (h % 1000) / 1000 < this.#skill;
    }

    /** Step out of the way of a shot falling on her. */
    #sidestep(w, b) {
        for (const s of w.enemyShots.items) {
            const landX = landingOn(s, b);
            if (landX === null) continue;
            const away = b.x >= landX ? 1 : -1;
            return roomTo(w, b, away) > 10 ? away : -away;
        }
        return 0;
    }

    #target(w, b) {
        let best = null;
        let bestD = Infinity;
        for (const e of w.enemies) {
            if (!e.targetable || e.x < w.camera.x - 10 || e.x > w.camera.right + 10) continue;
            const d = Math.abs(e.x - b.x) + Math.abs(e.y - b.y) * 0.5;
            if (d < bestD) {
                bestD = d;
                best = e;
            }
        }
        return best;
    }

    /** 'low' to jump, 'high' to crouch, null when nothing is coming. */
    #danger(w, b) {
        for (const s of w.enemyShots.items) {
            const d = shotDanger(s, b);
            if (d) return d;
        }
        for (const e of w.enemies) {
            if (e.targetable && runsAtHer(e, b)) return 'low';
        }
        return null;
    }
}

/** How to get past one shot, if it is coming at her. */
function shotDanger(s, b) {
    // a falling bomb goes off where it lands: jumping meets it, the sidestep clears it
    if (!s.active || (s.def.ground === 'explode' && s.vy > 0)) return null;
    const dx = s.x - b.x;
    const toward = (dx > 0 && s.vx < 0) || (dx < 0 && s.vx > 0) || Math.abs(dx) < 16;
    if (!toward || Math.abs(dx) > 70) return null;
    const height = b.y - s.y;
    if (s.kind === 'wave' || height < 12) return 'low';
    if (height < 30 && Math.abs(s.vy) < 0.8) return 'high';
    if (s.vy > 0.5 && Math.abs(dx) < 30) return 'low';
    return null;
}

/** A clown about to blow up next to her, or a vehicle rushing at her: jump. */
function runsAtHer(e, b) {
    const dx = e.x - b.x;
    if (e.type === 'clown') return Math.abs(dx) < 40;
    return e.isBoss && !e.flying && Math.abs(e.vx) > 1.8 && Math.sign(e.vx) === -Math.sign(dx) && Math.abs(dx) < 70 + e.w / 2;
}

