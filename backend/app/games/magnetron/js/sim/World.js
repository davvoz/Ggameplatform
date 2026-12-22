import { BOSS } from '../config/Bosses.js';
import { PERK_POWER, PERKS } from '../config/Perks.js';
import { FORK, ROUTE } from '../config/Stages.js';
import { TALENTS } from '../config/Talents.js';
import { CAPSULE, COMBO, ENEMY_SHOT, HEART, MAGNET, ROCK, SHIP, VIEW_H, VOLLEY } from '../config/Tuning.js';
import { makeBoss } from './makeBoss.js';
import { Combo } from './Combo.js';
import { Enemy } from './Enemy.js';
import { Journey } from './Journey.js';
import { approach, clamp, distance, makeRng, touches } from './math.js';
import { Perks } from './Perks.js';
import { Ship } from './Ship.js';
import { Spawner } from './Spawner.js';
import { Talents } from './Talents.js';
import { Terrain } from './Terrain.js';

/** how far past the edges a thing may drift before it is forgotten */
const OFF = 40;
/** how far off the right edge a boss starts */
const BOSS_ENTRY = 30;
/** seconds the ship blinks, safe, once the talents are done */
const TALENT_GUARD = 1.5;
/** points for each heart left at the end of a won run */
const HEART_BONUS = 500;
/** 'SENTRY X2', 'MINELAYER + SENTRY': what comes, for the warning */
function bossTitle(bosses) {
    const counts = new Map();
    for (const { def } of bosses) counts.set(def.label, (counts.get(def.label) ?? 0) + 1);
    return [...counts].map(([label, count]) => (count > 1 ? `${label} X${count}` : label)).join(' + ');
}

/** most pixels the ship is pushed back out of the ground in one step */
const PUSH_OUT = 12;
/** how far bare rock nudges the ship back off it, px */
const NUDGE = 3;
/** fewest seconds between two bumps on bare rock, for the show */
const BUMP_GAP = 0.25;

/**
 * The whole run, with no drawing and no input devices: hold the magnet to
 * pull rocks into orbit, release to throw them all forward.
 *
 * Kills in a row build a combo that multiplies the points. Perk and heart
 * capsules are pulled like rocks but work at once when they reach the ship.
 * The run flies the stops of a route (see routes.js): the sectors of a
 * mission's map, from the start to the goal, or the endless stages of
 * SURVIVOR. Each ends with a boss, then maybe the talents, then a fork of two
 * gates (see Journey). Low stages have ground: it stops rocks and shots, and
 * its spikes hurt.
 *
 * States: 'play', 'talents' (the run stands still while points are spent),
 * 'dead', 'won'.
 *
 * Events (drained by step and takeEvents): catch, full, fire, echo, hit, kill,
 * splinter, blast, blade, eat, mirror, shoot, pulse, block, impact, crash, skid, bump,
 * hurt, stand, death, comboUp, comboLost, drop, perk, perkEnd, nova,
 * shieldBreak, heal, bossIn, bossPhase, shed, bossDown, enrage, stageClear, talents, learn, forkIn,
 * route, checkpoint, won.
 */
export class World {
    height = VIEW_H;
    time = 0;
    state = 'play';
    talents = new Talents();
    /** @type {Journey} */
    journey;
    /** @type {import('./Boss.js').Boss[]} the bosses of this stage still alive, the first one first */
    bosses = [];
    score = 0;
    kills = 0;
    bestChain = 0;
    volleysFired = 0;
    holding = false;
    /** angle of the orbit, radians */
    spin = 0;
    /** @type {{x: number, y: number, vx: number, vy: number, variant: number, pulled: boolean, loose: number, gone?: boolean}[]} */
    rocks = [];
    /** @type {{variant: number}[]} the rocks in orbit, in order round the ring */
    carried = [];
    /** @type {{x: number, y: number, vx: number, vy: number, variant: number, id: number, pierce: boolean, homing: boolean, shard?: boolean, struck?: Set<Enemy>, spent?: boolean}[]} */
    volleys = [];
    /** @type {{x: number, y: number, vx: number, kind: string, pulled: boolean, gone?: boolean}[]} */
    capsules = [];
    combo = new Combo();
    perks = new Perks();
    /** @type {(Enemy | import('./Boss.js').Boss)[]} */
    enemies = [];
    /** @type {{x: number, y: number, vx: number, vy: number, spent?: boolean}[]} */
    shots = [];

