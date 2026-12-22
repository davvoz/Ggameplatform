import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENEMIES } from '../js/config/Enemies.js';
import { DT, MAGNET, SHIP } from '../js/config/Tuning.js';
import { WIDTH, count, field, loaded, run } from './helpers.js';

test('the magnet pulls a near rock into orbit only while held', () => {
    const world = field();
    world.addRock(110, 90, 0, 0);
    run(world, 0.5);
    assert.equal(world.load, 0, 'not held: the rock stays put');
    world.hold();
    const events = run(world, 0.5);
    assert.equal(world.load, 1);
    assert.equal(count(events, 'catch'), 1);
    assert.equal(world.rocks.length, 0);
});

test('a rock out of range is not pulled', () => {
    const world = field();
    world.addRock(80 + MAGNET.range + 10, 90, 0, 0);
    world.hold();
    run(world, 1);
    assert.equal(world.load, 0);
});

test('the magnet stops when full', () => {
    const world = loaded(MAGNET.capacity);
    world.addRock(100, 90, 0, 0);
    world.hold();
    run(world, 1);
    assert.equal(world.load, MAGNET.capacity);
    assert.equal(world.rocks.length, 1);
});

test('releasing throws every carried rock forward', () => {
    const world = loaded(6);
    world.hold();
    world.release();
    assert.equal(world.load, 0);
    assert.equal(world.volleys.length, 6);
    assert.ok(world.volleys.every((rock) => rock.vx > 0));
    assert.equal(count(world.takeEvents(), 'fire'), 1);
});

test('releasing with nothing carried fires nothing', () => {
    const world = field();
    world.hold();
    world.release();
    assert.equal(world.volleys.length, 0);
    assert.equal(world.volleysFired, 0);
});

test('a full orbit does not slow the ship down', () => {
    const fly = (load) => {
        const world = loaded(load);
        world.steer(200, 90);
        run(world, 0.2);
        return world.ship.x;
    };
    assert.equal(fly(MAGNET.capacity), fly(0));
    assert.ok(Math.abs(fly(0) - (80 + SHIP.speed * 0.2)) < SHIP.speed * DT * 1.5);
});

test('the ship can fly anywhere on screen, but not off it', () => {
    const world = field();
    world.steer(9999, -50);
    assert.equal(world.ship.target.x, WIDTH - SHIP.margin);
    assert.equal(world.ship.target.y, SHIP.margin);
});

test('kills by the same volley chain up: x1, x2, x3', () => {
    const world = loaded(12);
    for (const y of [70, 90, 110]) world.addEnemy('drone', 150, y);
    world.release();
    const kills = run(world, 1).filter((event) => event.type === 'kill');
    assert.deepEqual(kills.map((kill) => kill.chain).sort(), [1, 2, 3]);
    const base = ENEMIES.drone.points;
    assert.equal(world.score, base * (1 + 2 + 3));
    assert.equal(world.bestChain, 3);
});

test('two separate volleys do not share a chain', () => {
    const world = field();
    const kills = [];
    for (let i = 0; i < 2; i++) {
        world.carried = [{ variant: 0 }];
        world.addEnemy('drone', 200, 90).speed = 0;
        world.release();
        kills.push(...run(world, 1).filter((event) => event.type === 'kill'));
    }
    assert.deepEqual(kills.map((kill) => kill.chain), [1, 1]);
});

test('a tank takes several hits', () => {
    const world = field();
    const tank = world.addEnemy('tank', 160, 90);
    tank.speed = 0;
    world.carried = [{ variant: 0 }];
    world.release();
    run(world, 0.6);
    assert.equal(tank.hp, ENEMIES.tank.hp - 1);
    assert.ok(world.enemies.includes(tank));
});

test('a carried rock blocks an enemy shot and is used up', () => {
    const world = loaded(1);
    world.spin = 0;
    const [point] = world.orbitPoints();
    world.shots.push({ x: point.x + 20, y: point.y, vx: -100, vy: 0 });
    const events = run(world, 0.25, (one) => { one.spin = 0; });
    assert.equal(count(events, 'block'), 1);
    assert.equal(world.load, 0);
    assert.equal(world.ship.hull, SHIP.hull);
});

