import { RAMPS } from '../config/Ramps.js';
import { barrelStep } from './art/enemies.js';
import { plateStep } from './art/nucleus.js';
import { dot, pivot, place } from './place.js';
import { TerrainView } from './TerrainView.js';

const FIRE = RAMPS.fire;
const PLASMA = RAMPS.plasma;
/** seconds a barrel takes to slide back after a shot, and how far it goes */
const RECOIL_TIME = 0.18;
const RECOIL = 2;
/** seconds before a shot when the muzzle starts to glow */
const WIND_UP = 0.45;
/** share of the way to a volley of the nucleus's plates when the ones about to fire start to glow */
const PLATE_TELL = 0.7;
/** seconds a hangar's hatch stands open around a drone */
const HATCH_OPEN = 0.45;
const PUPIL = '#1a0610';
/** tones of a tentacle, from the dome down to its tip */
const TENTACLE_TONES = [3, 3, 2, 2, 1];

/** how near the ship a mine's lamp starts to blink fast */
const MINE_NEAR = 50;
/** px/s the dashes of a lancer's warning run along its line */
const WARN_RUN = 40;

const clampUnit = (value) => Math.max(-1, Math.min(1, value));

/** Where a gun on its mount points, and how far back the last shot has pushed it. */
export function gunPose(enemy, mount, ship, turn = 0) {
    const x = enemy.x + mount.x;
    const y = enemy.y + mount.y;
    const angle = Math.atan2(ship.y - y, ship.x - x) + turn;
    const kick = Math.max(0, 1 - (enemy.age - enemy.shotAt) / RECOIL_TIME) * RECOIL;
    return { x, y, angle, kick, tipX: x + Math.cos(angle) * mount.length, tipY: y + Math.sin(angle) * mount.length };
}

/** A barrel on its pivot, pushed back along itself by the recoil. */
export function drawBarrel(ctx, barrels, pose) {
    const back = pose.kick;
    pivot(ctx, barrels[barrelStep(pose.angle)], pose.x - Math.cos(pose.angle) * back, pose.y - Math.sin(pose.angle) * back);
}

/** The glow at a muzzle as a shot gathers: a dot, then a throbbing cross. */
export function windUp(ctx, x, y, share, clock) {
    if (share <= 0) return;
    const hot = Math.floor(clock * 20) % 2 === 0;
    dot(ctx, hot ? PLASMA[4] : PLASMA[3], x, y);
    if (share < 0.5) return;
    const arm = hot ? PLASMA[2] : PLASMA[3];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(ctx, arm, x + dx, y + dy);
}

/**
 * A jet flame pointing right from a nozzle, flickering: white at the root,
 * cooling to red; a thick one has a dimmer sheath above and below.
 */
export function jet(ctx, x, y, length, clock, salt = 0, thick = 1) {
    const flicker = Math.floor(clock * 24 + salt) % 3;
    const reach = length + flicker - 1;
    for (let i = 0; i < reach; i++) {
        const heat = 5 - Math.floor((i * 5) / Math.max(1, reach));
        dot(ctx, FIRE[Math.max(1, heat)], x + i, y);
        if (thick > 1 && i < reach * 0.7) {
            dot(ctx, FIRE[Math.max(1, heat - 2)], x + i, y - 1);
            dot(ctx, FIRE[Math.max(1, heat - 2)], x + i, y + 1);
        }
    }
}

/** The small enemies, each with its own life: eyes that follow the ship, tentacles, guns. */
export class EnemyView {
    #sprites;

    constructor(sprites) {
        this.#sprites = sprites;
    }

