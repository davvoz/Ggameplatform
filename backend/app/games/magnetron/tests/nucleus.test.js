import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOSSES } from '../js/config/Bosses.js';
import { MISSIONS } from '../js/config/Mission.js';
import { DT } from '../js/config/Tuning.js';
import { Nucleus } from '../js/sim/Nucleus.js';
import { bandOf, bossesOf } from '../js/sim/Sectors.js';
import { WIDTH, count, field, run } from './helpers.js';

const [MISSION] = MISSIONS;
const DEF = BOSSES.nucleus;
const TAU = Math.PI * 2;
const SLOT = TAU / DEF.shield.slots;

const safe = (world) => {
    world.ship.guard = 1;
};

/** The nucleus at its post, fighting, its shield up, in an empty field. */
function facing() {
    const world = field();
    const boss = new Nucleus(WIDTH * DEF.hold, DEF.middle);
    boss.mode = 'fight';
    world.bosses = [boss];
    world.enemies.push(boss);
    run(world, 1 / 60);
    world.takeEvents();
    return { world, boss };
}

/** One rock thrown straight at the nucleus's middle from well clear of its shield. */
function throwAt(world, boss) {
    world.ship.x = boss.x - 70;
    world.ship.y = boss.y;
    world.steer(world.ship.x, boss.y);
    world.carried = [];
    world.volleys.push({ x: boss.x - 50, y: boss.y, vx: 320, vy: 0, variant: 0, id: 1, pierce: false, homing: false });
}

test('the core ends with the nucleus; every other sector with its altitude boss', () => {
    assert.deepEqual(bossesOf(MISSION.goal), ['nucleus']);
    for (const id of Object.keys(MISSION.sectors).filter((one) => one !== MISSION.goal)) {
        assert.deepEqual(bossesOf(id), [bandOf(id).boss], id);
    }
});

test('it comes with a ring of plates, with gaps where the open slots are', () => {
    const { world, boss } = facing();
    const plates = world.enemies.filter((enemy) => enemy.kind === 'plate');
    assert.equal(plates.length, DEF.shield.slots - DEF.shield.open.length);
    for (const plate of plates) {
        assert.equal(plate.owner, boss);
        assert.ok(!DEF.shield.open.includes(plate.slot));
        assert.ok(Math.abs(Math.hypot(plate.x - boss.x, plate.y - boss.y) - DEF.shield.ring) < 0.01);
    }
    const before = plates.map((plate) => plate.angle);
    run(world, 0.5, safe);
    assert.ok(plates.every((plate, i) => plate.angle > before[i]), 'the ring turns');
});

test('a rock through a gap hits the nucleus; one at a plate hits the plate', () => {
    const open = facing();
    open.boss.spin = Math.PI;
    throwAt(open.world, open.boss);
    run(open.world, 0.3, safe);
    assert.ok(open.boss.hp < open.boss.maxHp, 'through the gap');
    assert.ok(open.boss.plates.every((plate) => plate.hp === plate.def.hp));

    const shut = facing();
    shut.boss.spin = Math.PI - SLOT;
    throwAt(shut.world, shut.boss);
    run(shut.world, 0.3, safe);
    assert.equal(shut.boss.hp, shut.boss.maxHp, 'the plate takes it');
    assert.ok(shut.boss.plates.some((plate) => plate.hp < plate.def.hp));
});

test('the plates nearest the ship fire at it, from where they are', () => {
    const { world, boss } = facing();
    run(world, DEF.volley.every - 0.05);
    const firing = boss.firingPlates(world.ship);
    assert.equal(firing.length, DEF.volley.plates);
    const events = run(world, 0.1);
    const shots = events.filter((event) => event.type === 'shoot');
    assert.equal(shots.length, DEF.volley.plates);
    for (const shot of shots) {
        assert.ok(firing.some((plate) => Math.hypot(shot.x - plate.x, shot.y - plate.y) <= plate.def.mount.length + 2));
    }
});

