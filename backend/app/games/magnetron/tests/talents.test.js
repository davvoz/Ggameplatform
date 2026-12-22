import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENEMIES } from '../js/config/Enemies.js';
import { TALENTS } from '../js/config/Talents.js';
import { MAGNET, SHIP } from '../js/config/Tuning.js';
import { Talents } from '../js/sim/Talents.js';
import { Shaped, count, field, run, withTalents } from './helpers.js';

const rich = () => {
    const talents = new Talents();
    talents.points = 99;
    return talents;
};

test('a branch opens from the top: each tier needs one of the tier above', () => {
    const talents = rich();
    assert.equal(talents.blocker('cargo'), 'locked');
    assert.equal(talents.learn('cargo'), 0);
    assert.equal(talents.learn('reach'), 1);
    assert.equal(talents.blocker('cargo'), null);
    talents.learn('cargo');
    assert.equal(talents.blocker('well'), 'locked');
});

test('the two talents of a third tier shut each other out', () => {
    const talents = rich();
    talents.learn('heavy');
    talents.learn('splinter');
    assert.equal(talents.learn('blast'), 1);
    assert.equal(talents.blocker('pierce'), 'shut');
    assert.equal(talents.blocker('echo'), null);
});

test('talents cost points, and stop at their top rank', () => {
    const talents = new Talents();
    talents.points = 1;
    assert.equal(talents.learn('armor'), 1);
    assert.equal(talents.points, 0);
    assert.equal(talents.blocker('armor'), 'points');
    talents.points = 5;
    talents.learn('armor');
    assert.equal(talents.blocker('armor'), 'max');
    assert.equal(talents.anyOpen, true);
});

test('talents are learned only while the run stands on them', () => {
    const world = field();
    world.talents.points = 3;
    assert.equal(world.learn('reach'), 0);
    world.state = 'talents';
    assert.equal(world.learn('reach'), 1);
    assert.equal(count(world.takeEvents(), 'learn'), 1);
    assert.equal(world.closeTalents(), true);
    assert.equal(world.state, 'play');
    assert.ok(world.fork, 'the fork comes in');
    assert.equal(world.talents.points, 2);
});

test('reach and cargo: a farther magnet and a bigger orbit', () => {
    assert.ok(withTalents('reach').magnetRange > field().magnetRange);
    assert.equal(withTalents('reach', 'cargo', 'cargo').capacity, MAGNET.capacity + 2 * TALENTS.cargo.rocks);
});

test('armor: one more heart, and one mended', () => {
    const world = field();
    world.ship.hull = 1;
    world.state = 'talents';
    world.talents.points = 1;
    world.learn('armor');
    assert.equal(world.ship.maxHull, SHIP.hull + 1);
    assert.equal(world.ship.hull, 2);
});

test('blade orbit: a rock in orbit smashes a drone it touches, and is used up', () => {
    const world = withTalents('reach', 'cargo', 'blades');
    for (let i = 0; i < 4; i++) world.carried.push({ variant: 0 });
    world.addEnemy('drone', 80 + world.orbitRadius, 90).speed = 0;
    const events = run(world, 1);
    assert.equal(count(events, 'kill'), 1);
    assert.equal(count(events, 'hurt'), 0);
    assert.ok(world.load < 4);
});

test('shot eater: a held magnet turns a shot into a rock in orbit', () => {
    const world = withTalents('reach', 'cargo', 'eater');
    world.shots.push({ x: 130, y: 90, vx: -95, vy: 0 });
    world.hold(true);
    const events = run(world, 1);
    assert.equal(count(events, 'eat'), 1);
    assert.equal(world.load, 1);
    assert.equal(world.ship.hull, SHIP.hull);
});

test('gravity well: foes in range of a held magnet crawl', () => {
    const plain = field();
    const slowed = withTalents('reach', 'cargo', 'blades', 'well');
    for (const world of [plain, slowed]) {
        world.addEnemy('drone', 110, 60);
        world.hold(true);
        run(world, 0.2);
    }
    assert.ok(slowed.enemies[0].x > plain.enemies[0].x + 3);
});

