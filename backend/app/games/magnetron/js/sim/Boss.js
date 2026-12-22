import { BOSS, BOSSES } from '../config/Bosses.js';
import { VIEW_H } from '../config/Tuning.js';
import { approach } from './math.js';
import { bossPower } from './threat.js';

/** room it keeps from the left edge at the end of a charge */
const CHARGE_STOP = 6;
/** a drone is never born closer than this to the top or the bottom */
const EDGE = 10;

/** What each boss does when its attack timer runs out. */
const ATTACKS = {
    /** A fan of shots aimed at the ship. */
    fan(boss, world) {
        const { shots, spread } = boss.def;
        for (let i = 0; i < shots; i++) world.enemyFire(boss, (i - (shots - 1) / 2) * spread, boss.def.mounts[i]);
    },
    /** A drone out of each maw, and one shot from the middle one. */
    brood(boss, world) {
        for (const maw of boss.def.maws) {
            const y = Math.min(VIEW_H - EDGE, Math.max(EDGE, boss.y + maw.y));
            world.addEnemy('drone', boss.x + maw.x, y);
        }
        world.enemyFire(boss);
    },
    /** Each cannon fires at the ship; every few attacks each fires a fan of three. */
    cannons(boss, world) {
        boss.salvos += 1;
        const { mounts, salvo, spread } = boss.def;
        const turns = boss.salvos % salvo === 0 ? [-spread, 0, spread] : [0];
        for (const mount of mounts) for (const turn of turns) world.enemyFire(boss, turn, mount);
    },
    /** It stops, blinks and takes aim; then it charges (see the modes). */
    charge(boss) {
        boss.mode = 'warn';
        boss.modeAge = 0;
    },
    /** A spiral: shots from round its eye, one from each arm at a time, the arms turning. */
    spiral(boss) {
        const { shots, gap, arms, turn, reach } = boss.def.spiral;
        const start = boss.spin;
        boss.spin += turn * shots * 0.5;
        boss.queue(shots, gap, (world, i) => {
            const angles = Array.from({ length: arms }, (_, arm) => start + i * turn + (arm / arms) * Math.PI * 2);
            world.enemySpray(boss, angles, reach);
        });
    },
    /** A short burst of shots aimed at the ship. */
    burst(boss) {
        const { shots, gap } = boss.def.burst;
        boss.queue(shots, gap, (world) => world.enemyFire(boss));
    },
    /** Mines out of the bay; every few times a fan of three from the gun too. */
    lay(boss, world) {
        boss.salvos += 1;
        sow(boss, world);
        if (boss.salvos % boss.def.fanEvery === 0) fan(boss, world, 3, boss.def.fan);
    },
    /** The forge: a spiral, then mines, then a wide fan, over and over. */
    forge(boss, world) {
        boss.salvos += 1;
        const turn = boss.salvos % 3;
        if (turn === 1) ATTACKS.spiral(boss, world);
        else if (turn === 2) sow(boss, world);
        else fan(boss, world, boss.def.shots, boss.def.fan);
    },
};

/** Mines out of a boss's bay, spread up and down. */
function sow(boss, world) {
    const { mines, spread, bay } = boss.def;
    for (let i = 0; i < mines; i++) {
        const y = boss.y + bay.y + (i - (mines - 1) / 2) * spread;
        world.addEnemy('mine', boss.x + bay.x, Math.min(VIEW_H - EDGE, Math.max(EDGE, y)));
    }
    boss.shotAt = boss.age;
}

/** A fan of shots aimed at the ship, `spread` radians apart. */
function fan(boss, world, shots, spread) {
    for (let i = 0; i < shots; i++) world.enemyFire(boss, (i - (shots - 1) / 2) * spread);
}

/**
 * A big enemy that stands on the right, sways, attacks on a timer, and does
 * not leave until it is shot down. It moves like the enemies do and is hit
 * like them, so the world keeps it in its list of enemies.
 *
 * A ground boss (the bastion) rides the ground in, then drives against it to
 * keep its post while the ground goes on scrolling.
 *
 * Modes: enter, fight; the ram also warn, charge, back.
 *
 * In a group of bosses each keeps to its lane; one left alone is enraged.
 * Some attacks go on a while, a shot at a time (see queue).
 */
export class Boss {
    age = 0;
    flash = 0;
    /** its age when it last fired, for the recoil and the muzzle flash */
    shotAt = -Infinity;
    mode = 'enter';
    modeAge = 0;
    /** attacks so far, for the bastion's salvos */
    salvos = 0;
    /** the terrain column a ground boss stands on */
    anchor = 0;
    /** @type {{hold: number, middle: number, sway: number, phase: number} | null} where it fights in a group */
    lane = null;
    /** where a spiral starts, radians */
    spin = 0;
    /** seconds to the next attack */
    #reload;
    /** how much more often than listed it attacks */
    #rage = 1;
    /** @type {{left: number, gap: number, timer: number, index: number, fire: Function} | null} an attack still firing */
    #queued = null;

