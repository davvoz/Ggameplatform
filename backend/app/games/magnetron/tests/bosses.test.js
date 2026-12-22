import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOSS, BOSSES } from '../js/config/Bosses.js';
import { MISSIONS } from '../js/config/Mission.js';
import { ROUTE } from '../js/config/Stages.js';
import { Boss } from '../js/sim/Boss.js';
import { bandOf } from '../js/sim/Sectors.js';
import { World } from '../js/sim/World.js';
import { WIDTH, count, field, run } from './helpers.js';

const [MISSION] = MISSIONS;

const safe = (world) => {
    world.ship.guard = 1;
};

/** An empty field flown to its first boss. */
function atBoss() {
    const world = field();
    const events = run(world, ROUTE.stageTime + 0.05);
    return { world, events };
}

/** A boss of this kind already at its post, in an empty field. */
function facing(kind) {
    const world = field();
    const boss = new Boss(kind, WIDTH * BOSS.hold, 80);
    boss.mode = 'fight';
    world.enemies.push(boss);
    return { world, boss };
}

/** A small volley lined up on the boss, from close by. */
function fireAt(world, boss, rocks) {
    world.ship.x = boss.x - 40;
    world.ship.y = boss.y;
    world.steer(world.ship.x, boss.y);
    for (let i = 0; i < rocks; i++) world.carried.push({ variant: 0 });
    world.release();
}

test("when the stage's time is up, its altitude's boss comes in", () => {
    const { world, events } = atBoss();
    assert.equal(count(events, 'bossIn'), 1);
    assert.equal(world.boss.kind, bandOf(MISSION.start).boss);
    assert.equal(world.state, 'play');
    assert.equal(world.stageShare, 1);
    run(world, 10, safe);
    assert.equal(world.state, 'play', 'no talents while the boss lives');
    assert.ok(world.boss.x <= WIDTH * BOSS.hold + 1, 'it takes its post on the right');
});

test('while a boss is out no waves come', () => {
    const world = new World({ width: WIDTH, seed: 5 });
    run(world, ROUTE.stageTime + 0.05, safe);
    assert.ok(world.boss);
    world.enemies = [world.boss];
    run(world, 12, safe);
    const others = world.enemies.filter((enemy) => enemy !== world.boss && enemy.kind !== 'drone');
    assert.deepEqual(others, [], 'only the boss and the drones out of its maws');
});

test('shot down, the boss leaves a breath, then the stage pays, and after another breath the talents open', () => {
    const { world } = atBoss();
    world.boss.hp = 0;
    const blast = run(world, BOSS.outro - 0.1);
    assert.equal(count(blast, 'bossDown'), 1);
    assert.equal(count(blast, 'stageClear'), 0, 'the blast has its time');
    const clear = run(world, BOSS.cleared);
    assert.equal(count(clear, 'stageClear'), 1);
    assert.equal(count(clear, 'talents'), 0, 'the rewards have their time');
    assert.equal(world.state, 'play');
    const events = run(world, 0.3);
    assert.equal(count(events, 'talents'), 1);
    assert.equal(world.state, 'talents');
    assert.equal(world.talents.points, bandOf(MISSION.start).reward.talents);
    assert.equal(world.boss, null);
    const time = world.time;
    run(world, 1);
    assert.equal(world.time, time, 'nothing moves on the talents');
});

test('rocks wear a boss down one hit each, and the last one kills it', () => {
    const { world, boss } = facing('warden');
    boss.hp = 4;
    fireAt(world, boss, 3);
    let events = run(world, 0.5);
    assert.ok(count(events, 'hit') >= 1);
    assert.ok(boss.hp < 4 && boss.hp > 0, `hp ${boss.hp}`);
    boss.hp = 1;
    fireAt(world, boss, 1);
    events = run(world, 0.5);
    assert.equal(count(events, 'kill'), 1);
    assert.ok(events.find((event) => event.type === 'kill').points >= BOSSES.warden.points);
});

test('ramming a boss hurts the ship, not the boss', () => {
    const { world, boss } = facing('warden');
    world.ship.x = boss.x;
    world.ship.y = boss.y;
    world.steer(boss.x, boss.y);
    const events = run(world, 0.1);
    assert.equal(count(events, 'hurt'), 1);
    assert.equal(boss.hp, boss.maxHp);
});

test('a nova wounds a boss but does not kill it', () => {
    const { world, boss } = facing('warden');
    world.addCapsule(world.ship.x + 4, world.ship.y, 'nova');
    world.hold(true);
    run(world, 0.2);
    assert.equal(boss.hp, boss.maxHp - BOSS.novaDamage - 1);
});

test('each boss attacks its own way', () => {
    const warden = facing('warden');
    assert.equal(count(run(warden.world, BOSSES.warden.every + 0.05), 'shoot'), BOSSES.warden.shots);

    const hive = facing('hive');
    run(hive.world, BOSSES.hive.every + 0.05);
    assert.equal(hive.world.enemies.filter((enemy) => enemy.kind === 'drone').length, BOSSES.hive.maws.length);

    const ram = facing('ram');
    let reached = Infinity;
    const modes = ['fight'];
    run(ram.world, BOSSES.ram.every + BOSSES.ram.warn + 6, (w) => {
        safe(w);
        reached = Math.min(reached, ram.boss.x);
        if (modes.at(-1) !== ram.boss.mode) modes.push(ram.boss.mode);
    });
    assert.ok(reached < WIDTH * 0.1, `the ram charged to ${reached}`);
    assert.deepEqual(modes.slice(0, 5), ['fight', 'warn', 'charge', 'back', 'fight'], 'blinks, charges, flies back');
});

test('the deeper the stage, the tougher its boss', () => {
    const first = new Boss('hive', 0, 0, 0);
    const deep = new Boss('hive', 0, 0, 4);
    assert.ok(deep.maxHp > first.maxHp);
});
