import { DT } from '../js/config/Tuning.js';
import { makeRng } from '../js/sim/math.js';
import { Terrain } from '../js/sim/Terrain.js';
import { World } from '../js/sim/World.js';

export const WIDTH = 390;

/** Ground of a known shape: `shape(column)` gives the heights of each column, spikes left out are none. */
export class Shaped extends Terrain {
    constructor(shape) {
        super(makeRng(1));
        this.shape = shape;
    }

    column(column) {
        return { floorSpike: 0, ceilingSpike: 0, ...this.shape(column) };
    }
}

/** An empty field over ground of a known shape. */
export function over(shape) {
    const world = field();
    world.terrain = new Shaped(shape);
    return world;
}

/** An empty field with the ship at (80, 90). */
export function field() {
    const world = new World({ width: WIDTH, spawn: false });
    world.ship.x = 80;
    world.ship.y = 90;
    world.steer(80, 90);
    return world;
}

export function run(world, seconds, each = () => {}) {
    const events = [];
    for (let t = 0; t < seconds; t += DT) {
        each(world);
        events.push(...world.step(DT));
    }
    return events;
}

export const count = (events, type) => events.filter((event) => event.type === type).length;

/** A world with `n` rocks already in orbit. */
export function loaded(n) {
    const world = field();
    for (let i = 0; i < n; i++) world.carried.push({ variant: 0 });
    return world;
}

/** An empty field whose run stands on the talents, these learned, then flies on (no fork). */
export function withTalents(...ids) {
    const world = field();
    world.state = 'talents';
    world.talents.points = 99;
    for (const id of ids) world.learn(id);
    world.talents.points = 0;
    world.state = 'play';
    world.takeEvents();
    return world;
}

/**
 * Flies a run stage after stage, each boss shot down the moment it shows,
 * the talents closed at once, the ship safe and taking the gate asked for
 * at each fork: 'up', 'down', or a list of them, one a fork, in order.
 * Calls `each` every step.
 */
/** a gate for every fork, the same one, or one by stop */
function pickWay(way, world) {
    if (typeof way === 'string') return way;
    if (Array.isArray(way)) return way[world.journey.depth];
    return way[world.journey.stop.id];
}

/** the ids of the stops a run has flown */
export const pathOf = (world) => world.journey.path.map(({ id }) => id);

export function flyRoute(world, way, seconds, each = () => {}) {
    return run(world, seconds, (w) => {
        w.ship.guard = 1;
        for (const boss of w.bosses) boss.hp = 0;
        if (w.state === 'talents') w.closeTalents();
        const now = pickWay(way, w);
        if (w.fork) w.steer(w.ship.x, now === 'up' ? 30 : 130);
        each(w);
    });
}
