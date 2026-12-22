import { BOSS } from '../config/Bosses.js';
import { FORK, ROUTE } from '../config/Stages.js';
import { MapRoute } from './routes.js';

/** seconds before the boss when the ground turns flat and wide for the fight */
const CALM_LEAD = 3;
/** how far past the left edge the fork goes before it is forgotten */
const FORK_GONE = 20;

/**
 * The way through the run, one stop of its route after another (see
 * routes.js): the sectors of a mission's map, or the endless stages of
 * SURVIVOR. Each stop is a stage, and goes in legs:
 *
 * - fly: waves come, until the stage's time is up;
 * - boss: no waves, until every boss of the stage is down;
 * - outro: a breath for the blast; then the stage clear and its rewards;
 * - cleared: a breath for the rewards; then, if the stop says so, the run
 *   stands still on the talents (the world's state is 'talents'), after a
 *   checkpoint in SURVIVOR;
 * - fork: the wedge flies in; the side of it the ship is on when its tip
 *   passes picks the next stop.
 *
 * After the bosses of a mission's goal the run is won.
 */
export class Journey {
    /** @type {import('./routes.js').Stop} the stage being flown */
    stop;
    /** stages deep in the game, for the pace and the bosses */
    depth;
    /** @type {import('./threat.js').Threat} how hard this stage is, on the route's curve */
    threat;
    /** 'fly', 'boss', 'outro', 'cleared', 'talents', 'fork' or 'done' */
    leg = 'fly';
    /** @type {{x: number, up: import('./routes.js').Stop, down: import('./routes.js').Stop, taken: 'up' | 'down' | null} | null} the wedge and the stops past its gates, while on screen */
    fork = null;
    /** @type {import('./routes.js').Stop[]} every stop flown so far, in order */
    path;
    #legStarted = 0;
    #legEnds = ROUTE.stageTime;
    #calm = false;

    /** @param {MapRoute | import('./routes.js').SurvivorRoute} [route] where the run goes: the first mission by default */
    constructor(route = new MapRoute()) {
        this.route = route;
        this.stop = route.start;
        this.depth = route.depth;
        this.threat = route.threat(this.depth, this.stop);
        this.path = [this.stop];
    }

    get stage() {
        return { band: this.stop.band, depth: this.depth, stop: this.stop, threat: this.threat };
    }

    /** the number of this stage in the run, from 1 */
    get number() {
        return this.path.length;
    }

    /** the mission whose world is being flown */
    get mission() {
        return this.stop.mission;
    }

    /** whether this is the goal: the end of the run */
    get final() {
        return this.stop.goal;
    }

    get wavesOn() {
        return this.leg === 'fly';
    }

    /** share of the stage's waves flown, 1 once its boss is out */
    share(time) {
        return this.leg === 'fly' ? (time - this.#legStarted) / ROUTE.stageTime : 1;
    }

    /** @param {import('./World.js').World} world */
    step(dt, world) {
        this.#moveFork(dt, world);
        if (this.leg === 'fly') this.#fly(world);
        else if (this.leg === 'boss' && world.bosses.length === 0) this.#bossesDown(world);
        else if (this.leg === 'outro' && world.time >= this.#legEnds) this.#clear(world);
        else if (this.leg === 'cleared' && world.time >= this.#legEnds) this.#afterClear(world);
    }

    /** The talents are done, or there were none: the fork comes in. */
    toFork(world) {
        this.leg = 'fork';
        const { up, down } = this.route.ways(this.stop);
        this.fork = { x: world.width + FORK.ahead, up, down, taken: null };
        world.emit('forkIn', { up: up.id, down: down.id });
    }

    /** Whether a point is inside the wedge. */
    forkSolid(x, y) {
        const fork = this.fork;
        if (!fork || x < fork.x || x > fork.x + FORK.length) return false;
        return Math.abs(y - FORK.y) < Journey.forkHalf(x - fork.x);
    }

    /** Half the wedge's height at this distance from its tip. */
    static forkHalf(along) {
        return Math.min(FORK.half, along * FORK.flare);
    }

    /** Whether a round thing overlaps the wedge. */
    forkTouches(x, y, radius) {
        return [[0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius]]
            .some(([dx, dy]) => this.forkSolid(x + dx, y + dy));
    }

    #fly(world) {
        if (!this.#calm && world.time >= this.#legEnds - CALM_LEAD) {
            this.#calm = true;
            world.terrain.setProfile(this.stage.band.terrain, { calm: true });
        }
        if (world.time < this.#legEnds) return;
        this.leg = 'boss';
        world.bossIn(this.stop.bosses, this.depth, this.threat.boss);
    }

    #bossesDown(world) {
        this.leg = 'outro';
        this.#legEnds = world.time + (this.final ? BOSS.finale : BOSS.outro);
    }

    /** The stage is cleared: its rewards, and after a breath what comes next; or, at the goal, the end of the run. */
    #clear(world) {
        if (this.final) {
            this.leg = 'done';
            world.win();
            return;
        }
        const { reward } = this.stage.band;
        world.reward(this.threat.bandHeal ? reward : { ...reward, heal: 0 });
        this.leg = 'cleared';
        this.#legEnds = world.time + BOSS.cleared;
    }

    #afterClear(world) {
        if (this.stop.checkpoint) world.checkpoint(this.threat.checkpointHeal);
        if (this.stop.talents) {
            this.leg = 'talents';
            world.openTalents();
        } else {
            this.toFork(world);
        }
    }

    #moveFork(dt, world) {
        const fork = this.fork;
        if (!fork) return;
        fork.x -= FORK.speed * dt;
        if (!fork.taken && fork.x <= world.ship.x) {
            fork.taken = world.ship.y < FORK.y ? 'up' : 'down';
            this.#next(world, fork.taken);
        }
        if (fork.x + FORK.length < -FORK_GONE) this.fork = null;
    }

    /** A new stage, at the stop past the gate the ship flew through. */
    #next(world, way) {
        const stop = this.fork[way];
        const climb = stop.row - this.stop.row;
        this.depth += 1;
        this.stop = stop;
        this.threat = this.route.threat(this.depth, stop);
        this.path.push(stop);
        this.leg = 'fly';
        this.#calm = false;
        this.#legStarted = world.time;
        this.#legEnds = world.time + ROUTE.stageTime;
        world.enterStage(this.stage, climb < 0 || (climb === 0 && way === 'up'));
    }
}