test('a hit scatters the orbit, the ship blinks, and the third hit ends the run', () => {
    const world = loaded(5);
    world.shots.push({ x: 80, y: 90, vx: 0, vy: 0 });
    world.carried = [];
    world.step(DT);
    assert.equal(world.ship.hull, SHIP.hull - 1);
    assert.ok(world.ship.guard > 0);

    const second = loaded(5);
    const drone = second.addEnemy('drone', 80, 90);
    drone.speed = 0;
    const events = run(second, DT);
    assert.equal(count(events, 'crash'), 1);
    assert.equal(second.load, 0);
    assert.equal(second.rocks.length, 5, 'the rocks fly off and can be caught again later');
    assert.ok(second.rocks.every((rock) => rock.loose > second.time));

    second.ship.hull = 1;
    second.ship.guard = 0;
    second.addEnemy('drone', 80, 90).speed = 0;
    const end = run(second, DT * 2);
    assert.equal(second.state, 'dead');
    assert.equal(count(end, 'death'), 1);
});

test('no hit while the ship blinks', () => {
    const world = field();
    world.ship.guard = 1;
    world.addEnemy('drone', 80, 90).speed = 0;
    run(world, 0.5);
    assert.equal(world.ship.hull, SHIP.hull);
});

test('a gunner stops on the right and shoots at the ship', () => {
    const world = field();
    world.addEnemy('gunner', WIDTH + 10, 90);
    const events = run(world, 6);
    assert.ok(count(events, 'shoot') >= 2);
    const [gunner] = world.enemies;
    assert.equal(Math.round(gunner.x), Math.round(WIDTH * ENEMIES.gunner.hold));
});

test('every sprite is a clean rectangle of pixels', async () => {
    const art = await import('../js/render/spriteData.js');
    const pictures = { heart: art.HEART };
    for (const [kind, rows] of Object.entries(art.PERK_ICONS)) pictures[`perk ${kind}`] = rows;
    for (const [kind, rows] of Object.entries(art.TALENT_ICONS)) pictures[`talent ${kind}`] = rows;
    pictures.star = art.STAR;
    pictures.capsule = art.CAPSULE;
    const { GLYPHS, THIN } = await import('../js/render/glyphs.js');
    for (const [char, rows] of Object.entries(GLYPHS)) pictures[`heavy ${char}`] = rows;
    for (const [char, rows] of Object.entries(THIN)) {
        pictures[`thin ${char}`] = rows;
        assert.equal(rows.length, 5, `thin ${char} is 5 tall`);
    }
    for (const [name, rows] of Object.entries(pictures)) {
        assert.ok(rows.every((row) => row.length === rows[0].length), `${name} has uneven rows`);
    }
});

test('a volley cannot hit an enemy that is not on screen yet', () => {
    const world = field();
    const hidden = world.addEnemy('drone', WIDTH + 12, 90);
    hidden.speed = 0;
    world.carried = [{ variant: 0 }];
    world.release();
    run(world, 1.5);
    assert.equal(hidden.hp, 1);
});

test('arrow keys give one direction, diagonals no faster', async () => {
    const { KeyPad } = await import('../js/input/KeyPad.js');
    const pad = new KeyPad();
    assert.equal(pad.moving, false);
    pad.press('right');
    assert.deepEqual(pad.direction, { x: 1, y: 0 });
    pad.press('up');
    const { x, y } = pad.direction;
    assert.ok(Math.abs(Math.hypot(x, y) - 1) < 1e-9 && x > 0 && y < 0);
    pad.press('left');
    assert.deepEqual(pad.direction, { x: 0, y: -1 }, 'left and right cancel out');
    pad.press('fire');
    for (const key of ['right', 'up', 'left']) pad.lift(key);
    assert.equal(pad.moving, false, 'fire is not a direction');
});
