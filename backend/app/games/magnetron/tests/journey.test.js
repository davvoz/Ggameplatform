import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOSS } from '../js/config/Bosses.js';
import { MISSIONS } from '../js/config/Mission.js';
import { BANDS, FORK, ROUTE } from '../js/config/Stages.js';
import { SHIP } from '../js/config/Tuning.js';
import { gates, gatesToGoal, missionOf, rowOf, sector, ways } from '../js/sim/Sectors.js';
import { MapRoute } from '../js/sim/routes.js';
import { Spawner } from '../js/sim/Spawner.js';
import { World } from '../js/sim/World.js';
import { missionThreat } from '../js/sim/threat.js';
import { WIDTH, count, field, flyRoute, pathOf, run } from './helpers.js';

const [MISSION] = MISSIONS;

/** seconds to fly one whole stage when each boss falls at once: waves, outro, stage clear, fork */
const STAGE = ROUTE.stageTime + BOSS.outro + BOSS.cleared + 8;
/** the gates of the shortest way down to the core: C, F, L, K, CORE */
const TO_CORE = { A: 'down', C: 'down', F: 'down', L: 'up', K: 'down' };

const routes = (events) => events.filter((event) => event.type === 'route');

test('the map holds together: every gate leads to a sector, the upper one never lower, the lower one never higher', () => {
    for (const { from, to, way } of gates()) {
        assert.ok(sector(to), `${from} ${way} leads to ${to}`);
        if (way === 'up') assert.ok(rowOf(to) <= rowOf(from), `${from} up to ${to}`);
        else assert.ok(rowOf(to) >= rowOf(from), `${from} down to ${to}`);
    }
    for (const id of Object.keys(MISSION.sectors)) assert.equal(ways(id) === null, id === MISSION.goal, id);
});

test('the core can be reached from every sector, six sectors at least from the start, and some gates lead back', () => {
    for (const id of Object.keys(MISSION.sectors)) assert.ok(Number.isFinite(gatesToGoal(id)), `${id} is no dead end`);
    assert.equal(gatesToGoal(MISSION.start), 5);
    assert.ok(gates().some(({ from, to }) => sector(to).col < sector(from).col));
    assert.equal(gatesToGoal(MISSION.goal), 0);
});

test('after the talents the fork comes in, and the side the ship is on picks the gate', () => {
    for (const way of ['up', 'down']) {
        const world = field();
        const events = flyRoute(world, way, STAGE);
        const [route] = routes(events);
        const next = ways(MISSION.start)[way];
        assert.equal(count(events, 'forkIn'), 1);
        assert.equal(route.sector, next, `${way} leads to ${next}`);
        assert.deepEqual(pathOf(world), [MISSION.start, next]);
        assert.equal(world.stage.band.id, sector(next).band);
    }
});

test('the wedge is solid: flying into it hurts', () => {
    const world = field();
    flyRoute(world, 'down', ROUTE.stageTime + BOSS.outro + BOSS.cleared + 0.2);
    assert.ok(world.fork, 'the talents were closed and the fork is coming');
    world.ship.guard = 0;
    const events = run(world, 10, (w) => w.steer(w.ship.x, FORK.y));
    assert.ok(events.some((event) => event.type === 'crash' && event.kind === 'ground'));
    assert.ok(world.ship.hull < SHIP.hull);
});

test('going down leads to the ground and the caverns, and pays more talent points', () => {
    const world = field();
    const events = flyRoute(world, 'down', STAGE * 3);
    assert.deepEqual(routes(events).map((route) => route.band), ['surface', 'caverns', 'caverns']);
    const paid = events.filter((event) => event.type === 'stageClear').map((event) => event.talents);
    assert.deepEqual(paid, [1, 2, 3]);
    assert.equal(world.talents.points, 6, 'unspent points are kept');
});

test('down in the tunnels the way loops: down from L leads back to F', () => {
    const world = field();
    const events = flyRoute(world, 'down', STAGE * 4);
    assert.deepEqual(routes(events).map((route) => route.sector), ['C', 'F', 'L', 'F']);
    assert.equal(world.state, 'play');
});

