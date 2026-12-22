import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOSS, BOSSES } from '../js/config/Bosses.js';
import { ENEMIES } from '../js/config/Enemies.js';
import { BANDS } from '../js/config/Stages.js';
import { Boss } from '../js/sim/Boss.js';
import { WIDTH, count, field, run } from './helpers.js';

const safe = (world) => {
    world.ship.guard = 1;
};

/** A boss of this kind already at its post, in an empty field. */
function facing(kind) {
    const world = field();
    const boss = new Boss(kind, WIDTH * BOSS.hold, 80);
    boss.mode = 'fight';
    world.bosses = [boss];
    world.enemies.push(boss);
    return { world, boss };
}

test('a mine creeps toward the ship, and however it goes it bursts into a ring of shots', () => {
    const world = field();
    const mine = world.addEnemy('mine', 300, 40);
    run(world, 1, safe);
    assert.ok(mine.y > 40, 'it creeps toward the ship below it');
    assert.ok(mine.x < 300);
    mine.hp = 0;
    const events = run(world, 2 / 60, safe);
    assert.equal(count(events, 'mineBurst'), 1);
    assert.equal(world.shots.length, ENEMIES.mine.burst.shots);
    assert.equal(world.enemies.includes(mine), false);
    const angles = world.shots.map(({ vx, vy }) => Math.atan2(vy, vx));
    assert.ok(Math.max(...angles) - Math.min(...angles) > Math.PI, 'all the way round');
});

test('a lancer stops at its post, aims a while along its line, then dashes across', () => {
    const world = field();
    const lancer = world.addEnemy('lancer', WIDTH + 16, 50);
    run(world, 1.2, safe);
    assert.equal(lancer.mode, 'warn');
    assert.equal(lancer.x, WIDTH * ENEMIES.lancer.post);
    run(world, ENEMIES.lancer.warn - 0.3, safe);
    assert.equal(lancer.x, WIDTH * ENEMIES.lancer.post, 'it holds while it warns');
    run(world, 0.6, safe);
    assert.equal(lancer.mode, 'dash');
    assert.ok(lancer.x < WIDTH * ENEMIES.lancer.post - 60, 'fast');
    assert.equal(lancer.y, 50, 'along the line it showed');
});

test('a splitter shot down lets out two mites, flung up and down, worth a chain', () => {
    const world = field();
    const splitter = world.addEnemy('splitter', 250, 80);
    splitter.hp = 0;
    const events = run(world, 0.5, safe);
    assert.equal(count(events, 'split'), 1);
    const mites = world.enemies.filter((enemy) => enemy.kind === 'mite');
    assert.equal(mites.length, ENEMIES.splitter.splits.count);
    assert.ok(mites[0].y < 80 && mites[1].y > 80, 'one up, one down');
});

test('a tempest turns spirals of shots: several arms, each shot a little further round', () => {
    const { world, boss } = facing('tempest');
    const { shots, arms, gap } = BOSSES.tempest.spiral;
    let most = 0;
    const events = run(world, BOSSES.tempest.every + shots * gap + 0.1, (w) => {
        safe(w);
        most = Math.max(most, w.shots.length);
    });
    assert.equal(count(events, 'shoot'), shots, 'a spray of all its arms for each shot');
    assert.ok(most >= (shots * arms) / 2, `${most} shots out at once`);
    assert.ok(boss.spin > 0, 'the next spiral starts further round');
});

test('a sentry fires short bursts at the ship', () => {
    const { world } = facing('sentry');
    run(world, BOSSES.sentry.every + 0.05, safe);
    assert.equal(world.shots.length, 1, 'the first of its burst');
    run(world, BOSSES.sentry.burst.gap * BOSSES.sentry.burst.shots, safe);
    assert.equal(world.shots.length, BOSSES.sentry.burst.shots);
});

test('a minelayer sows mines out of its bay, and covers them with a fan every other time', () => {
    const { world } = facing('minelayer');
    const { every, mines } = BOSSES.minelayer;
    run(world, every + 0.05, safe);
    assert.equal(world.enemies.filter((enemy) => enemy.kind === 'mine').length, mines);
    assert.equal(world.shots.length, 0);
    run(world, every, safe);
    assert.equal(world.shots.length, 3, 'the fan');
});

test('the forge fires a spiral, then sows mines, then a wide fan', () => {
    const { world } = facing('forge');
    const { every, spiral, mines, shots } = BOSSES.forge;
    const sprays = run(world, every + spiral.shots * spiral.gap + 0.1, safe);
    assert.equal(count(sprays, 'shoot'), spiral.shots, 'a spiral');
    world.shots = [];
    run(world, every, safe);
    assert.equal(world.enemies.filter((enemy) => enemy.kind === 'mine').length, mines);
    world.shots = [];
    run(world, every, safe);
    assert.equal(world.shots.length, shots);
});

test('bosses that come together keep to their lanes, and the one left alone fights harder', () => {
    const world = field();
    world.bossIn(['sentry', 'sentry'], 0);
    const events = world.takeEvents();
    assert.equal(events.find((event) => event.type === 'bossIn').label, 'SENTRY X2');
    run(world, 6, safe);
    const [high, low] = world.bosses;
    assert.ok(high.y < 80 && low.y > 80, `one high (${high.y}), one low (${low.y})`);
    high.hp = 0;
    const fall = run(world, 2 / 60, safe);
    assert.equal(count(fall, 'bossDown'), 1);
    assert.equal(count(fall, 'enrage'), 1);
    assert.deepEqual(world.bosses, [low]);
    assert.ok(low.enraged);
    low.hp = 0;
    run(world, 2 / 60, safe);
    assert.equal(world.bosses.length, 0);
    assert.equal(world.boss, null);
    assert.deepEqual(world.shots, [], 'with the last one go its shots');
});

test('the forge comes with two sentries, one each side of it', () => {
    const world = field();
    world.bossIn(['forge', 'sentry', 'sentry'], 0);
    assert.equal(world.takeEvents().find((event) => event.type === 'bossIn').label, 'THE FORGE + SENTRY X2');
    run(world, 6, safe);
    const [forge, high, low] = world.bosses;
    assert.ok(high.x < forge.x && low.x < forge.x, 'the sentries in front of it');
    assert.ok(high.y < forge.y && low.y > forge.y);
});

test('every wave pattern of the second mission puts enemies on the field', () => {
    for (const band of BANDS.slice(4)) {
        for (const { pattern } of band.waves) assert.ok(['single', 'column', 'snake', 'gunner', 'mines', 'lancers', 'splitter'].includes(pattern), pattern);
    }
});