test('worn past its first phase, it throws its plates off as rocks to catch', () => {
    const { world, boss } = facing();
    const plates = boss.plates.length;
    const rocks = world.rocks.length;
    boss.hp = Math.floor(boss.maxHp * DEF.phases[0]);
    const events = run(world, 0.05);
    assert.equal(boss.phase, 1);
    assert.equal(boss.mode, 'shift');
    assert.equal(world.rocks.length, rocks + plates);
    assert.equal(world.enemies.filter((enemy) => enemy.kind === 'plate').length, 0);
    const shed = events.find((event) => event.type === 'shed');
    assert.equal(shed.points.length, plates);
    assert.equal(count(events, 'bossPhase'), 1);
    assert.equal(count(events, 'kill'), 0, 'thrown off, not shot down: no points');
});

test('with every plate broken the shield phase is over too', () => {
    const { world, boss } = facing();
    for (const plate of boss.plates) plate.hp = 0;
    const events = run(world, 0.05);
    assert.equal(boss.phase, 1);
    assert.equal(boss.hp, boss.maxHp);
    assert.deepEqual(events.find((event) => event.type === 'shed').points, []);
});

test('it pulses rings of shots, two a time, and none flies through the gap it showed', () => {
    const { world, boss } = facing();
    boss.hp = Math.floor(boss.maxHp * DEF.phases[0]);
    run(world, DEF.shift + 0.05, safe);
    assert.equal(boss.mode, 'fight');
    const gap = boss.gapAngle;
    const shown = boss.ringAngles();
    const rings = [];
    for (let t = 0; t < 6 && rings.length < DEF.pulse.rings[0]; t += DT) {
        safe(world);
        const before = new Set(world.shots);
        const events = world.step(DT);
        if (count(events, 'pulse') === 0) continue;
        const fresh = world.shots.filter((shot) => !before.has(shot));
        if (count(events, 'shoot') > 0) fresh.pop();
        rings.push(fresh.map((shot) => Math.atan2(shot.vy, shot.vx)));
    }
    assert.equal(rings.length, DEF.pulse.rings[0]);
    assert.equal(rings[0].length, DEF.pulse.shots - DEF.pulse.gap);
    rings[0].forEach((angle, i) => assert.ok(Math.abs(Math.sin(angle - shown[i])) < 1e-9, 'the first ring flies where it was shown'));
    const step = TAU / DEF.pulse.shots;
    for (const angle of rings.flat()) {
        const off = Math.abs(Math.atan2(Math.sin(angle - gap), Math.cos(angle - gap)));
        assert.ok(off > step, `a shot ${off.toFixed(2)} rad off the middle of the gap`);
    }
});

test('melting down, it sways, pulses three rings at a time and lets drones out', () => {
    const { world, boss } = facing();
    boss.hp = Math.floor(boss.maxHp * DEF.phases[0]);
    run(world, DEF.shift + 0.05, safe);
    boss.hp = Math.floor(boss.maxHp * DEF.phases[1]);
    world.takeEvents();
    const heights = [];
    const events = run(world, DEF.shift + DEF.brood + 1, (w) => {
        safe(w);
        heights.push(boss.y);
    });
    assert.equal(boss.phase, 2);
    assert.ok(Math.max(...heights) - Math.min(...heights) > DEF.sway, 'it sways');
    assert.ok(world.enemies.filter((enemy) => enemy.kind === 'drone').length >= DEF.vents.length);
    const pulseTimes = events.filter((event) => event.type === 'pulse').length;
    assert.ok(pulseTimes >= DEF.pulse.rings[1], `${pulseTimes} rings`);
});

test('when it goes down its plates go with it', () => {
    const { world, boss } = facing();
    boss.hp = 0;
    run(world, 0.05);
    assert.equal(world.enemies.filter((enemy) => enemy.kind === 'plate').length, 0);
});
