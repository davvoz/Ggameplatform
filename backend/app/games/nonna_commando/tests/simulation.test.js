import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PlayerTuning, ScoreTuning } from '../js/config/Tuning.js';
import { sinX, cosX, atan2X } from '../js/core/MathX.js';
import { Btn } from '../js/sim/Buttons.js';
import { EventQueue } from '../js/sim/Events.js';
import { Missions } from '../js/sim/levels/Missions.js';
import { ScoreKeeper, Style } from '../js/sim/ScoreKeeper.js';
import { Simulation } from '../js/sim/Simulation.js';
import { createEnemy } from '../js/sim/enemies/registry.js';

const run = (sim, bits, ticks) => {
    for (let i = 0; i < ticks; i++) sim.step(bits);
};

/** A mission 1 simulation with nobody else in the street. */
function quietSim() {
    const sim = new Simulation(5);
    sim.world.enemies.length = 0;
    sim.world.director.update = () => {};
    run(sim, 0, 200);
    return sim;
}

test('deterministic trigonometry matches the engine closely', () => {
    for (let a = -10; a <= 10; a += 0.37) {
        assert.ok(Math.abs(sinX(a) - Math.sin(a)) < 1e-4, `sin ${a}`);
        assert.ok(Math.abs(cosX(a) - Math.cos(a)) < 1e-4, `cos ${a}`);
    }
    for (let y = -3; y <= 3; y += 0.7) {
        for (let x = -3; x <= 3; x += 0.9) assert.ok(Math.abs(atan2X(y, x) - Math.atan2(y, x)) < 2e-4, `atan2 ${y} ${x}`);
    }
});

test('Nonna lands, runs right and the camera follows', () => {
    const sim = quietSim();
    assert.equal(sim.player.state, 'alive');
    const x0 = sim.player.body.x;
    run(sim, Btn.RIGHT, 240);
    assert.ok(sim.player.body.x > x0 + 200);
    assert.ok(sim.world.camera.x > 50);
});

test('she cannot walk back past the left edge of the screen', () => {
    const sim = quietSim();
    run(sim, Btn.RIGHT, 300);
    run(sim, Btn.LEFT, 60);
    const camX = sim.world.camera.x;
    run(sim, Btn.LEFT, 400);
    assert.ok(sim.player.body.x >= camX + 7);
    assert.equal(sim.world.camera.x, camX, 'the camera never scrolls back');
});

test('a jump rises about 50 pixels and a short tap rises less', () => {
    const peak = (holdTicks) => {
        const sim = quietSim();
        const ground = sim.player.body.y;
        let top = ground;
        for (let i = 0; i < 90; i++) {
            sim.step(i < holdTicks ? Btn.JUMP : 0);
            top = Math.min(top, sim.player.body.y);
        }
        return ground - top;
    };
    const full = peak(40);
    const short = peak(3);
    assert.ok(full > 45 && full < 65, `full jump ${full}`);
    assert.ok(short < full - 15, `short ${short} vs full ${full}`);
});

test('up or down in the air with a direction shoots on the diagonal', () => {
    const shot = (bits, airborne) => {
        const sim = quietSim();
        if (airborne) run(sim, Btn.JUMP, 8);
        sim.world.playerShots.items.forEach((s) => { s.active = false; });
        sim.step(bits | Btn.FIRE | (airborne ? Btn.JUMP : 0));
        const s = sim.world.playerShots.items.find((p) => p.active);
        return [Math.sign(s.vx), Math.sign(s.vy), Math.abs(Math.abs(s.vx) - Math.abs(s.vy)) < 1e-6];
    };
    assert.deepEqual(shot(Btn.UP | Btn.RIGHT, false), [1, -1, true], 'up right');
    assert.deepEqual(shot(Btn.UP | Btn.LEFT, false), [-1, -1, true], 'up left');
    assert.deepEqual(shot(Btn.DOWN | Btn.RIGHT, true), [1, 1, true], 'down right in the air');
    assert.deepEqual(shot(Btn.UP, false).slice(0, 2), [0, -1], 'straight up');
    assert.deepEqual(shot(Btn.RIGHT, false).slice(0, 2), [1, 0], 'forward');
});

test('the pinata gun cannot reach right under its belly', () => {
    const sim = quietSim();
    const b = sim.player.body;
    const boss = sim.world.spawnEnemy('pinata', b.x + 60, 88, { awake: true });
    run(sim, 0, 130);
    assert.notEqual(boss.state, 'intro');
    let shots = 0;
    for (const offset of [-10, 0, 10, 25]) {
        boss.setState('sweep');
        sim.world.enemyShots.items.forEach((s) => { s.active = false; });
        for (let i = 0; i < 140; i++) {
            b.x = boss.x + offset;
            sim.player.invuln = 60;
            sim.step(0);
            for (const s of sim.world.enemyShots.items.filter((e) => e.active && e.kind === 'eBullet' && e.age === 1)) {
                shots++;
                assert.ok(s.vx * boss.facing > 0, `never backwards (offset ${offset})`);
                assert.ok(s.vy <= Math.abs(s.vx) * 1.5, `not steeper than the gun swings (offset ${offset}): ${s.vx} ${s.vy}`);
            }
        }
    }
    assert.ok(shots > 0, 'the sweep fired');
});