    /**
     * @param {keyof BOSSES} kind
     * @param {number} level how deep in the run it comes: 0 at the first stage
     * @param {import('./threat.js').BossPower} [power] how tough and quick: by its level unless given
     */
    constructor(kind, x, y, level = 0, power = bossPower(level)) {
        this.kind = kind;
        this.def = BOSSES[kind];
        this.x = x;
        this.y = y;
        this.level = level;
        this.power = power;
        this.maxHp = Math.round(this.def.hp * power.hp);
        this.hp = this.maxHp;
        this.speed = this.def.speed;
        this.#reload = this.#every;
    }

    get #every() {
        return this.def.every / this.power.pace / this.#rage;
    }

    get enraged() {
        return this.#rage > 1;
    }

    /** Left alone in its group: it attacks more often from now on. */
    enrage() {
        this.#rage = BOSS.enrage;
    }

    /** An attack that goes on: `fire(world, i)` for i = 0 .. count - 1, `gap` seconds apart, the first at once. */
    queue(count, gap, fire) {
        this.#queued = { left: count, gap, timer: 0, index: 0, fire };
    }

    /** its one gun, for a boss with a single mount */
    get mount() {
        return this.def.mount;
    }

    get radius() {
        return this.def.radius;
    }

    get dead() {
        return this.hp <= 0;
    }

    /** how near the next attack is, from 0 just after one to 1 when it comes: for the wind-up */
    get ready() {
        return 1 - Math.max(0, this.#reload) / this.#every;
    }

    /** share of its hit points left */
    get share() {
        return Math.max(0, this.hp / this.maxHp);
    }

    step(dt, world) {
        this.age += dt;
        this.modeAge += dt;
        this.flash = Math.max(0, this.flash - dt);
        this.behave(dt, world);
    }

    /** How it moves and fights; the nucleus has its own (see Nucleus.js). */
    behave(dt, world) {
        const post = world.width * (this.lane ?? BOSS.lanes[0][0]).hold;
        if (this.def.ground) this.#ground(dt, world, post);
        else if (this.mode === 'enter') this.#enter(dt, post);
        else if (this.mode === 'fight') this.#fight(dt, world, post);
        else this.#ram(dt, world, post);
    }

    /**
     * It comes in with the ground under it and fights from its post, driving
     * against the ground that goes on scrolling (calm and flat by then, so
     * nothing hides it for long), riding up and down whatever is under it.
     */
    #ground(dt, world, post) {
        const { terrain } = world;
        this.x = Math.max(post, terrain.screenX(this.anchor));
        if (this.x === post) {
            this.anchor = terrain.scrolled + post;
            if (this.mode === 'enter') this.#to('fight');
        }
        if (this.mode === 'fight') this.#attack(dt, world);
        this.y = terrain.floorAt(this.x) - this.def.base;
    }

    #enter(dt, post) {
        this.x = Math.max(post, this.x - this.speed * dt);
        if (this.x === post) this.#to('fight');
    }

    #fight(dt, world, post) {
        this.x = post;
        const { middle, sway, phase } = this.lane ?? BOSS.lanes[0][0];
        const y = middle + Math.sin(this.age * BOSS.swayFrequency + phase) * sway;
        approach(this, { x: post, y }, BOSS.climb * dt);
        this.#attack(dt, world);
    }

    #attack(dt, world) {
        if (this.#queued) {
            this.#fireQueued(dt, world);
            return;
        }
        this.#reload -= dt;
        if (this.#reload > 0) return;
        this.#reload = this.#every;
        ATTACKS[this.def.attack](this, world);
    }

    #fireQueued(dt, world) {
        const queued = this.#queued;
        queued.timer -= dt;
        while (queued.timer <= 0 && queued.left > 0) {
            queued.fire(world, queued.index);
            queued.index += 1;
            queued.left -= 1;
            queued.timer += queued.gap;
        }
        if (queued.left === 0) this.#queued = null;
    }

    /** The ram's charge: aim while blinking, dash to the left edge, fly back. */
    #ram(dt, world, post) {
        const { warn, dash, back, aim } = this.def;
        if (this.mode === 'warn') {
            this.flash = Math.floor(this.modeAge * 12) % 2 === 0 ? dt : 0;
            approach(this, { x: this.x, y: world.ship.y }, aim * dt);
            if (this.modeAge >= warn) this.#to('charge');
        } else if (this.mode === 'charge') {
            this.x = Math.max(this.radius + CHARGE_STOP, this.x - dash * dt);
            if (this.x === this.radius + CHARGE_STOP) this.#to('back');
        } else if (approach(this, { x: post, y: this.y }, back * dt)) {
            this.#to('fight');
        }
    }

    #to(mode) {
        this.mode = mode;
        this.modeAge = 0;
    }
}