    draw(ctx, enemy, world, clock) {
        const art = this.#sprites.enemies[enemy.kind];
        DRAW[enemy.kind](ctx, enemy, { art, world, clock, sprites: this.#sprites });
    }
}

/** A ground enemy stands on the same whole pixel of the ground as the picture of the ground. */
const onGround = (enemy, world) => ({ x: enemy.anchor - TerrainView.offset(world.terrain), y: enemy.y, age: enemy.age, shotAt: enemy.shotAt });

const body = (art, enemy, cracked = false) => {
    if (enemy.flash > 0) return art.flash;
    return cracked ? art.cracked : art.body;
};

const DRAW = {
    /** It bobs, its jet flickers, its eye follows the ship. */
    drone(ctx, enemy, { art, world, clock }) {
        const bob = Math.sin(enemy.age * 6 + enemy.phase) > 0 ? 0 : 1;
        const [ox, oy] = place(ctx, body(art, enemy), enemy.x, enemy.y + bob);
        jet(ctx, ox + art.jet.x + 1, oy + art.jet.y, 2, clock, enemy.phase);
        const dx = clampUnit(Math.round((world.ship.x - enemy.x) / 30));
        const dy = clampUnit(Math.round((world.ship.y - enemy.y) / 24));
        dot(ctx, PUPIL, ox + art.eye.x + dx, oy + art.eye.y + dy, 2, 2);
        dot(ctx, PLASMA[2], ox + art.eye.x + dx, oy + art.eye.y + dy);
    },
    /** The dome swims, the tentacles trail and wave behind it. */
    waver(ctx, enemy, { art }) {
        const { y: top, xs } = art.tentacles;
        const left = Math.round(enemy.x - art.body.width / 2) + 1;
        const start = Math.round(enemy.y - art.body.height / 2) + 1 + top - 1;
        xs.forEach((x, i) => {
            for (let k = 1; k <= 5; k++) {
                const sway = Math.round(Math.sin(enemy.age * 7 + k * 0.8 + i * 1.3) * (k / 5) * 1.6);
                dot(ctx, RAMPS.waver[TENTACLE_TONES[k - 1]], left + x + sway + Math.round(k / 2), start + k);
            }
        });
        place(ctx, body(art, enemy), enemy.x, enemy.y);
    },
    /** Its barrel tracks the ship, glows before a shot and kicks back after it. */
    gunner(ctx, enemy, { art, world, clock, sprites }) {
        place(ctx, body(art, enemy), enemy.x, enemy.y);
        const pose = gunPose(enemy, enemy.mount, world.ship);
        drawBarrel(ctx, sprites.gunnerBarrels, pose);
        const atPost = enemy.x <= world.width * enemy.def.hold + 0.5 && enemy.age < enemy.def.stay;
        if (atPost) windUp(ctx, pose.tipX, pose.tipY, 1 - enemy.reload / WIND_UP, clock);
    },
    /** On its pad, its barrel tracks the ship; it glows before a shot only when it can see the ship. */
    turret(ctx, enemy, { world, clock, sprites }) {
        const at = onGround(enemy, world);
        const art = sprites.ground.turret;
        place(ctx, enemy.flash > 0 ? art.flash[enemy.side] : art[enemy.side], at.x, at.y);
        const pose = gunPose(at, enemy.mount, world.ship);
        drawBarrel(ctx, sprites.turretBarrels, pose);
        if (enemy.reload < WIND_UP && world.inSight(enemy)) windUp(ctx, pose.tipX, pose.tipY, 1 - enemy.reload / WIND_UP, clock);
    },
    /** Its hatch slides open just before a drone comes out, and shuts after it. */
    hangar(ctx, enemy, { world, sprites }) {
        const at = onGround(enemy, world);
        const art = sprites.ground.hangar;
        const open = enemy.reload < HATCH_OPEN || enemy.age - enemy.shotAt < HATCH_OPEN;
        const look = open ? art.open : art.shut;
        place(ctx, enemy.flash > 0 ? art.flash[enemy.side] : look[enemy.side], at.x, at.y);
    },
    /** It faces out of its ring; the two nearest the ship glow at their middle before they fire. */
    plate(ctx, enemy, { art, world, clock }) {
        const step = plateStep(enemy.angle);
        place(ctx, enemy.flash > 0 ? art.flash[step] : art.frames[step], enemy.x, enemy.y);
        const { owner } = enemy;
        if (owner.mode !== 'fight' || owner.phase !== 0 || owner.ready < PLATE_TELL) return;
        if (!owner.firingPlates(world.ship).includes(enemy)) return;
        const pose = gunPose(enemy, enemy.def.mount, world.ship);
        windUp(ctx, pose.tipX, pose.tipY, (owner.ready - PLATE_TELL) / (1 - PLATE_TELL), clock);
    },
    /** Its lamp blinks, faster as it nears the ship. */
    mine(ctx, enemy, { art, world }) {
        const [ox, oy] = place(ctx, body(art, enemy), enemy.x, enemy.y);
        const near = Math.hypot(world.ship.x - enemy.x, world.ship.y - enemy.y) < MINE_NEAR;
        const lit = Math.floor(enemy.age * (near ? 10 : 3)) % 2 === 0;
        dot(ctx, lit ? PLASMA[4] : PLASMA[1], ox + art.lamp.x, oy + art.lamp.y, 2, 2);
    },
    /** While it aims, a dashed red line runs along its way across the screen. */
    lancer(ctx, enemy, { art, clock }) {
        if (enemy.mode === 'warn') {
            const y = Math.round(enemy.y);
            const run = Math.floor(clock * WARN_RUN);
            ctx.fillStyle = Math.floor(clock * 12) % 2 === 0 ? PLASMA[2] : PLASMA[1];
            for (let x = Math.round(enemy.x) - enemy.radius; x > 0; x -= 1) if ((x + run) % 6 < 3) ctx.fillRect(x, y, 1, 1);
        }
        const shake = enemy.mode === 'warn' ? (Math.floor(enemy.modeAge * 30) % 2) : 0;
        const [ox, oy] = place(ctx, body(art, enemy), enemy.x + shake, enemy.y);
        jet(ctx, ox + art.jet.x + 1, oy + art.jet.y, enemy.mode === 'dash' ? 9 : 3, clock, enemy.phase);
    },
    /** It wobbles as it swims. */
    splitter(ctx, enemy, { art }) {
        const wobble = Math.sin(enemy.age * 5) > 0 ? 0 : 1;
        place(ctx, body(art, enemy), enemy.x, enemy.y + wobble);
    },
    mite(ctx, enemy, { art }) {
        place(ctx, body(art, enemy), enemy.x, enemy.y);
    },
    /** Twin jets; past half its armour it shows cracks and embers. */
    tank(ctx, enemy, { art, clock }) {
        const cracked = enemy.hp <= enemy.def.hp / 2;
        const [ox, oy] = place(ctx, body(art, enemy, cracked), enemy.x, enemy.y);
        art.jets.forEach((at, i) => jet(ctx, ox + at.x + 1, oy + at.y, 3, clock, i));
    },
};
