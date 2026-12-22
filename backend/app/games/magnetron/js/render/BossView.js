import { RAMPS } from '../config/Ramps.js';
import { drawBarrel, gunPose, jet, windUp } from './EnemyView.js';
import { dot, pivot, place } from './place.js';
import { tint } from './pixels.js';
import { NucleusView } from './NucleusView.js';
import { TerrainView } from './TerrainView.js';

const PLASMA = RAMPS.plasma;
/** share of the way to its next attack when a boss starts to give it away */
const TELL = 0.72;
/** seconds a hive's maws stay wide after a brood */
const MAW_OPEN = 0.4;
/** smoke from a boss past half its strength, puffs a second; more when it is nearly gone */
const SMOKE_RATE = 5;
const BADLY_HURT = 0.25;
/** the ram's engines, from its centre */
const RAM_JETS = [{ x: 20, y: -6 }, { x: 20, y: 4 }];
const RAM_EYE = { x: -2, y: -1, w: 7, h: 2 };
const GHOSTS = 3;
const GHOST_GAP = 9;
/** the tempest's vanes: dots out from its rim, each further round than the last */
const VANE = { length: 7, from: 13, step: 1.6, curl: 0.28 };
/** sparks of the red glow round an enraged boss */
const RAGE_SPARKS = 10;
/** the bastion's treads in its picture: the top and bottom rows, the first and last column, and the step of the cleats */
const TREAD = { top: 21, bottom: 27, from: 3, to: 36, step: 4 };

/**
 * The bosses come alive in the open: the warden's three barrels turn on one
 * mount and each shot leaves its own muzzle; the hive's maws open before a
 * brood; the ram shakes and glows before it charges and leaves ghosts behind;
 * the nucleus has a view of its own (see NucleusView).
 * A boss past half its strength smokes; nearly gone, it also burns.
 */
export class BossView {
    #sprites;
    #effects;
    #ghost;
    #nucleus;
    #lastPuff = 0;

    constructor(sprites, effects) {
        this.#sprites = sprites;
        this.#effects = effects;
        this.#ghost = tint(sprites.bosses.ram.body, RAMPS.ram[3]);
        this.#nucleus = new NucleusView(sprites.bosses.nucleus);
    }

    draw(ctx, boss, world, clock) {
        const art = this.#sprites.bosses[boss.kind];
        const image = boss.flash > 0 ? art.flash : art.body;
        if (boss.kind === 'warden') this.#warden(ctx, boss, art, image, world, clock);
        else if (boss.kind === 'hive') this.#hive(ctx, boss, art, image, clock);
        else if (boss.kind === 'bastion') this.#bastion(ctx, boss, art, image, world, clock);
        else if (boss.kind === 'nucleus') this.#nucleus.draw(ctx, boss, world, clock);
        else if (boss.kind === 'tempest') BossView.#tempest(ctx, boss, image, clock);
        else if (boss.kind === 'ram') this.#ram(ctx, boss, image, clock);
        else this.#gunship(ctx, boss, art, image, world, clock);
        if (boss.enraged) BossView.#rage(ctx, boss, clock);
        this.#wounds(ctx, boss, clock);
    }

