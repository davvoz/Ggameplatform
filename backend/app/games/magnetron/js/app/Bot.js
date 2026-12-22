import { FORK } from '../config/Stages.js';
import { SHIP } from '../config/Tuning.js';
import { clamp, distance } from '../sim/math.js';

/** rocks it gathers before it goes hunting */
const HUNGER = 7;
const DANGER_AHEAD = 50;
const DANGER_WIDE = 16;
const DODGE = 40;
const AIM_WIDE = 14;
/** share of the screen it keeps to, from the left: past it enemies ram it */
const CAUTION = 0.6;
/** the talents it likes, first first: it learns down the hull branch, then the fire one */
const TASTE = ['armor', 'skids', 'armor', 'repair', 'heavy', 'splinter', 'blast', 'mirror', 'echo', 'reach', 'cargo'];
/** room it keeps from the ground */
const GROUND_ROOM = 12;
/** how far from the middle of the fork it flies past */
const FORK_SIDE = 34;

/**
 * A simple player for the title screen and the balance tests: grabs perks,
 * gathers rocks, lines up with an enemy, lets go, side-steps what comes at it
 * and keeps off the ground. On the talents it learns what it likes; at a
 * fork it takes the gate nearer the goal, or the checkpoint; the upper one
 * when both are as near.
 */
export class Bot {
    #letGo = false;

    /** @param {import('../sim/World.js').World} world */
    act(world) {
        if (world.state === 'talents') learnAll(world);
        if (world.state !== 'play') return;
        const goal = forkSide(world) ?? dodgeFrom(world) ?? nearestCapsule(world) ?? (world.load < HUNGER ? nearestRock(world) : null) ?? lineUp(world);
        const x = Math.min(goal.x, world.width * CAUTION);
        world.steer(x, keepOff(world, x, goal.y));
        if (!this.#letGo && shouldFire(world)) {
            world.release();
            this.#letGo = true;
            return;
        }
        this.#letGo = false;
        world.hold(true);
    }
}

const ahead = (world, thing) => thing.x - world.ship.x;

function learnAll(world) {
    for (const id of TASTE) world.learn(id);
    world.closeTalents();
}

/** At a fork, the side of the gate nearer the goal, well clear of the wedge. */
function forkSide(world) {
    const { fork, ship } = world;
    if (!fork || fork.taken) return null;
    const up = fork.up.aim.left <= fork.down.aim.left;
    return { x: ship.x, y: up ? FORK.y - FORK_SIDE : FORK.y + FORK_SIDE };
}

/** A height clear of the ground, ahead and under the ship. */
function keepOff(world, x, y) {
    const spots = [x, world.ship.x, world.ship.x + 20].map((at) => world.openAt(at));
    const top = Math.max(...spots.map((spot) => spot.top)) + GROUND_ROOM + SHIP.radius;
    const bottom = Math.min(...spots.map((spot) => spot.bottom)) - GROUND_ROOM - SHIP.radius;
    return top < bottom ? clamp(y, top, bottom) : (top + bottom) / 2;
}

function dodgeFrom(world) {
    const { ship } = world;
    const danger = [...world.shots, ...world.enemies].find((thing) => {
        const gap = ahead(world, thing);
        return gap > -6 && gap < DANGER_AHEAD && Math.abs(thing.y - ship.y) < DANGER_WIDE;
    });
    if (!danger) return null;
    const away = danger.y > ship.y ? -1 : 1;
    const flip = ship.y + away * DODGE < 10 || ship.y + away * DODGE > world.height - 10;
    return { x: ship.x - 10, y: ship.y + (flip ? -away : away) * DODGE };
}

/** A perk is always worth a detour, if it is not behind the ship. */
function nearestCapsule(world) {
    return world.capsules.find((capsule) => ahead(world, capsule) > -10 && capsule.x < world.width - 10) ?? null;
}

function nearestRock(world) {
    const free = world.rocks.filter((rock) => ahead(world, rock) > -10 && !rock.pulled);
    if (free.length === 0) return null;
    return free.reduce((best, rock) => (distance(rock, world.ship) < distance(best, world.ship) ? rock : best));
}

function lineUp(world) {
    const target = world.enemies.filter((enemy) => ahead(world, enemy) > 20).sort((a, b) => a.x - b.x)[0];
    return { x: world.width * 0.2, y: target ? target.y : world.height / 2 };
}

function shouldFire(world) {
    if (world.load === 0) return false;
    const enough = world.load >= HUNGER ? 2 : 1;
    const inLine = world.enemies.filter((enemy) => ahead(world, enemy) > 10 && Math.abs(enemy.y - world.ship.y) < AIM_WIDE + world.orbitRadius);
    return inLine.length >= enough || (inLine.length > 0 && world.load >= 3 && ahead(world, inLine[0]) < 90);
}
