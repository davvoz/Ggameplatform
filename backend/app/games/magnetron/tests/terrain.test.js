import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOSS, BOSSES } from '../js/config/Bosses.js';
import { ENEMIES } from '../js/config/Enemies.js';
import { GROUND, TERRAIN } from '../js/config/Terrain.js';
import { SHIP } from '../js/config/Tuning.js';
import { makeRng } from '../js/sim/math.js';
import { sectorStop } from '../js/sim/Sectors.js';
import { Terrain, toothAt } from '../js/sim/Terrain.js';
import { World } from '../js/sim/World.js';
import { WIDTH, count, field, loaded, over, run } from './helpers.js';

const FLOOR = 140;
const flat = () => ({ floor: FLOOR, ceiling: -24 });
/** a wall of rock from the floor up to y 40, at columns 170 to 190 */
const wall = (column) => ({ floor: column >= 170 && column <= 190 ? 40 : FLOOR, ceiling: -24 });

/** Flies made ground for a while and gives the heights it had on screen. */
function sample(profile, seconds = 30) {
    const terrain = new Terrain(makeRng(4));
    terrain.setProfile(profile);
    const seen = [];
    for (let t = 0; t < seconds; t += 1 / 60) {
        terrain.step(1 / 60, WIDTH);
        seen.push(terrain.column(Math.floor(terrain.scrolled + WIDTH)));
    }
    return seen.slice(seen.length / 2);
}

test('the surface has a floor in its range, the caverns a floor and a roof with room between', () => {
    for (const { floor, ceiling } of sample({ floor: true, ceiling: false })) {
        assert.ok(floor >= TERRAIN.floor.high && floor <= TERRAIN.floor.low, `floor at ${floor}`);
        assert.equal(ceiling, TERRAIN.none.ceiling);
    }
    for (const { floor, ceiling } of sample({ floor: true, ceiling: true })) {
        assert.ok(ceiling >= TERRAIN.ceiling.high && ceiling <= TERRAIN.ceiling.low, `ceiling at ${ceiling}`);
        assert.ok(floor - ceiling >= TERRAIN.gap, `only ${floor - ceiling} px open`);
    }
});

test('open space has no ground on screen', () => {
    for (const { floor, ceiling } of sample({ floor: false, ceiling: false }, 4)) {
        assert.ok(floor > 160 && ceiling < 0);
    }
});

test('the ground makes pads, flat stretches for the guns', () => {
    const terrain = new Terrain(makeRng(2));
    terrain.setProfile({ floor: true, ceiling: true });
    for (let t = 0; t < 30; t += 1 / 60) terrain.step(1 / 60, WIDTH);
    const pads = terrain.takePads();
    assert.ok(pads.some((pad) => pad.side === 'floor') && pads.some((pad) => pad.side === 'ceiling'));
    for (const pad of pads) {
        const half = Math.floor(TERRAIN.pad / 2) - 1;
        if (pad.column - half < terrain.first) continue;
        for (let c = pad.column - half; c <= pad.column + half; c++) assert.equal(terrain.column(c)[pad.side], pad.y);
    }
});

test('bare rock does no harm: it only pushes the ship back out', () => {
    const world = over(flat);
    world.steer(80, 150);
    const events = run(world, 0.4);
    assert.equal(count(events, 'hurt'), 0);
    assert.ok(count(events, 'bump') > 0);
    assert.ok(world.ship.y + SHIP.radius <= FLOOR, `ship at ${world.ship.y}`);
});

test('spikes hurt, and push the ship back out too', () => {
    const world = over(() => ({ ...flat(), floor: FLOOR - 3, floorSpike: 3 }));
    world.steer(80, 150);
    const events = run(world, 0.4);
    assert.equal(count(events, 'hurt'), 1);
    assert.ok(world.ship.y + SHIP.radius <= FLOOR - 3, `ship at ${world.ship.y}`);
});

test('spikes grow on some stretches of the altitudes that ask for them, never on pads', () => {
    const terrain = new Terrain(makeRng(7));
    terrain.setProfile({ floor: true, ceiling: true, hazard: 0.5 });
    let spiky = 0;
    for (let t = 0; t < 60; t += 1 / 60) {
        terrain.step(1 / 60, WIDTH);
        for (const pad of terrain.takePads()) {
            const here = terrain.column(pad.column);
            assert.equal(pad.side === 'floor' ? here.floorSpike : here.ceilingSpike, 0, 'a pad is bare');
        }
        const here = terrain.column(Math.floor(terrain.scrolled + WIDTH));
        if (here.floorSpike > 0 || here.ceilingSpike > 0) spiky++;
    }
    assert.ok(spiky > 0, 'some ground is spiky');
    const plain = new Terrain(makeRng(7));
    plain.setProfile({ floor: true, ceiling: true });
    for (let t = 0; t < 30; t += 1 / 60) {
        plain.step(1 / 60, WIDTH);
        const here = plain.column(Math.floor(plain.scrolled + WIDTH));
        assert.equal(here.floorSpike + here.ceilingSpike, 0, 'no hazard share, no spikes');
    }
});

test('a spike tooth is a tooth: tall in the middle, short at its ends', () => {
    const { height, period } = TERRAIN.spikes;
    const teeth = Array.from({ length: period }, (_, column) => toothAt(column));
    assert.equal(Math.max(...teeth), height);
    assert.ok(Math.min(...teeth) >= 1);
    assert.equal(toothAt(-1), toothAt(period - 1));
});