test('crouching makes her short enough to duck a standing grunt shot', () => {
    const sim = quietSim();
    run(sim, Btn.DOWN, 5);
    assert.equal(sim.player.body.h, PlayerTuning.crouchHeight);
    // grunt bullets fly 19 px above the feet, 5 px tall
    assert.ok(PlayerTuning.crouchHeight < 19 - 2.5);
    assert.ok(PlayerTuning.height - 3 > 19 + 2.5);
});

test('shooting a grunt three times with the pistol kills it and scores', () => {
    const sim = quietSim();
    const b = sim.player.body;
    const grunt = sim.world.spawnEnemy('grunt', b.x + 90, undefined, { awake: true });
    grunt.awake = true;
    grunt.update = function update(world) { this.age++; if (this.dead) this.dyingUpdate(world); };
    run(sim, Btn.RIGHT | Btn.FIRE, 2);
    run(sim, Btn.FIRE, 60);
    assert.ok(grunt.dead, 'grunt dead');
    assert.ok(sim.score.total >= 100);
    assert.equal(sim.score.mission.kills, 1);
});

test('the multiplier climbs with kills, cools down, and resets when hurt', () => {
    const events = new EventQueue();
    const score = new ScoreKeeper(events);
    for (let i = 0; i < ScoreTuning.heatPerStep * 3; i++) score.kill(100, [], 0, 0, 'grunt', null);
    assert.equal(score.multiplier, 4);
    for (let i = 0; i < ScoreTuning.chainTicks + 2; i++) score.tick();
    assert.equal(score.multiplier, 3, 'one step lost after the chain ends');
    score.hurt();
    assert.equal(score.multiplier, 1);
});

test('style bonuses add points and extra heat', () => {
    const plain = new ScoreKeeper(new EventQueue());
    const slipper = new ScoreKeeper(new EventQueue());
    const a = plain.kill(100, [], 0, 0, 'grunt', null);
    const b = slipper.kill(100, [Style.MELEE], 0, 0, 'grunt', null);
    assert.equal(a, 100);
    assert.equal(b, 200);
    assert.ok(slipper.heat > plain.heat);
});

test('mission tally rewards accuracy, speed, rescues, all teeth and no damage', () => {
    const score = new ScoreKeeper(new EventQueue());
    score.beginMission(3, 3);
    for (let i = 0; i < 10; i++) score.shotFired();
    for (let i = 0; i < 8; i++) score.shotLanded();
    score.rescued();
    score.rescued();
    score.toothFound();
    score.toothFound();
    score.toothFound();
    for (let i = 0; i < 60 * 100; i++) score.tick();
    const before = score.total;
    const lines = score.closeMission(300);
    const byLabel = Object.fromEntries(lines.map((l) => [l.label, l.points]));
    assert.equal(byLabel.ACCURACY, 80 * ScoreTuning.accuracyPerPercent);
    assert.equal(byLabel.TIME, 200 * ScoreTuning.timeBonusPerSecond);
    assert.equal(byLabel.GRANDKIDS, 2 * ScoreTuning.rescueBonus);
    assert.equal(byLabel['GOLD TEETH'], ScoreTuning.allTeethBonus);
    assert.equal(byLabel.FLAWLESS, ScoreTuning.flawlessBonus);
    assert.equal(score.total - before, lines.reduce((sum, l) => sum + l.points, 0));
});

test('the shield grunt blocks bullets from the front but not from behind', () => {
    const sim = quietSim();
    const shield = sim.world.spawnEnemy('shield', sim.player.body.x + 60, undefined, { awake: true });
    shield.update(sim.world);
    shield.facing = -1;
    const front = { kind: 'bullet', x: shield.x - 8, y: shield.y - 14, dirX: 1, byPlayer: true };
    const back = { kind: 'bullet', x: shield.x + 8, y: shield.y - 14, dirX: -1, byPlayer: true };
    assert.equal(shield.takeHit(sim.world, 1, front), 0);
    assert.equal(shield.tray, shield.def.tray - 1);
    assert.equal(shield.takeHit(sim.world, 1, back), 1);
});

test('freeing a grandkid scores, counts and leaves a present', () => {
    const sim = new Simulation(5);
    sim.world.enemies.length = 0;
    const h = sim.world.hostages[0];
    sim.player.state = 'alive';
    sim.player.body.x = h.x;
    sim.player.body.y = h.y;
    sim.world.camera.x = h.x - 100;
    h.update(sim.world);
    assert.equal(h.state, 'freed');
    assert.equal(sim.score.mission.rescues, 1);
    for (let i = 0; i < 30; i++) h.update(sim.world);
    assert.ok(sim.world.pickups.items.some((p) => p.active && p.type === h.gift));
});

