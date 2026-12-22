import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENEMIES } from '../js/config/Enemies.js';
import { PERK_POWER, PERKS } from '../js/config/Perks.js';
import { COMBO, MAGNET, SHIP } from '../js/config/Tuning.js';
import { Combo } from '../js/sim/Combo.js';
import { count, field, loaded, run } from './helpers.js';

const kills = (events) => events.filter((event) => event.type === 'kill');

/** One rock thrown straight at a still drone level with the ship. */
function shootDrone(world, x = 200) {
    world.carried = [{ variant: 0 }];
    world.spin = 0;
    world.addEnemy('drone', x, 90).speed = 0;
    world.release();
    return run(world, 0.5);
}

/** A still enemy of this kind, for the volley tests. */
function still(world, kind, x, y) {
    const enemy = world.addEnemy(kind, x, y);
    enemy.speed = 0;
    return enemy;
}

test('kills in a row raise the combo multiplier every few kills', () => {
    const world = field();
    const events = [];
    for (let i = 0; i <= COMBO.perStep; i++) events.push(...shootDrone(world));
    assert.deepEqual(kills(events).map((kill) => kill.multiplier), [1, 1, 1, 1, 2, 2]);
    assert.equal(count(events, 'comboUp'), 1);
    assert.equal(world.score, ENEMIES.drone.points * (4 + 2 * 2));
    assert.equal(world.combo.best, COMBO.perStep + 1);
});

test('a combo ends when no kill comes in time, and on a hit', () => {
    const world = field();
    shootDrone(world);
    assert.equal(world.combo.count, 1);
    assert.equal(count(run(world, COMBO.window), 'comboLost'), 1);
    assert.equal(world.combo.count, 0);
    shootDrone(world);
    world.shots.push({ x: world.ship.x + 10, y: world.ship.y, vx: -100, vy: 0 });
    assert.equal(count(run(world, 0.3), 'comboLost'), 1);
    assert.equal(world.combo.count, 0);
});

test('the combo multiplier stops at its top', () => {
    const combo = new Combo();
    for (let i = 0; i < 100; i++) combo.add();
    assert.equal(combo.multiplier, COMBO.maxMultiplier);
    assert.equal(combo.best, 100);
});

test('the magnet pulls a capsule in and its perk starts, even with a full orbit', () => {
    const world = loaded(MAGNET.capacity);
    world.hold(true);
    world.addCapsule(110, 90, 'pierce');
    const events = run(world, 0.5);
    assert.equal(count(events, 'perk'), 1);
    assert.ok(world.perks.has('pierce'));
    assert.equal(world.capsules.length, 0);
    assert.equal(world.load, MAGNET.capacity);
});

test('a capsule drifts by while the magnet is off', () => {
    const world = field();
    world.addCapsule(110, 90, 'triple');
    run(world, 5);
    assert.equal(world.perks.has('triple'), false);
    assert.equal(world.capsules.length, 0);
});

test('a timed perk runs out', () => {
    const world = field();
    world.perks.start('triple');
    const events = run(world, PERKS.triple.duration + 0.1);
    assert.equal(count(events, 'perkEnd'), 1);
    assert.equal(world.perks.has('triple'), false);
});

test('mega magnet reaches farther', () => {
    const far = MAGNET.range * 1.3;
    const plain = field();
    plain.hold(true);
    plain.addRock(80 + far, 90, 0, 0);
    run(plain, 0.5);
    const mega = field();
    mega.perks.start('magnet');
    mega.hold(true);
    mega.addRock(80 + far, 90, 0, 0);
    run(mega, 0.5);
    assert.equal(plain.load, 0);
    assert.equal(mega.load, 1);
});

test('a piercing rock goes through every enemy in its way', () => {
    const world = field();
    world.perks.start('pierce');
    for (const x of [160, 220, 280]) still(world, 'drone', x, 90);
    world.carried = [{ variant: 0 }];
    world.spin = 0;
    world.release();
    assert.deepEqual(kills(run(world, 1)).map((kill) => kill.chain), [1, 2, 3]);
});

test('triple throws three rocks for each one carried', () => {
    const world = loaded(2);
    world.perks.start('triple');
    world.release();
    assert.equal(world.volleys.length, 6);
});

test('a homing rock turns towards an enemy off its line', () => {
    const shoot = (homing) => {
        const world = field();
        if (homing) world.perks.start('homing');
        still(world, 'drone', 250, 130);
        world.carried = [{ variant: 0 }];
        world.spin = 0;
        world.release();
        return kills(run(world, 1)).length;
    };
    assert.equal(shoot(false), 0);
    assert.equal(shoot(true), 1);
});

test('the shield takes one hit: no heart lost, the orbit stays', () => {
    const world = loaded(3);
    world.perks.shield = true;
    still(world, 'drone', 84, 90);
    const events = run(world, 0.1);
    assert.equal(count(events, 'shieldBreak'), 1);
    assert.equal(world.ship.hull, SHIP.hull);
    assert.equal(world.load, 3);
    assert.equal(world.perks.shield, false);
});

test('nova blows up every enemy on screen as one chain and clears the shots', () => {
    const world = field();
    for (const x of [150, 200, 250]) still(world, 'drone', x, 30);
    const hidden = still(world, 'drone', world.width + 30, 30);
    world.shots.push({ x: 300, y: 140, vx: 0, vy: 0 });
    world.hold(true);
    world.addCapsule(100, 90, 'nova');
    const events = run(world, 0.3);
    assert.equal(count(events, 'nova'), 1);
    assert.deepEqual(kills(events).map((kill) => kill.chain), [1, 2, 3]);
    assert.equal(world.shots.length, 0);
    assert.equal(hidden.dead, false);
});

test('slow-mo slows enemies down, not the ship', () => {
    const travel = (slow) => {
        const world = field();
        if (slow) world.perks.start('slow');
        const drone = world.addEnemy('drone', 300, 30);
        run(world, 0.5);
        return 300 - drone.x;
    };
    assert.ok(Math.abs(travel(true) / travel(false) - PERK_POWER.slow) < 0.01);
});

test('a tank leaves a capsule, and so does every long combo', () => {
    const world = field();
    still(world, 'tank', 200, 90).hp = 1;
    world.carried = [{ variant: 0 }];
    world.spin = 0;
    world.release();
    assert.equal(count(run(world, 0.5), 'drop'), 1);
    world.capsules = [];
    world.combo.count = COMBO.dropEvery - 1;
    world.combo.timer = COMBO.window;
    assert.equal(count(shootDrone(world), 'drop'), 1);
});
