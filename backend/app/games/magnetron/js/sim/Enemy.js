import { ENEMIES } from '../config/Enemies.js';

const BOB = { gunner: [1.5, 8], tank: [0.8, 6] };
const LEAVE_SPEED_UP = 1.6;

/** How each kind moves; a gunner also shoots through the world. */
const MOVES = {
    drone(enemy, dt) {
        enemy.x -= enemy.speed * dt;
    },
    waver(enemy, dt) {
        const { amplitude, frequency } = enemy.def;
        enemy.x -= enemy.speed * dt;
        enemy.y = enemy.baseY + Math.sin(enemy.age * frequency + enemy.phase) * amplitude;
    },
    gunner(enemy, dt, world) {
        const { hold, reload, stay } = enemy.def;
        const post = world.width * hold;
        if (enemy.age > stay) {
            enemy.x -= enemy.speed * LEAVE_SPEED_UP * dt;
            return;
        }
        enemy.x = Math.max(post, enemy.x - enemy.speed * dt);
        bob(enemy);
        enemy.reload -= dt * enemy.fire;
        if (enemy.x === post && enemy.reload <= 0) {
            enemy.reload = reload;
            world.enemyFire(enemy);
        }
    },
    tank(enemy, dt) {
        enemy.x -= enemy.speed * dt;
        bob(enemy);
    },
    /** It rides the ground, and fires whenever it can see the ship. */
    turret(enemy, dt, world) {
        enemy.x = world.terrain.screenX(enemy.anchor);
        enemy.reload -= dt * enemy.fire;
        if (enemy.reload > 0 || !world.onScreen(enemy) || !world.inSight(enemy)) return;
        enemy.reload = enemy.def.reload;
        world.enemyFire(enemy);
    },
    /** It rides the ground and lets a drone out of its hatch now and then. */
    hangar(enemy, dt, world) {
        enemy.x = world.terrain.screenX(enemy.anchor);
        enemy.reload -= dt * enemy.fire;
        if (enemy.reload > 0 || !world.onScreen(enemy)) return;
        enemy.reload = enemy.def.reload;
        const { x, y } = enemy.part(enemy.def.hatch);
        world.addEnemy('drone', x, y);
        enemy.shotAt = enemy.age;
    },
    /** It drifts in, creeping toward the ship's height. */
    mine(enemy, dt, world) {
        enemy.x -= enemy.speed * dt;
        const toward = Math.sign(world.ship.y - enemy.y);
        enemy.y += toward * Math.min(Math.abs(world.ship.y - enemy.y), enemy.def.seek * dt);
    },
    /** In to its post, a long aim along its line, then a dash across. */
    lancer(enemy, dt, world) {
        const { post, warn, dash } = enemy.def;
        if (enemy.mode === 'dash') {
            enemy.x -= dash * dt;
            return;
        }
        if (enemy.mode === 'warn') {
            enemy.modeAge += dt;
            if (enemy.modeAge >= warn) enemy.mode = 'dash';
            return;
        }
        const stop = world.width * post;
        enemy.x = Math.max(stop, enemy.x - enemy.speed * dt);
        if (enemy.x === stop) enemy.mode = 'warn';
    },
    splitter(enemy, dt) {
        MOVES.waver(enemy, dt);
    },
    /** Flung up or down at first, it settles to a straight line. */
    mite(enemy, dt) {
        enemy.x -= enemy.speed * dt;
        enemy.y += enemy.vy * dt;
        enemy.vy *= Math.max(0, 1 - enemy.def.settle * dt);
    },
    /** It rides its owner's shield ring (see Nucleus), and goes when its owner does. */
    plate(enemy) {
        const { owner } = enemy;
        if (!owner || owner.dead) {
            enemy.hp = 0;
            return;
        }
        const { x, y, angle } = owner.slotPlace(enemy.slot);
        enemy.x = x;
        enemy.y = y;
        enemy.angle = angle;
    },
};

function bob(enemy) {
    const [frequency, amplitude] = BOB[enemy.kind];
    enemy.y = enemy.baseY + Math.sin(enemy.age * frequency) * amplitude;
}

export class Enemy {
    age = 0;
    /** seconds of white flash after a hit, for the show */
    flash = 0;
    /** its age when it last fired, for the recoil and the muzzle flash */
    shotAt = -Infinity;
    /** the terrain column a ground enemy stands on */
    anchor = 0;
    /** a lancer's: 'in', 'warn' while it aims, 'dash' */
    mode = 'in';
    modeAge = 0;
    /** px/s up or down, for a mite flung out of a splitter */
    vy = 0;
    /** set once its death has done what it does (a mine's ring, a splitter's mites) */
    spent = false;
    /** a shield plate's boss and slot, and which way it faces */
    owner = null;
    slot = 0;
    angle = 0;

    /**
     * @param {keyof ENEMIES} kind
     * @param {number} x
     * @param {number} y
     * @param {{phase?: number, pace?: number, side?: 'floor' | 'ceiling'}} [options] pace multiplies the speed;
     *   side: what a ground enemy stands on
     */
    /**
     * @param {{phase?: number, pace?: number, side?: 'floor' | 'ceiling', armor?: number, fire?: number}} [options]
     *   armor: hit points over the listed ones; fire: how many times quicker its gun reloads
     */
    constructor(kind, x, y, { phase = 0, pace = 1, side = 'floor', armor = 0, fire = 1 } = {}) {
        this.kind = kind;
        this.def = ENEMIES[kind];
        this.x = x;
        this.y = y;
        this.baseY = y;
        this.phase = phase;
        this.speed = this.def.speed * pace;
        this.hp = this.def.hp + armor;
        this.fire = fire;
        this.side = side;
        this.reload = this.def.first ?? this.def.reload ?? 0;
    }

    /** +1 on the floor, -1 hanging from the ceiling: parts set as on the floor are turned upside down */
    get up() {
        return this.side === 'ceiling' ? -1 : 1;
    }

    /** its gun: where it turns and how long its barrel is */
    get mount() {
        const { mount } = this.def;
        return mount && { ...mount, y: mount.y * this.up };
    }

    /** where a part set in its config is now */
    part({ x, y }) {
        return { x: this.x + x, y: this.y + y * this.up };
    }

    get radius() {
        return this.def.radius;
    }

    get dead() {
        return this.hp <= 0;
    }

    step(dt, world) {
        this.age += dt;
        this.flash = Math.max(0, this.flash - dt);
        MOVES[this.kind](this, dt, world);
    }
}
