import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOSS } from '../js/config/Bosses.js';
import { MISSIONS } from '../js/config/Mission.js';
import { ROUTE } from '../js/config/Stages.js';
import { CHECKPOINT } from '../js/config/Survivor.js';
import { SurvivorRoute } from '../js/sim/routes.js';
import { rowOf } from '../js/sim/Sectors.js';
import { World } from '../js/sim/World.js';
import { WIDTH, count, flyRoute } from './helpers.js';

/** seconds to fly one whole stage when each boss falls at once: waves, outro, stage clear, fork */
const STAGE = ROUTE.stageTime + BOSS.outro + BOSS.cleared + 8;

function survivor(route = new SurvivorRoute()) {
    const world = new World({ width: WIDTH, spawn: false, route });
    world.ship.x = 80;
    world.ship.y = 90;
    return world;
}

/** Walks a route from its start, always the same way, for so many stops. */
function walk(route, way, stops) {
    const path = [route.start];
    while (path.length < stops) path.push(route.ways(path.at(-1))[way]);
    return path;
}

test('survivor starts in the first world, at the altitude of its mission\'s start, with the checkpoint ahead', () => {
    const { start } = new SurvivorRoute();
    assert.equal(start.mission, MISSIONS[0]);
    assert.equal(start.row, rowOf(MISSIONS[0].start));
    assert.equal(start.title, 'STAGE 1');
    assert.equal(start.goal, false);
    assert.deepEqual(start.aim, { name: 'CHECKPOINT', left: CHECKPOINT.every - 1 });
    assert.equal(start.talents, false);
});

test('the fork moves one altitude up or down, and stops at the top and the bottom', () => {
    const route = new SurvivorRoute();
    const ups = walk(route, 'up', 3).map(({ row }) => row);
    const downs = walk(route, 'down', 3).map(({ row }) => row);
    assert.deepEqual(ups, [1, 0, 0]);
    assert.deepEqual(downs, [1, 2, 3]);
    assert.equal(route.ways(walk(route, 'down', 3).at(-1)).down.row, 3, 'nothing under the lowest');
});

test('each world lasts CHECKPOINT.every stages; past its checkpoint the next world, at the same altitude, and round again', () => {
    const route = new SurvivorRoute();
    const every = CHECKPOINT.every;
    const path = walk(route, 'down', every * (MISSIONS.length + 1));
    path.forEach((stop, i) => {
        assert.equal(stop.mission, MISSIONS[Math.floor(i / every) % MISSIONS.length], stop.title);
        assert.equal(stop.checkpoint, (i + 1) % every === 0, stop.title);
        assert.equal(stop.band.id, stop.mission.bands[stop.row]);
    });
    const crossing = path[every];
    assert.equal(crossing.row, Math.min(path[every - 1].row + 1, crossing.mission.bands.length - 1));
});

test('a world added to the missions joins survivor by itself, in its turn', () => {
    const extra = { ...MISSIONS[1], number: 3, label: 'TEST WORLD' };
    const route = new SurvivorRoute([...MISSIONS, extra], { every: 2 });
    const worlds = walk(route, 'up', 8).map(({ mission }) => mission.number);
    assert.deepEqual(worlds, [1, 1, 2, 2, 3, 3, 1, 1]);
});

test('points pile up stage after stage; the talents open only at the checkpoint, with a heart mended', () => {
    const world = survivor();
    world.ship.hull = 1;
    const events = flyRoute(world, 'down', STAGE * CHECKPOINT.every - 6);
    const paid = events.filter((event) => event.type === 'stageClear').map((event) => event.talents);
    assert.equal(paid.length, CHECKPOINT.every);
    assert.equal(count(events, 'talents'), 1, 'one talent tree, at the checkpoint');
    const checkpoint = events.find((event) => event.type === 'checkpoint');
    assert.ok(checkpoint, 'the checkpoint came');
    assert.equal(checkpoint.points, paid.reduce((sum, points) => sum + points, 0), 'all the points of the world to spend');
    assert.ok(checkpoint.heal >= 1);
});

test('survivor never ends won: after the checkpoint it flies the next world, deeper and faster', () => {
    const world = survivor();
    const events = flyRoute(world, 'up', STAGE * (CHECKPOINT.every + 1));
    assert.equal(world.state, 'play');
    assert.equal(count(events, 'won'), 0);
    const { path } = world.journey;
    assert.ok(path.length > CHECKPOINT.every, 'past the checkpoint');
    assert.equal(path[CHECKPOINT.every - 1].mission, MISSIONS[0]);
    assert.equal(path[CHECKPOINT.every].mission, MISSIONS[1]);
    assert.ok(world.pace > 1);
    const titles = events.filter((event) => event.type === 'route').map((event) => event.title);
    assert.deepEqual(titles.slice(0, 3), ['STAGE 2', 'STAGE 3', 'STAGE 4']);
});