test('rocks in orbit scrape off on the ground', () => {
    const world = over(flat);
    for (let i = 0; i < 8; i++) world.carried.push({ variant: 0 });
    world.ship.y = FLOOR - 12;
    world.steer(80, FLOOR - 12);
    world.ship.guard = 5;
    run(world, 0.5);
    assert.ok(world.load < 8, `still ${world.load} in orbit`);
});

test('the ground stops shots and thrown rocks', () => {
    const world = over(wall);
    world.shots.push({ x: 200, y: 90, vx: -120, vy: 0 });
    const events = run(world, 1);
    assert.equal(count(events, 'impact'), 1);
    assert.equal(world.ship.hull, SHIP.hull);
    const thrower = over(wall);
    thrower.carried = [{ variant: 0 }];
    thrower.spin = 0;
    thrower.release();
    assert.equal(count(run(thrower, 0.5), 'impact'), 1);
});

test('a ground gun fires only when nothing stands between it and the ship', () => {
    const blind = over(wall);
    blind.ship.y = 120;
    blind.steer(80, 120);
    blind.addEnemy('turret', 260, FLOOR - ENEMIES.turret.base);
    assert.equal(count(run(blind, 1.5), 'shoot'), 0, 'the wall hides the ship');

    const open = over(flat);
    open.ship.y = 120;
    open.steer(80, 120);
    open.addEnemy('turret', 260, FLOOR - ENEMIES.turret.base);
    assert.ok(count(run(open, 1.5), 'shoot') >= 1);
});

test('ground enemies ride the ground; flying ones keep to the open band', () => {
    const world = over(flat);
    const turret = world.addEnemy('turret', 300, FLOOR - ENEMIES.turret.base);
    const drone = world.addEnemy('drone', 300, 150);
    world.terrain.scrolled += 25;
    run(world, 1 / 60);
    assert.ok(Math.abs(turret.x - (300 - 25 - TERRAIN.speed / 60)) < 0.01, `turret at ${turret.x}`);
    assert.ok(drone.y + drone.radius < FLOOR);
});

test('a hangar lets drones out of its hatch', () => {
    const world = over(flat);
    world.addEnemy('hangar', 300, FLOOR - ENEMIES.hangar.base);
    run(world, ENEMIES.hangar.first + 0.05);
    const drones = world.enemies.filter((enemy) => enemy.kind === 'drone');
    assert.equal(drones.length, 1);
});

test('a hanging gun is the floor gun turned upside down', () => {
    const world = field();
    const gun = world.addEnemy('turret', 200, 20, { side: 'ceiling' });
    assert.equal(gun.mount.y, -ENEMIES.turret.mount.y);
    assert.deepEqual(gun.part({ x: 1, y: -3 }), { x: 201, y: 23 });
});

test('the bastion rides the ground in and fights from its post, standing on the ground', () => {
    const world = over(flat);
    world.bossIn(['bastion'], 0);
    const { boss } = world;
    run(world, 8, (w) => { w.ship.guard = 1; });
    assert.equal(boss.mode, 'fight');
    assert.equal(boss.x, WIDTH * BOSS.hold);
    assert.equal(boss.y, FLOOR - BOSSES.bastion.base);
    const shots = count(run(world, BOSSES.bastion.every * BOSSES.bastion.salvo + 0.1, (w) => { w.ship.guard = 1; }), 'shoot');
    assert.equal(shots, BOSSES.bastion.mounts.length * (BOSSES.bastion.salvo - 1 + 3), 'one shot a cannon, then a fan of three each');
});

test('the ground never stops: the bastion drives against it to keep its post, over hills too', () => {
    /** a hill up to y 100 at columns 600 to 650, that reaches the post after the bastion does */
    const hill = (column) => ({ floor: column >= 600 && column <= 650 ? 100 : FLOOR, ceiling: -24 });
    const world = over(hill);
    world.bossIn(['bastion'], 0);
    const { boss } = world;
    const post = WIDTH * BOSS.hold;
    run(world, 4, (w) => { w.ship.guard = 1; });
    const scrolled = world.terrain.scrolled;
    let rode = false;
    run(world, 6, (w) => {
        w.ship.guard = 1;
        assert.equal(boss.x, post);
        rode ||= boss.y === 100 - BOSSES.bastion.base;
    });
    assert.ok(world.terrain.scrolled - scrolled > TERRAIN.speed * 5, 'the ground went on scrolling');
    assert.ok(rode, 'it climbed the hill as it passed under it');
});

test('loaded rocks are not lost in open space', () => {
    const world = loaded(16);
    run(world, 1);
    assert.equal(world.load, 16);
});

test('ground guns never crowd: one at most every GROUND.spacing columns, deep caverns too', () => {
    const anchors = new Set();
    for (let seed = 1; seed <= 6; seed++) {
        const world = new World({ width: WIDTH, seed });
        world.journey.stop = sectorStop('L');
        world.journey.depth = 5;
        world.enterStage(world.stage, false);
        run(world, 28, (w) => {
            w.ship.guard = 1;
            for (const enemy of w.enemies) if (enemy.def.ground && enemy !== w.boss) anchors.add(`${seed}:${Math.round(enemy.anchor)}`);
        });
    }
    const bySeed = new Map();
    for (const key of anchors) {
        const [seed, column] = key.split(':').map(Number);
        bySeed.set(seed, [...(bySeed.get(seed) ?? []), column]);
    }
    assert.ok(anchors.size > 6, 'there are guns to check');
    for (const columns of bySeed.values()) {
        columns.sort((a, b) => a - b);
        for (let i = 1; i < columns.length; i++) assert.ok(columns[i] - columns[i - 1] >= GROUND.spacing - 1);
    }
});