    #events = [];
    #rng;
    #spawner;
    /** kills so far by each volley in flight */
    #chains = new Map();
    #nextVolley = 1;
    /** @type {{at: number, points: {dx: number, dy: number, variant: number}[], id: number, pierce: boolean, homing: boolean, fans: number[]}[]} volleys to throw again */
    #echoes = [];
    #standUsed = false;
    #bumpAt = -Infinity;

    /**
     * @param {{width: number, seed?: number, spawn?: boolean, route?: Object}} options spawn false: an empty
     *   field, for the tests; route: where the run goes (see routes.js), the first mission by default
     */
    constructor({ width, seed = 1, spawn = true, route }) {
        this.journey = new Journey(route);
        this.width = width;
        this.#rng = makeRng(seed);
        this.ship = new Ship(Math.round(width * 0.2), VIEW_H / 2);
        this.terrain = new Terrain(this.#rng);
        this.terrain.setProfile(this.stage.band.terrain);
        this.terrain.step(0, width);
        if (spawn) {
            this.#spawner = new Spawner(this.#rng, this.stage);
            this.#spawner.prime(this);
        }
    }

    /** the first boss still alive, or null */
    get boss() {
        return this.bosses[0] ?? null;
    }

    /** the number of this stage, from 1 */
    get stageNumber() {
        return this.journey.number;
    }

    get stage() {
        return this.journey.stage;
    }

    get wavesOn() {
        return this.journey.wavesOn;
    }

    /** share of this stage flown before its boss */
    get stageShare() {
        return this.journey.share(this.time);
    }

    get fork() {
        return this.journey.fork;
    }

    /** how much faster than listed the enemies are, this deep in the run */
    get pace() {
        return this.journey.threat.pace;
    }

    get load() {
        return this.carried.length;
    }

    get capacity() {
        return MAGNET.capacity + this.talents.rank('cargo') * TALENTS.cargo.rocks;
    }

    get full() {
        return this.load >= this.capacity;
    }

    get #reach() {
        return 1 + this.talents.rank('reach') * TALENTS.reach.share;
    }

    get magnetRange() {
        return MAGNET.range * this.#reach * (this.perks.has('magnet') ? PERK_POWER.magnetRange : 1);
    }