test('heavy rocks hit tough foes harder, small ones the same', () => {
    const world = withTalents('heavy', 'heavy');
    const tank = world.addEnemy('tank', 160, 90);
    tank.speed = 0;
    world.carried = [{ variant: 0 }];
    world.spin = 0;
    world.release();
    run(world, 0.6);
    assert.equal(tank.hp, ENEMIES.tank.hp - 3);
});

test('splinters: a rock that kills breaks in two shards that can kill again', () => {
    const world = withTalents('heavy', 'splinter');
    world.addEnemy('drone', 160, 90).speed = 0;
    world.addEnemy('drone', 200, 90 + 40 * 130 / 272).speed = 0;
    world.carried = [{ variant: 0 }];
    world.spin = 0;
    world.release();
    const events = run(world, 0.8);
    assert.equal(count(events, 'splinter'), 1);
    assert.equal(count(events, 'kill'), 2);
    assert.equal(events.filter((event) => event.type === 'kill')[1].chain, 2, 'the shard keeps the chain');
});

test('explosive rocks hurt what stands around the hit', () => {
    const world = withTalents('heavy', 'splinter', 'blast');
    world.addEnemy('drone', 160, 90).speed = 0;
    world.addEnemy('drone', 165, 104).speed = 0;
    world.carried = [{ variant: 0 }];
    world.spin = 0;
    world.release();
    const events = run(world, 0.5);
    assert.equal(count(events, 'blast'), 1);
    assert.equal(count(events, 'kill'), 2);
});

test('piercing rocks go through every foe in line', () => {
    const world = withTalents('heavy', 'splinter', 'pierce');
    for (const x of [150, 190, 230]) world.addEnemy('drone', x, 90).speed = 0;
    world.carried = [{ variant: 0 }];
    world.spin = 0;
    world.release();
    assert.equal(count(run(world, 0.8), 'kill'), 3);
});

test('echo: every volley is thrown a second time', () => {
    const world = withTalents('heavy', 'splinter', 'pierce', 'echo');
    world.carried = [{ variant: 0 }, { variant: 1 }];
    world.release();
    const events = run(world, 0.5);
    assert.equal(count(events, 'echo'), 1);
    assert.equal(world.volleys.length, 4);
});

test('skids: spikes no longer hurt', () => {
    const world = withTalents('armor', 'skids');
    world.terrain = new Shaped(() => ({ floor: 137, ceiling: -24, floorSpike: 3, ceilingSpike: 0 }));
    world.steer(80, 158);
    const events = run(world, 1);
    assert.ok(count(events, 'skid') > 0);
    assert.equal(count(events, 'hurt'), 0);
});

test('repair bots: a heart back after every boss', () => {
    const world = withTalents('armor', 'skids', 'repair');
    world.ship.hull = 1;
    world.reward({ talents: 1, heal: 0 });
    assert.equal(world.ship.hull, 2);
});

test('last stand: once, the last hit leaves the ship alive and sets off a nova', () => {
    const world = withTalents('armor', 'skids', 'stand');
    world.ship.hull = 1;
    world.addEnemy('drone', 80, 90).speed = 0;
    let events = run(world, 0.1);
    assert.equal(count(events, 'stand'), 1);
    assert.equal(count(events, 'nova'), 1);
    assert.equal(world.state, 'play');
    world.ship.guard = 0;
    world.addEnemy('drone', 80, 90).speed = 0;
    events = run(world, 0.1);
    assert.equal(count(events, 'death'), 1, 'only once a run');
});

test('mirror: a blocked shot flies back as a rock, and the rock in orbit stays', () => {
    const world = withTalents('armor', 'skids', 'stand', 'mirror');
    world.carried = [{ variant: 0 }];
    world.spin = 0;
    const [point] = world.orbitPoints();
    world.shots.push({ x: point.x + 20, y: point.y, vx: -100, vy: 0 });
    const events = run(world, 0.25, (w) => { w.spin = 0; });
    assert.equal(count(events, 'mirror'), 1);
    assert.equal(world.load, 1);
    assert.ok(world.volleys.some((rock) => rock.vx > 0));
});