test('hearts picked up stack beyond three, up to the cap, and a lost life resets them', () => {
    const sim = quietSim();
    const p = sim.player;
    const collect = (type) => {
        sim.world.pickups.spawn(type, p.body.x, p.body.y, false);
        run(sim, 0, 20);
    };
    assert.equal(p.hearts, PlayerTuning.startHearts);
    collect('espresso');
    assert.equal(p.hearts, PlayerTuning.startHearts + 1, 'an espresso at full health is not wasted');
    collect('lasagna');
    assert.equal(p.hearts, PlayerTuning.startHearts + 4);
    collect('lasagna');
    collect('lasagna');
    assert.equal(p.hearts, PlayerTuning.maxHearts, 'capped');

    p.refill();
    assert.equal(p.hearts, PlayerTuning.maxHearts, 'between missions the extra hearts stay');
    p.hearts = 1;
    p.refill();
    assert.equal(p.hearts, PlayerTuning.startHearts, 'between missions she gets at least the starting hearts');

    const lives = p.lives;
    while (p.lives === lives) {
        if (p.vulnerable) p.hurt(sim.world, 'test');
        sim.step(0);
    }
    assert.equal(p.hearts, PlayerTuning.startHearts, 'a new life starts with the starting hearts');
});

/** Left or right towards a point ahead, nothing when close enough. */
function steer(dx) {
    if (dx > 2) return Btn.RIGHT;
    if (dx < -2) return Btn.LEFT;
    return 0;
}

test('each hidden extra life lands on its balcony and Nonna can reach it', () => {
    Missions.forEach((m, index) => {
        const sim = new Simulation(5, { startMission: index });
        const w = sim.world;
        w.enemies.length = 0;
        w.director.update = () => {};
        run(sim, 0, 200);
        const crate = w.props.find((p) => p.drop === 'life');
        const p = sim.player;
        w.camera.x = crate.x - 160;
        p.body.x = crate.x - 90;
        p.body.y = w.terrain.groundY(p.body.x);
        crate.damage(w, 99, 'bullet');
        run(sim, 0, 90);
        const life = w.pickups.items.find((it) => it.active && it.type === 'life');
        assert.equal(life?.y, crate.y, `${m.name} the life stays on the balcony`);

        const lives = p.lives;
        for (let t = 0; t < 600 && p.lives === lives; t++) {
            sim.step(steer(life.x - p.body.x) | (t % 40 < 20 ? Btn.JUMP : 0));
        }
        assert.equal(p.lives, lives + 1, `${m.name} the balcony can be reached`);
    });
});

test('every mission is well formed', () => {
    for (const m of Missions) {
        assert.equal(m.hostages.length, 3, `${m.name} grandkids`);
        const teeth = m.pickups.filter((p) => p.type === 'tooth').length + m.props.filter((p) => p.drop === 'tooth').length;
        assert.equal(teeth, 3, `${m.name} teeth`);
        const lives = m.props.filter((p) => p.drop === 'life');
        assert.equal(lives.length, 1, `${m.name} hides one extra life`);
        assert.ok(m.platforms.some((pl) => pl.y === lives[0].y && lives[0].x > pl.x && lives[0].x < pl.x + pl.w), `${m.name} life on a balcony`);
        const finals = m.script.filter((c) => c.final);
        assert.equal(finals.length, 1, `${m.name} has one final boss`);
        assert.ok(finals[0].at + 384 <= m.length, `${m.name} boss arena fits`);
        for (const cue of m.script) {
            const specs = [...(cue.spawn ?? []), ...(cue.arena?.waves.flat() ?? []), ...(cue.boss ? [cue.boss] : [])];
            for (const s of specs) assert.doesNotThrow(() => createEnemy(s.type, s.x, 0, {}), `${m.name} ${s.type}`);
        }
    }
});

test('losing every life ends the run with a result', () => {
    const sim = new Simulation(3);
    let guard = 0;
    while (!sim.finished && guard++ < 60 * 60 * 20) {
        if (sim.player.alive && sim.player.vulnerable) sim.player.hurt(sim.world, 'test');
        sim.step(0);
    }
    assert.ok(sim.finished);
    assert.equal(sim.player.lives, 0);
    const r = sim.result();
    assert.equal(r.victory, false);
    assert.equal(typeof r.score, 'number');
});

test('a pilot that cannot die always reaches the end of the campaign', async () => {
    const { DemoPilot } = await import('../js/app/DemoPilot.js');
    for (const seed of [55, 404]) {
        const sim = new Simulation(seed);
        const pilot = new DemoPilot(1);
        let bossOut = false;
        while (!sim.finished && sim.tick < 60 * 60 * 40) {
            sim.step(pilot.buttons(sim));
            if (sim.player.state === 'dying') sim.player.lives = Math.max(sim.player.lives, 2);
            const boss = sim.world.boss;
            if (boss && boss.awake && !boss.dead && boss.state !== 'intro' && (boss.x < sim.world.camera.x - 60 || boss.x > sim.world.camera.right + 60 || boss.y < -20)) bossOut = true;
        }
        assert.ok(sim.won, `seed ${seed} did not finish (mission ${sim.missionIndex + 1}, phase ${sim.phase})`);
        assert.equal(bossOut, false, `seed ${seed}: a boss left its arena`);
    }
});