test('each altitude brings its own boss', () => {
    const world = field();
    const bosses = [];
    flyRoute(world, 'up', STAGE * 2, (w) => {
        if (w.boss && bosses.at(-1) !== w.boss.kind) bosses.push(w.boss.kind);
    });
    assert.deepEqual(bosses.slice(0, 2), [BANDS[1].boss, BANDS[0].boss]);
});

/** on the second map, the shortest way down to the forge: M, O, R, U, X, FORGE */
const TO_FORGE = { M: 'down', O: 'down', R: 'down', U: 'down', X: 'up' };

test('the second map holds together too, on letters of its own, and its forge is five gates away', () => {
    const [, second] = MISSIONS;
    for (const { from, to, way } of gates(second)) {
        assert.equal(missionOf(to), second, `${from} ${way} stays on the map`);
        if (way === 'up') assert.ok(rowOf(to) <= rowOf(from), `${from} up to ${to}`);
        else assert.ok(rowOf(to) >= rowOf(from), `${from} down to ${to}`);
    }
    for (const id of Object.keys(second.sectors)) {
        assert.ok(!(id in MISSION.sectors), `${id} is not on the first map`);
        assert.ok(Number.isFinite(gatesToGoal(id)), `${id} is no dead end`);
    }
    assert.equal(second.start, 'M', 'it goes on from the letter after the first map\'s last');
    assert.equal(gatesToGoal(second.start), 5);
    assert.ok(gates(second).some(({ from, to }) => sector(to).col < sector(from).col), 'some gates lead back');
});

test('the core ends the first mission, won: each heart left is worth points', () => {
    const world = field();
    const events = flyRoute(world, TO_CORE, STAGE * 6);
    assert.deepEqual(pathOf(world), ['A', 'C', 'F', 'L', 'K', 'CORE']);
    assert.equal(world.state, 'won');
    assert.equal(count(events, 'won'), 1);
    assert.ok(world.score >= world.ship.hull * 500);
});

test('the second mission is a run of its own: from M, no talents, as deep as its map says', () => {
    const world = new World({ width: WIDTH, spawn: false, route: new MapRoute(MISSIONS[1]) });
    assert.equal(world.journey.stop.id, 'M');
    assert.equal(world.stage.band.id, 'wrecks');
    assert.equal(world.journey.depth, MISSIONS[1].depth);
    assert.equal(world.talents.points, 0);
    assert.equal(world.ship.maxHull, SHIP.hull);
});

test('the forge ends the second mission, won, after its pairs and its trio of bosses', () => {
    const world = new World({ width: WIDTH, spawn: false, route: new MapRoute(MISSIONS[1]) });
    world.ship.x = 80;
    const events = flyRoute(world, TO_FORGE, STAGE * 7);
    assert.deepEqual(pathOf(world), ['M', 'O', 'R', 'U', 'X', 'FORGE']);
    assert.equal(world.state, 'won');
    assert.equal(count(events, 'won'), 1);
    assert.equal(count(events, 'bossIn'), 6);
    assert.equal(count(events, 'bossDown'), 2 + 1 + 2 + 2 + 2 + 3, 'the pairs of the wrecks and the foundry, the forge and its sentries');
});

test('the belt mends a heart when cleared; deep space rains perks', () => {
    const world = field();
    world.ship.hull = 1;
    const events = flyRoute(world, 'up', ROUTE.stageTime + BOSS.outro + 0.2);
    assert.equal(events.find((event) => event.type === 'stageClear').heal, 1);
    assert.ok(BANDS[0].capsuleEvery < BANDS[1].capsuleEvery);
});

test('deeper stages send waves sooner and faster enemies', () => {
    assert.ok(Spawner.waveEvery(missionThreat(4), 0) < Spawner.waveEvery(missionThreat(0), 0));
    const world = field();
    flyRoute(world, 'down', STAGE * 2);
    assert.ok(world.pace > 1);
    assert.ok(world.addEnemy('drone', 0, 0).speed > world.enemies[0].def.speed);
});
