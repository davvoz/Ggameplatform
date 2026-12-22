import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOSS, BOSSES } from '../js/config/Bosses.js';
import { ENEMIES } from '../js/config/Enemies.js';
import { DT } from '../js/config/Tuning.js';
import { Boss } from '../js/sim/Boss.js';
import { WIDTH, field } from './helpers.js';

const CLOSE = 1e-6;

/** The shot leaves the tip of its barrel and flies straight along it. */
function assertFromMuzzle(shot, pivotX, pivotY, length) {
    const dx = shot.x - pivotX;
    const dy = shot.y - pivotY;
    assert.ok(Math.abs(Math.hypot(dx, dy) - length) < CLOSE, 'it starts at the muzzle, a barrel length from the pivot');
    const cross = dx * shot.vy - dy * shot.vx;
    const along = dx * shot.vx + dy * shot.vy;
    assert.ok(Math.abs(cross) < 1e-3 && along > 0, 'it flies out along the barrel');
}

/**
 * Steps until the first shots are out, and gives them back where they were
 * fired: they have already flown for the rest of that step.
 */
function untilShot(world) {
    for (let i = 0; i < 1000 && world.shots.length === 0; i++) world.step(DT);
    return world.shots.map((shot) => ({ ...shot, x: shot.x - shot.vx * DT, y: shot.y - shot.vy * DT }));
}

function warden() {
    const world = field();
    const boss = new Boss('warden', WIDTH * BOSS.hold, 80);
    boss.mode = 'fight';
    world.enemies.push(boss);
    return { world, boss };
}

test('a gunner shoots from the tip of its barrel, along the barrel', () => {
    const world = field();
    const gunner = world.addEnemy('gunner', 300, 60);
    world.enemyFire(gunner);
    const { mount } = ENEMIES.gunner;
    assert.equal(world.shots.length, 1);
    assertFromMuzzle(world.shots[0], gunner.x + mount.x, gunner.y + mount.y, mount.length);
    assert.equal(gunner.shotAt, gunner.age, 'the view knows when to kick the barrel back');
});

test('each shot of a warden fan leaves its own barrel', () => {
    const { world, boss } = warden();
    const fired = untilShot(world);
    const { mounts, shots } = BOSSES.warden;
    assert.equal(fired.length, shots);
    fired.forEach((shot, i) => assertFromMuzzle(shot, boss.x + mounts[i].x, boss.y + mounts[i].y, mounts[i].length));
});

test('a warden fan never crosses its own barrels: the lowest barrel fires the lowest shot', () => {
    const { world } = warden();
    const turns = untilShot(world).map((shot) => Math.atan2(shot.vy, shot.vx));
    const heights = BOSSES.warden.mounts.map((mount) => mount.y);
    const downward = turns.map((angle) => Math.sin(angle));
    for (let i = 1; i < heights.length; i++) {
        assert.ok(heights[i] < heights[i - 1], 'mounts are listed lowest first');
        assert.ok(downward[i] < downward[i - 1], 'and each shot turns less downward than the one below it');
    }
});

test('the hive brings its drones out of its maws and spits from the middle one', () => {
    const world = field();
    const hive = new Boss('hive', WIDTH * BOSS.hold, 80);
    hive.mode = 'fight';
    world.enemies.push(hive);
    const [spit] = untilShot(world);
    const drones = world.enemies.filter((enemy) => enemy.kind === 'drone');
    const { maws, mount } = BOSSES.hive;
    assert.equal(drones.length, maws.length);
    drones.forEach((drone, i) => {
        assert.ok(Math.abs(drone.y - (hive.y + maws[i].y)) < 2, `drone ${i} comes out of its maw`);
        assert.ok(Math.abs(drone.x - (hive.x + maws[i].x)) < 2);
    });
    assert.ok(Math.hypot(spit.x - (hive.x + mount.x), spit.y - (hive.y + mount.y)) < CLOSE, 'the spit leaves the middle maw');
});

test('a boss tells how near its next attack is', () => {
    const { world, boss } = warden();
    assert.ok(boss.ready < 0.05);
    for (let t = 0; t < BOSSES.warden.every * 0.8; t += DT) world.step(DT);
    assert.ok(Math.abs(boss.ready - 0.8) < 0.05);
    untilShot(world);
    assert.ok(boss.ready < 0.05, 'after the attack it starts again');
});