    #warden(ctx, boss, art, image, world, clock) {
        place(ctx, image, boss.x, boss.y);
        const { mounts, eye, shots, spread } = boss.def;
        const telling = boss.mode === 'fight' && boss.ready > TELL;
        for (let i = 0; i < shots; i++) {
            const pose = gunPose(boss, mounts[i], world.ship, (i - (shots - 1) / 2) * spread);
            drawBarrel(ctx, art.barrels, pose);
            pivot(ctx, art.hub, pose.x, pose.y);
            if (telling) windUp(ctx, pose.tipX, pose.tipY, (boss.ready - TELL) / (1 - TELL), clock);
        }
        const dx = Math.max(-2, Math.min(2, Math.round((world.ship.x - boss.x) / 25)));
        const dy = Math.max(-1, Math.min(1, Math.round((world.ship.y - boss.y) / 30)));
        const x = Math.round(boss.x) + eye.x + dx - 1;
        const y = Math.round(boss.y) + eye.y + dy - 1;
        dot(ctx, telling ? PLASMA[3] : PLASMA[2], x, y, 3, 3);
        dot(ctx, PLASMA[0], x + 1, y + 1);
    }

    /** On the ground: two cannons track the ship from its roof, and glow together before they fire. */
    #bastion(ctx, boss, art, image, world, clock) {
        const at = { x: boss.anchor - TerrainView.offset(world.terrain), y: boss.y, age: boss.age, shotAt: boss.shotAt };
        if (boss.mode === 'enter') at.x = boss.x;
        const [left, top] = place(ctx, image, at.x, at.y);
        if (boss.mode !== 'enter') BossView.#treads(ctx, left, top, Math.floor(world.terrain.scrolled));
        const telling = boss.mode === 'fight' && boss.ready > TELL;
        for (const mount of boss.def.mounts) {
            const pose = gunPose(at, mount, world.ship);
            drawBarrel(ctx, art.barrels, pose);
            pivot(ctx, art.hub, pose.x, pose.y);
            if (telling) windUp(ctx, pose.tipX, pose.tipY, (boss.ready - TELL) / (1 - TELL), clock);
        }
    }

    /**
     * Its treads roll as it drives against the scrolling ground: the cleats
     * underneath go back with the ground, the ones on top run forward.
     */
    static #treads(ctx, left, top, roll) {
        const { step } = TREAD;
        for (let x = TREAD.from; x <= TREAD.to; x++) {
            if ((x + roll) % step === 0) dot(ctx, RAMPS.metal[3], left + x, top + TREAD.bottom);
            if ((((x - roll) % step) + step) % step === 0) dot(ctx, RAMPS.metal[4], left + x, top + TREAD.top);
        }
    }

    #hive(ctx, boss, art, image, clock) {
        const swell = Math.sin(boss.age * 2.4) > 0 ? 0 : 1;
        place(ctx, image, boss.x, boss.y + swell);
        const wide = boss.age - boss.shotAt < MAW_OPEN;
        const opening = boss.mode === 'fight' && boss.ready > TELL;
        if (!wide && !opening) return;
        const maw = wide ? art.maw.open : art.maw.half;
        for (const { x, y } of boss.def.maws) {
            pivot(ctx, maw, boss.x + x, boss.y + y + swell);
            if (opening && Math.floor(clock * 10) % 2 === 0) dot(ctx, RAMPS.drone[4], boss.x + x, boss.y + y + swell);
        }
    }

    #ram(ctx, boss, image, clock) {
        const warn = boss.mode === 'warn';
        const charging = boss.mode === 'charge';
        if (charging) {
            for (let k = GHOSTS; k >= 1; k--) {
                ctx.globalAlpha = 0.45 / k;
                place(ctx, this.#ghost, boss.x + k * GHOST_GAP, boss.y);
            }
            ctx.globalAlpha = 1;
        }
        const shake = warn ? (Math.floor(boss.modeAge * 30) % 2) * 2 - 1 : 0;
        const x = boss.x + shake;
        let flame = 2;
        if (warn) flame = 2 + Math.round(boss.modeAge * 6);
        if (charging) flame = 14;
        RAM_JETS.forEach((at, i) => jet(ctx, Math.round(x) + at.x, Math.round(boss.y) + at.y, flame, clock, i, 3));
        place(ctx, image, x, boss.y);
        if (warn && Math.floor(clock * 14) % 2 === 0) {
            dot(ctx, PLASMA[4], Math.round(x) + RAM_EYE.x, Math.round(boss.y) + RAM_EYE.y, RAM_EYE.w, RAM_EYE.h);
        }
    }

    /** Three vanes of storm turn round its eye, faster as a spiral nears and while it fires. */
    static #tempest(ctx, boss, image, clock) {
        const firing = boss.age - boss.shotAt < 0.2;
        const turn = boss.spin + clock * (firing || boss.ready > TELL ? 5 : 1.6);
        const { arms } = boss.def.spiral;
        for (let arm = 0; arm < arms; arm++) {
            for (let k = 0; k < VANE.length; k++) {
                const angle = turn + (arm / arms) * Math.PI * 2 + k * VANE.curl;
                const r = VANE.from + k * VANE.step;
                const tone = RAMPS.tempest[Math.max(1, 5 - Math.floor(k / 2))];
                dot(ctx, tone, boss.x + Math.cos(angle) * r, boss.y + Math.sin(angle) * r, 2, 2);
            }
        }
        place(ctx, image, boss.x, boss.y);
        if (boss.mode === 'fight' && boss.ready > TELL) windUp(ctx, Math.round(boss.x), Math.round(boss.y), (boss.ready - TELL) / (1 - TELL), clock);
    }

    /**
     * The sentry, the minelayer and the forge: a gun on a mount that tracks
     * the ship and glows before an attack; the minelayer's bay and the forge's
     * mouth glow too; the forge's chimneys smoke.
     */
    #gunship(ctx, boss, art, image, world, clock) {
        const hot = boss.kind === 'forge' && boss.mode === 'fight' && boss.ready > TELL;
        const [left, top] = place(ctx, hot && boss.flash <= 0 ? art.hot : image, boss.x, boss.y);
        if (boss.kind === 'minelayer') {
            for (const [i, y] of [[0, 9], [1, 19]]) jet(ctx, left + 43, top + y + 1, 3, clock, i, 2);
        }
        if (boss.kind === 'forge' && Math.floor(clock * 4) !== this.#lastPuff) {
            this.#lastPuff = Math.floor(clock * 4);
            this.#effects.puff(left + 31 + Math.random() * 10, top - 2);
        }
        const telling = boss.mode === 'fight' && boss.ready > TELL;
        const pose = gunPose(boss, boss.def.mount, world.ship);
        drawBarrel(ctx, art.barrels, pose);
        pivot(ctx, art.hub, pose.x, pose.y);
        if (telling) windUp(ctx, pose.tipX, pose.tipY, (boss.ready - TELL) / (1 - TELL), clock);
        if (boss.def.bay && telling && Math.floor(clock * 10) % 2 === 0) {
            dot(ctx, PLASMA[4], Math.round(boss.x + boss.def.bay.x), Math.round(boss.y + boss.def.bay.y) - 3, 2, 6);
        }
    }

    /** A boss left alone in its group: a red glow throbs round it. */
    static #rage(ctx, boss, clock) {
        if (Math.floor(clock * 6) % 2 !== 0) return;
        const r = boss.radius + 3;
        for (let i = 0; i < RAGE_SPARKS; i++) {
            const angle = clock * 2 + (i / RAGE_SPARKS) * Math.PI * 2;
            dot(ctx, PLASMA[2], boss.x + Math.cos(angle) * r, boss.y + Math.sin(angle) * r);
        }
    }

    /** Smoke past half its strength; sparks and embers when nearly gone. */
    #wounds(ctx, boss, clock) {
        if (boss.share > 0.5 || boss.dead) return;
        const tick = Math.floor(clock * SMOKE_RATE * (boss.share < BADLY_HURT ? 2 : 1));
        if (tick !== this.#lastPuff) {
            this.#lastPuff = tick;
            const spread = boss.radius * 0.8;
            this.#effects.puff(boss.x + (Math.random() - 0.5) * spread * 2, boss.y + (Math.random() - 0.5) * spread * 2);
        }
        if (boss.share >= BADLY_HURT) return;
        for (let i = 0; i < 3; i++) {
            const angle = clock * 3 + i * 2.1;
            dot(ctx, RAMPS.fire[3 + (Math.floor(clock * 12 + i) % 2)], boss.x + Math.cos(angle) * boss.radius * 0.6, boss.y + Math.sin(angle * 1.3) * boss.radius * 0.6);
        }
    }
}