    get #magnetPull() {
        return MAGNET.pull * this.#reach * (this.perks.has('magnet') ? PERK_POWER.magnetPull : 1);
    }

    get orbitRadius() {
        return MAGNET.orbitBase + MAGNET.orbitPerRock * this.load;
    }

    /** Where each carried rock is now. */
    orbitPoints() {
        const { x, y } = this.ship;
        const radius = this.orbitRadius;
        return this.carried.map((rock, i) => {
            const angle = this.spin + (i / this.load) * Math.PI * 2;
            return { x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius, variant: rock.variant };
        });
    }

    resize(width) {
        this.width = width;
        this.steer(this.ship.target.x, this.ship.target.y);
    }

    /** Magnet on or off, without firing. */
    hold(on = true) {
        this.holding = on && this.state === 'play';
    }

    /** Where the ship should fly to; anywhere on screen, a margin from the edges. */
    steer(x, y) {
        const margin = SHIP.margin;
        this.ship.target = {
            x: clamp(x, margin, this.width - margin),
            y: clamp(y, margin, VIEW_H - margin),
        };
    }

    /** Lets go of the magnet: every carried rock flies forward. */
    release() {
        this.holding = false;
        if (this.load > 0 && this.state === 'play') this.#fire();
    }

    /** The open band at screen x, between the ceiling and the floor, kept on screen. */
    openAt(x) {
        const { top, bottom } = this.terrain.openAt(x);
        return { top: Math.max(0, top), bottom: Math.min(VIEW_H, bottom) };
    }

    onScreen(thing) {
        return thing.x - thing.radius < this.width && thing.x + thing.radius > 0;
    }

    /** Whether a gun can see the ship: nothing solid between the end of its barrel and the ship. */
    inSight(enemy, mount = enemy.mount) {
        const pivotX = enemy.x + mount.x;
        const pivotY = enemy.y + mount.y;
        const angle = Math.atan2(this.ship.y - pivotY, this.ship.x - pivotX);
        const tip = { x: pivotX + Math.cos(angle) * mount.length, y: pivotY + Math.sin(angle) * mount.length };
        return this.terrain.clear(tip, this.ship);
    }

    addRock(x, y, vx, vy) {
        this.rocks.push({ x, y, vx, vy, variant: this.#rng() < 0.5 ? 0 : 1, pulled: false, loose: 0 });
    }

    /** A perk capsule drifting left; what it holds is drawn by lot unless given. */
    addCapsule(x, y, kind = this.#rollPerk()) {
        this.capsules.push({ x, y, vx: -CAPSULE.speed, kind, pulled: false });
        this.emit('drop', { x, y, kind });
    }

    /** @param {{phase?: number, side?: 'floor' | 'ceiling'}} [options] */
    addEnemy(kind, x, y, { phase = 0, side = 'floor' } = {}) {
        const { armor, fire } = this.journey.threat;
        const enemy = new Enemy(kind, x, y, { phase, pace: this.pace, side, armor, fire });
        if (enemy.def.ground) enemy.anchor = this.terrain.scrolled + x;
        this.enemies.push(enemy);
        return enemy;
    }

    /**
     * A shot aimed where the ship is now, from the enemy's gun: the gun turns
     * on its mount, and the shot leaves its muzzle, `length` pixels along.
     * @param {number} [turn] radians off that line, for fans
     * @param {{x: number, y: number, length: number}} [mount] which gun, for an enemy with several
     */
    enemyFire(enemy, turn = 0, mount = enemy.mount ?? { x: -enemy.radius, y: 0, length: 0 }) {
        const pivotX = enemy.x + mount.x;
        const pivotY = enemy.y + mount.y;
        const angle = Math.atan2(this.ship.y - pivotY, this.ship.x - pivotX) + turn;
        const x = pivotX + Math.cos(angle) * mount.length;
        const y = pivotY + Math.sin(angle) * mount.length;
        this.shots.push({ x, y, vx: Math.cos(angle) * ENEMY_SHOT.speed, vy: Math.sin(angle) * ENEMY_SHOT.speed });
        enemy.shotAt = enemy.age;
        this.emit('shoot', { x, y, angle });
    }

    /** Shots from round an enemy, one each way given, `reach` pixels out, as a gun fires: for spirals. */
    enemySpray(enemy, angles, reach) {
        for (const angle of angles) {
            const x = enemy.x + Math.cos(angle) * reach;
            const y = enemy.y + Math.sin(angle) * reach;
            this.shots.push({ x, y, vx: Math.cos(angle) * ENEMY_SHOT.speed, vy: Math.sin(angle) * ENEMY_SHOT.speed });
        }
        enemy.shotAt = enemy.age;
        this.emit('shoot', { x: enemy.x, y: enemy.y, angle: angles[0] });
    }

    /** A ring of shots from round an enemy, one each way given, `reach` pixels out: one sound for all. */
    enemyRing(enemy, angles, reach) {
        for (const angle of angles) {
            const x = enemy.x + Math.cos(angle) * reach;
            const y = enemy.y + Math.sin(angle) * reach;
            this.shots.push({ x, y, vx: Math.cos(angle) * ENEMY_SHOT.speed, vy: Math.sin(angle) * ENEMY_SHOT.speed });
        }
        enemy.shotAt = enemy.age;
        this.emit('pulse', { x: enemy.x, y: enemy.y, reach });
    }

    step(dt) {
        if (this.state !== 'play') return this.takeEvents();
        this.time += dt;
        const foes = this.perks.has('slow') ? dt * PERK_POWER.slow : dt;
        this.terrain.step(dt, this.width);
        this.#spawner?.step(foes, this);
        this.ship.step(dt);
        this.spin += MAGNET.spin * dt;
        this.#moveRocks(dt);
        this.#moveCapsules(dt);
        this.#moveEnemies(foes);
        this.#bossesFall();
        this.#launchEchoes();
        this.#moveVolleys(dt);
        this.#moveShots(foes);
        this.#bladeOrbit();
        this.#scrapeOrbit();
        this.#crashes();
        this.#groundHits();
        this.#countDown(dt);
        this.journey.step(dt, this);
        return this.takeEvents();
    }

    /**
     * Learns one rank of a talent, while the run stands on the talents.
     * @returns {number} its new rank, or 0 if it cannot be learned now
     */
    learn(id) {
        if (this.state !== 'talents') return 0;
        const rank = this.talents.learn(id);
        if (rank === 0) return 0;
        if (id === 'armor') {
            this.ship.maxHull += 1;
            this.ship.hull += 1;
        }
        this.emit('learn', { id, rank, x: this.ship.x, y: this.ship.y });
        return rank;
    }

    /**
     * Done with the talents (points may be kept for later): the fork comes in.
     * @returns {boolean} false if the run was not on the talents
     */
    closeTalents() {
        if (this.state !== 'talents') return false;
        this.state = 'play';
        this.ship.guard = Math.max(this.ship.guard, TALENT_GUARD);
        this.journey.toFork(this);
        return true;
    }

    takeEvents() {
        const events = this.#events;
        this.#events = [];
        return events;
    }

    /** Something happened, for the show. */
    emit(type, data = {}) {
        this.#events.push({ type, ...data });
    }

    // --- the stages, called by the journey ---

    /**
     * The bosses of the stage, together: each takes its lane (see BOSS.lanes).
     * @param {string[]} kinds keys of BOSSES, the main one first
     * @param {number} level how deep in the run they come
     * @param {import('./threat.js').BossPower} [power] how tough and quick they are, by the route's curve
     */
    bossIn(kinds, level, power) {
        this.bosses = kinds.map((kind, index) => {
            const lane = BOSS.lanes[kinds.length - 1][index];
            const boss = makeBoss(kind, this.width + BOSS_ENTRY + index * BOSS_ENTRY, kinds.length > 1 ? lane.middle : VIEW_H / 2, level, power);
            boss.lane = lane;
            if (boss.def.ground) boss.anchor = this.terrain.scrolled + boss.x;
            this.enemies.push(boss);
            return boss;
        });
        this.emit('bossIn', { kind: kinds[0], label: bossTitle(this.bosses) });
    }

    /**
     * A boss shot down goes in a blast; the ones left fight on harder. With
     * the last one go all the shots.
     */
    #bossesFall() {
        const fallen = this.bosses.filter((boss) => boss.dead);
        if (fallen.length === 0) return;
        this.bosses = this.bosses.filter((boss) => !boss.dead);
        for (const { x, y, kind, def } of fallen) this.emit('bossDown', { x, y, kind, label: def.label });
        for (const boss of this.bosses) {
            boss.enrage();
            this.emit('enrage', { x: boss.x, y: boss.y, kind: boss.kind });
        }
        if (this.bosses.length === 0) this.shots = [];
    }

    /** What a cleared stage pays: talent points, and hearts. */
    reward({ talents, heal }) {
        const { ship } = this;
        this.talents.points += talents;
        const mend = Math.min(ship.maxHull - ship.hull, heal + (this.talents.has('repair') ? 1 : 0));
        ship.hull += mend;
        this.emit('stageClear', { talents, heal: mend, x: ship.x, y: ship.y });
    }

    openTalents() {
        this.state = 'talents';
        this.holding = false;
        this.emit('talents', { points: this.talents.points });
    }

    /** A checkpoint of SURVIVOR: hearts mended, then the talents. */
    checkpoint(heal) {
        const { ship } = this;
        const mend = Math.min(ship.maxHull - ship.hull, heal);
        ship.hull += mend;
        this.emit('checkpoint', { heal: mend, points: this.talents.points, x: ship.x, y: ship.y });
    }

    /** The last boss is down: the hearts left are worth points. */
    win() {
        this.score += this.ship.hull * HEART_BONUS;
        this.state = 'won';
        this.holding = false;
        this.emit('won', { bonus: this.ship.hull * HEART_BONUS });
    }

    /** @param {boolean} up whether the ship took the upper way */
    enterStage(stage, up) {
        this.#spawner?.begin(stage);
        this.terrain.setProfile(stage.band.terrain);
        this.ship.guard = Math.max(this.ship.guard, ROUTE.guard);
        const { stop, band } = stage;
        this.emit('route', { band: band.id, label: band.label, sector: stop.id, title: stop.title, goal: stop.goal, number: this.stageNumber, up });
    }

    // --- moving things ---

    #onField({ x, y }) {
        return x > -OFF && x < this.width + OFF && y > -OFF && y < VIEW_H + OFF;
    }

    #solidAt({ x, y }) {
        return this.terrain.solid(x, y) || this.journey.forkSolid(x, y);
    }

    /** @returns {'floor' | 'ceiling' | 'fork' | null} what solid a round thing touches */
    #touchesSolid(x, y, radius) {
        return this.terrain.touches(x, y, radius) ?? (this.journey.forkTouches(x, y, radius) ? 'fork' : null);
    }

    /** Keeps a floating thing in the open band, clear of the ground. */
    #keepOpen(thing, radius) {
        const { top, bottom } = this.terrain.openAt(thing.x);
        if (bottom - top <= radius * 2 + 2) return;
        thing.y = clamp(thing.y, top + radius + 1, bottom - radius - 1);
    }

    /** With the gravity well, foes and shots near a holding magnet crawl. */
    #slowed(thing, dt) {
        const crawls = this.holding && this.talents.has('well') && !thing.def?.boss && distance(thing, this.ship) < this.magnetRange;
        return crawls ? dt * TALENTS.well.slow : dt;
    }

    #moveRocks(dt) {
        for (const rock of this.rocks) {
            rock.pulled = this.#canPull(rock);
            if (rock.pulled) {
                this.#pull(rock, dt);
                continue;
            }
            rock.x += rock.vx * dt;
            rock.y += rock.vy * dt;
            if (this.#solidAt(rock)) this.#impact(rock, 'drift');
        }
        this.rocks = this.rocks.filter((rock) => !rock.gone && this.#onField(rock));
    }

    #impact(thing, what) {
        thing.gone = true;
        thing.spent = true;
        this.emit('impact', { x: thing.x, y: thing.y, what });
        return true;
    }

    #canPull(rock) {
        return this.holding && !this.full && rock.loose <= this.time && distance(rock, this.ship) < this.magnetRange;
    }

    #pull(rock, dt) {
        const reached = approach(rock, this.ship, this.#magnetPull * dt);
        if (!reached && distance(rock, this.ship) > this.orbitRadius) return;
        rock.gone = true;
        this.#carry(rock.variant, rock);
    }

    #carry(variant, { x, y }) {
        this.carried.push({ variant });
        this.emit('catch', { x, y, load: this.load, share: this.load / this.capacity });
        if (this.full) this.emit('full');
    }

    #moveCapsules(dt) {
        for (const capsule of this.capsules) {
            capsule.pulled = this.holding && distance(capsule, this.ship) < this.magnetRange;
            if (!capsule.pulled) {
                capsule.x += capsule.vx * dt;
                this.#keepOpen(capsule, CAPSULE.radius);
            } else if (approach(capsule, this.ship, this.#magnetPull * dt) || touches(capsule, CAPSULE.radius, this.ship, SHIP.radius)) {
                capsule.gone = true;
                this.#grant(capsule.kind);
            }
        }
        this.capsules = this.capsules.filter((capsule) => !capsule.gone && this.#onField(capsule));
    }

    #rollPerk() {
        const kinds = Object.entries(PERKS);
        let roll = this.#rng() * kinds.reduce((sum, [, perk]) => sum + perk.weight, 0);
        for (const [kind, perk] of kinds) {
            roll -= perk.weight;
            if (roll < 0) return kind;
        }
        return kinds.at(-1)[0];
    }

    /** A capsule reaches the ship: a heart mends, timed perks start, the others act now. */
    #grant(kind) {
        if (kind === 'heart') {
            this.#heal();
            return;
        }
        this.emit('perk', { kind, x: this.ship.x, y: this.ship.y });
        if (kind === 'nova') this.#nova();
        else if (kind === 'shield') this.perks.shield = true;
        else this.perks.start(kind);
    }

    /** One heart back; with the hull already whole, points instead. */
    #heal() {
        const { ship } = this;
        const whole = ship.hull >= ship.maxHull;
        if (whole) this.score += HEART.points;
        else ship.hull += 1;
        this.emit('heal', { x: ship.x, y: ship.y, hull: ship.hull, points: whole ? HEART.points : 0 });
    }

    #newChain() {
        const id = this.#nextVolley++;
        this.#chains.set(id, 0);
        return id;
    }

    /** Every enemy on screen blows up, as one big chain, and every shot is gone. */
    #nova() {
        const id = this.#newChain();
        this.emit('nova', { x: this.ship.x, y: this.ship.y });
        for (const enemy of this.enemies.filter((one) => this.#hittable(one))) {
            enemy.hp = enemy.def.boss ? Math.max(1, enemy.hp - BOSS.novaDamage) : 1;
            this.#strike(enemy, id);
        }
        this.shots = [];
    }

    #countDown(dt) {
        for (const kind of this.perks.step(dt)) this.emit('perkEnd', { kind });
        const lost = this.combo.step(dt);
        if (lost > 0) this.emit('comboLost', { count: lost });
    }

    #moveEnemies(dt) {
        for (const enemy of this.enemies) {
            enemy.step(this.#slowed(enemy, dt), this);
            if (!enemy.def.ground && !enemy.def.boss) this.#keepOpen(enemy, enemy.radius);
        }
        for (const enemy of this.enemies.filter((one) => one.dead && !one.spent)) this.#lastWords(enemy);
        this.enemies = this.enemies.filter((enemy) => !enemy.dead && enemy.x > -OFF);
    }

    /** However it died: a mine bursts into a ring of shots, a splitter lets out its mites. */
    #lastWords(enemy) {
        enemy.spent = true;
        const { burst, splits } = enemy.def;
        if (burst) {
            const turn = this.#rng() * Math.PI;
            const angles = Array.from({ length: burst.shots }, (_, i) => turn + (i / burst.shots) * Math.PI * 2);
            this.enemyRing(enemy, angles, burst.reach);
            this.emit('mineBurst', { x: enemy.x, y: enemy.y });
        }
        if (splits) {
            for (let i = 0; i < splits.count; i++) {
                const mite = this.addEnemy(splits.kind, enemy.x, enemy.y);
                mite.vy = (i - (splits.count - 1) / 2) * splits.spread * (splits.count > 1 ? 2 / (splits.count - 1) : 0);
            }
            this.emit('split', { x: enemy.x, y: enemy.y });
        }
    }

    // --- volleys ---

    #fire() {
        const id = this.#newChain();
        const pierce = this.perks.has('pierce') || this.talents.has('pierce');
        const homing = this.perks.has('homing');
        const fans = this.perks.has('triple') ? [0, -PERK_POWER.tripleSpread, PERK_POWER.tripleSpread] : [0];
        const points = this.orbitPoints().map(({ x, y, variant }) => ({ dx: x - this.ship.x, dy: y - this.ship.y, variant }));
        this.#throw({ points, id, pierce, homing, fans });
        if (this.talents.has('echo')) this.#echoes.push({ at: this.time + TALENTS.echo.delay, points, id, pierce, homing, fans });
        this.volleysFired++;
        this.emit('fire', { x: this.ship.x, y: this.ship.y, count: this.load });
        this.carried = [];
    }

    /** Rocks leave the ring where they are, each fanning out by how far off the middle it was. */
    #throw({ points, id, pierce, homing, fans }) {
        for (const { dx, dy, variant } of points) {
            const vy = dy * VOLLEY.spread;
            for (const fan of fans) {
                this.volleys.push({
                    x: this.ship.x + dx, y: this.ship.y + dy, vx: VOLLEY.speed, vy: vy + fan, variant, id, pierce, homing,
                    struck: pierce ? new Set() : undefined,
                });
            }
        }
    }

    /** The echo of a volley: the same ring again, from where the ship is now. */
    #launchEchoes() {
        const due = this.#echoes.filter((echo) => echo.at <= this.time);
        if (due.length === 0) return;
        this.#echoes = this.#echoes.filter((echo) => echo.at > this.time);
        for (const echo of due) {
            if (!this.#chains.has(echo.id)) this.#chains.set(echo.id, 0);
            this.#throw(echo);
            this.emit('echo', { x: this.ship.x, y: this.ship.y, count: echo.points.length });
        }
    }

    #moveVolleys(dt) {
        for (const rock of this.volleys) {
            if (rock.homing) this.#home(rock, dt);
            rock.x += rock.vx * dt;
            rock.y += rock.vy * dt;
            if (this.#solidAt(rock)) {
                this.#impact(rock, 'rock');
                continue;
            }
            const target = this.enemies.find((enemy) => this.#hittable(enemy) && !rock.struck?.has(enemy)
                && touches(rock, VOLLEY.radius, enemy, enemy.radius));
            if (target) this.#hitWith(rock, target);
        }
        this.volleys = this.volleys.filter((rock) => !rock.spent && this.#onField(rock));
        const flying = new Set([...this.volleys.map((rock) => rock.id), ...this.#echoes.map((echo) => echo.id)]);
        for (const id of this.#chains.keys()) if (!flying.has(id)) this.#chains.delete(id);
    }

    /** A rock lands: it stops (unless it pierces), and the fire talents add their part. */
    #hitWith(rock, target) {
        if (rock.pierce) rock.struck.add(target);
        else rock.spent = true;
        const killed = this.#strike(target, rock.id, this.#damageTo(target));
        if (rock.shard) return;
        if (this.talents.has('blast')) this.#blast(rock, target);
        if (killed && this.talents.has('splinter')) this.#splinter(rock, target);
    }

    /** Heavy rocks hit harder what takes more than one hit. */
    #damageTo(enemy) {
        return enemy.def.hp > 1 ? 1 + this.talents.rank('heavy') : 1;
    }

    /** Explosive rocks: one damage to everything else around the hit. */
    #blast(rock, target) {
        const { radius } = TALENTS.blast;
        this.emit('blast', { x: rock.x, y: rock.y, radius });
        for (const enemy of this.enemies) {
            if (enemy !== target && this.#hittable(enemy) && distance(enemy, rock) < radius + enemy.radius) this.#strike(enemy, rock.id);
        }
    }

    /** A rock that kills breaks in two shards, one up and one down, in the same chain. */
    #splinter(rock, target) {
        const { spread } = TALENTS.splinter;
        for (const vy of [-spread, spread]) {
            this.volleys.push({
                x: target.x, y: target.y, vx: VOLLEY.speed * 0.85, vy, variant: rock.variant, id: rock.id,
                pierce: false, homing: false, shard: true,
            });
        }
        this.emit('splinter', { x: target.x, y: target.y });
    }

    /** A homing rock turns towards the nearest enemy still ahead of it. */
    #home(rock, dt) {
        const ahead = this.enemies.filter((enemy) => this.#hittable(enemy) && enemy.x > rock.x);
        if (ahead.length === 0) return;
        const target = ahead.reduce((best, enemy) => (distance(enemy, rock) < distance(best, rock) ? enemy : best));
        const goal = clamp((target.y - rock.y) * 6, -PERK_POWER.homingMaxVy, PERK_POWER.homingMaxVy);
        const turn = PERK_POWER.homingTurn * dt;
        rock.vy += clamp(goal - rock.vy, -turn, turn);
    }

    /** Only what the player can see can be hit. */
    #hittable(enemy) {
        return !enemy.dead && enemy.x - enemy.radius < this.width;
    }

    /**
     * Damage to an enemy: the more one volley kills, and the longer the
     * combo, the more each kill is worth.
     * @returns {boolean} whether it died
     */
    #strike(enemy, volleyId, damage = 1) {
        enemy.hp -= damage;
        enemy.flash = 0.1;
        if (!enemy.dead) {
            this.emit('hit', { x: enemy.x, y: enemy.y, kind: enemy.kind });
            return false;
        }
        const chain = (this.#chains.get(volleyId) ?? 0) + 1;
        this.#chains.set(volleyId, chain);
        const stepUp = this.combo.add();
        const { multiplier, count } = this.combo;
        const points = enemy.def.points * chain * multiplier;
        this.score += points;
        this.kills += 1;
        this.bestChain = Math.max(this.bestChain, chain);
        this.emit('kill', { x: enemy.x, y: enemy.y, kind: enemy.kind, chain, points, multiplier });
        if (stepUp) this.emit('comboUp', { multiplier, count });
        if (enemy.def.drops || count % COMBO.dropEvery === 0) this.addCapsule(enemy.x, enemy.y);
        return true;
    }

    // --- the orbit ---

    /** Blade orbit: a rock in orbit smashes a small foe it touches, and is used up. */
    #bladeOrbit() {
        if (!this.talents.has('blades') || this.load === 0) return;
        const points = this.orbitPoints();
        for (let i = points.length - 1; i >= 0; i--) {
            const point = points[i];
            const foe = this.enemies.find((enemy) => this.#hittable(enemy) && !enemy.def.boss && enemy.def.hp <= 2
                && touches(point, ROCK.radius, enemy, enemy.radius));
            if (!foe) continue;
            this.carried.splice(i, 1);
            this.emit('blade', { x: point.x, y: point.y });
            this.#strike(foe, this.#newChain(), foe.hp);
        }
    }

    /** A rock in orbit that scrapes the ground breaks off. */
    #scrapeOrbit() {
        if (this.load === 0) return;
        const points = this.orbitPoints();
        for (let i = points.length - 1; i >= 0; i--) {
            const point = points[i];
            if (!this.#touchesSolid(point.x, point.y, ROCK.radius - 1)) continue;
            this.carried.splice(i, 1);
            this.emit('impact', { x: point.x, y: point.y, what: 'rock' });
        }
    }

    // --- enemy shots ---

    #moveShots(dt) {
        for (const shot of this.shots) {
            if (this.#eats(shot, dt)) continue;
            const step = this.#slowed(shot, dt);
            shot.x += shot.vx * step;
            shot.y += shot.vy * step;
            shot.spent = this.#solidAt(shot) ? this.#impact(shot, 'shot') : this.#shotLands(shot);
        }
        this.shots = this.shots.filter((shot) => !shot.spent && this.#onField(shot));
    }

    /** Shot eater: a holding magnet with room pulls shots in, and each becomes a rock in orbit. */
    #eats(shot, dt) {
        if (!this.talents.has('eater') || !this.holding || this.full || distance(shot, this.ship) >= this.magnetRange) return false;
        approach(shot, this.ship, this.#magnetPull * dt);
        if (distance(shot, this.ship) > this.orbitRadius) return true;
        shot.spent = true;
        this.emit('eat', { x: shot.x, y: shot.y });
        this.#carry(0, shot);
        return true;
    }

    /** A shot stops on the first carried rock in its way, else on the ship. */
    #shotLands(shot) {
        const shield = this.orbitPoints().findIndex((point) => touches(shot, ENEMY_SHOT.radius, point, ROCK.radius));
        if (shield >= 0) {
            this.#block(shot, shield);
            return true;
        }
        if (this.ship.guard > 0 || !touches(shot, ENEMY_SHOT.radius, this.ship, SHIP.radius)) return false;
        this.#hurt();
        return true;
    }

    /** The rock in the way takes the shot; with the mirror it stays, and the shot flies back as a rock. */
    #block(shot, index) {
        this.emit('block', { x: shot.x, y: shot.y });
        if (!this.talents.has('mirror')) {
            this.carried.splice(index, 1);
            return;
        }
        const speed = Math.hypot(shot.vx, shot.vy) || 1;
        this.volleys.push({
            x: shot.x, y: shot.y, vx: (-shot.vx / speed) * VOLLEY.speed, vy: (-shot.vy / speed) * VOLLEY.speed,
            variant: this.carried[index].variant, id: this.#newChain(), pierce: false, homing: false, shard: true,
        });
        this.emit('mirror', { x: shot.x, y: shot.y });
    }

    // --- the ship gets hurt ---

    #crashes() {
        if (this.ship.guard > 0 || this.state !== 'play') return;
        const enemy = this.enemies.find((one) => !one.dead && touches(one, one.radius, this.ship, SHIP.radius));
        if (!enemy) return;
        if (!enemy.def.boss) enemy.hp = 0;
        this.emit('crash', { x: enemy.x, y: enemy.y, kind: enemy.kind });
        this.#hurt();
    }

    /**
     * The ship touches the ground or the fork: it is pushed back out. Bare
     * rock does no harm; spikes and the wedge hurt, unless it has skids.
     */
    #groundHits() {
        const { ship } = this;
        if (this.state !== 'play') return;
        const side = this.#touchesSolid(ship.x, ship.y, SHIP.radius);
        if (!side) return;
        const harmful = side === 'fork' || this.terrain.hurts(ship.x, ship.y, SHIP.radius);
        this.#pushOut(side, harmful ? TALENTS.skids.bounce : NUDGE);
        if (!harmful) {
            this.#bump(side);
            return;
        }
        if (this.talents.has('skids')) {
            this.emit('skid', { x: ship.x, y: ship.y });
            return;
        }
        if (ship.guard > 0) return;
        this.emit('crash', { x: ship.x, y: ship.y, kind: 'ground' });
        this.#hurt();
    }

    #pushOut(side, bounce) {
        const { ship } = this;
        let away = side === 'ceiling' ? 1 : -1;
        if (side === 'fork') away = ship.y < FORK.y ? -1 : 1;
        for (let i = 0; i < PUSH_OUT && this.#touchesSolid(ship.x, ship.y, SHIP.radius); i++) ship.y += away;
        ship.target = { x: ship.target.x, y: clamp(ship.y + away * bounce, SHIP.margin, VIEW_H - SHIP.margin) };
    }

    /** Grazing bare rock: a puff of dust now and then, no harm. */
    #bump(side) {
        if (this.time - this.#bumpAt < BUMP_GAP) return;
        this.#bumpAt = this.time;
        const { x, y } = this.ship;
        this.emit('bump', { x, y: y + (side === 'ceiling' ? -SHIP.radius : SHIP.radius) });
    }

    /**
     * A hit: the shield takes it if there is one; else the orbit breaks apart,
     * the combo ends, the ship blinks, and the last heart ends the run, unless
     * the last stand saves it once.
     */
    #hurt() {
        const { ship } = this;
        if (this.perks.shield) {
            this.perks.shield = false;
            ship.guard = SHIP.guard;
            this.emit('shieldBreak', { x: ship.x, y: ship.y });
            return;
        }
        this.#scatter();
        const lost = this.combo.end();
        if (lost > 0) this.emit('comboLost', { count: lost });
        ship.guard = SHIP.guard;
        if (ship.hull === 1 && this.talents.has('stand') && !this.#standUsed) {
            this.#standUsed = true;
            this.emit('stand', { x: ship.x, y: ship.y });
            this.#nova();
            return;
        }
        ship.hull -= 1;
        this.emit('hurt', { x: ship.x, y: ship.y, hull: ship.hull });
        if (ship.hull > 0) return;
        this.state = 'dead';
        this.holding = false;
        this.emit('death', { x: ship.x, y: ship.y });
    }

    #scatter() {
        for (const point of this.orbitPoints()) {
            const gap = Math.max(1, distance(point, this.ship));
            const push = MAGNET.scatter / gap;
            this.rocks.push({
                x: point.x, y: point.y, vx: (point.x - this.ship.x) * push, vy: (point.y - this.ship.y) * push,
                variant: point.variant, pulled: false, loose: this.time + MAGNET.loose,
            });
        }
        this.carried = [];
    }
}
