import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bot } from '../js/app/Bot.js';
import { COMBO_TIERS, GUN_CHARGE, MATCH, MAX_ROWS, OVERFLOW_ROWS, STUN_TICKS, blastPoints, comboWindow } from '../js/config/Tuning.js';
import { Rng } from '../js/core/Rng.js';
import { Kind, createAlien } from '../js/sim/Alien.js';
import { Combo } from '../js/sim/Combo.js';
import { Ev } from '../js/sim/Events.js';
import { Grid } from '../js/sim/Grid.js';
import { RowFeeder } from '../js/sim/RowFeeder.js';
import { Simulation } from '../js/sim/Simulation.js';

const [R, B, G, Y] = [0, 1, 2, 3];

function steps(sim, count) {
    const events = [];
    for (let i = 0; i < count; i++) {
        sim.step();
        events.push(...sim.drain());
    }
    return events;
}

function move(sim, from, to) {
    sim.moveTo(from);
    sim.act();
    sim.moveTo(to);
    sim.act();
}

const ofType = (events, type) => events.filter((event) => event.type === type);
const species = (list) => list.map((alien) => alien.species);

test('three of a species touching explode, two do not', () => {
    const sim = new Simulation({ board: [[R], [R], [], [B], [R], [], []] });
    move(sim, 3, 5);
    assert.equal(ofType(steps(sim, 60), Ev.MATCH).length, 0);
    move(sim, 4, 2);
    const [match] = ofType(steps(sim, 60), Ev.MATCH);
    assert.equal(match.spots.length, 3);
    assert.equal(sim.kills, 3);
    assert.equal(sim.score, blastPoints(3, 1));
});

test('aliens of the same species at the bottom are grabbed together', () => {
    const sim = new Simulation({ board: [[B, R, R], [], [], [], [], [], []] });
    sim.moveTo(0);
    sim.act();
    assert.deepEqual(species(sim.held), [R, R]);
    assert.deepEqual(species(sim.grid.cols[0]), [B]);
});

test('what is left moves up and continues the chain', () => {
    const sim = new Simulation({ board: [[B, G], [G, R], [Y, B], [R, Y], [R, Y], [], [G]] });
    move(sim, 1, 5);
    const matches = ofType(steps(sim, 120), Ev.MATCH);
    assert.deepEqual(matches.map((match) => match.chain), [1, 2]);
    assert.ok(matches[1].points > matches[0].points);
    assert.equal(sim.bestChain, 2);
    assert.equal(sim.grid.count, 5);
});

test('a bomb burns the square around its landing and spares the rest', () => {
    const sim = new Simulation({ board: [[R, B], [B, G], [G, R], [Y, Y], [], [], [R]] });
    sim.grid.cols[6][0].kind = Kind.BOMB;
    move(sim, 6, 1);
    steps(sim, 60);
    assert.deepEqual(sim.grid.cols.map(species), [[R], [B], [G], [Y, Y], [], [], []]);
});

test('armour refuses the beam until something explodes next to it', () => {
    const sim = new Simulation({ board: [[R], [R], [Y], [R], [], [], []] });
    sim.grid.cols[2][0].kind = Kind.ARMOR;
    sim.moveTo(2);
    sim.act();
    assert.equal(sim.held.length, 0);
    assert.equal(ofType(sim.drain(), Ev.DENY).length, 1);
    sim.grid.cols[1].push(createAlien(99, R));
    sim.grid.cols[0].push(createAlien(98, B));
    move(sim, 3, 1);
    assert.equal(ofType(steps(sim, 60), Ev.CRACK).length, 1);
    assert.equal(sim.grid.cols[2][0].kind, Kind.NORMAL);
});

test('a gunner hits a ship that stays, not one that moves away', () => {
    const create = () => {
        const sim = new Simulation({ board: [[R], [], [], [], [], [], []] });
        sim.grid.cols[0][0].kind = Kind.GUNNER;
        sim.moveTo(0);
        return sim;
    };
    const still = create();
    const events = steps(still, GUN_CHARGE + STUN_TICKS / 2);
    assert.equal(ofType(events, Ev.STUN).length, 1);
    still.act();
    assert.equal(still.held.length, 0, 'a stunned ship does nothing');

    const quick = create();
    steps(quick, GUN_CHARGE);
    quick.moveTo(3);
    assert.equal(ofType(steps(quick, 60), Ev.STUN).length, 0);
});

test('a column takes a shot below the line, but not without limit', () => {
    const full = Array.from({ length: MAX_ROWS + OVERFLOW_ROWS }, (_, i) => (i % 2 ? R : B));
    const sim = new Simulation({ board: [full, [G], [], [], [], [], []] });
    move(sim, 1, 0);
    steps(sim, 30);
    assert.deepEqual(species(sim.held), [G]);
    assert.equal(sim.grid.cols[0].length, full.length);
});

test('new rows never explode by themselves', () => {
    for (let seed = 1; seed <= 50; seed++) {
        const feeder = new RowFeeder(new Rng(seed));
        const grid = new Grid();
        for (let i = 0; i < MAX_ROWS; i++) feeder.fill(grid, 1 + (i % 6));
        assert.equal(grid.groups(MATCH).length, 0, `seed ${seed}`);
    }
});

test('without playing the invasion wins', () => {
    const sim = new Simulation({ seed: 3 });
    const events = steps(sim, 60 * 120);
    assert.ok(sim.over);
    assert.equal(ofType(events, Ev.OVER).length, 1);
});

test('an extra row never ends a run', () => {
    const sim = new Simulation({ seed: 5 });
    sim.grid.cols = sim.grid.cols.map((_, col) => (col === 0 ? Array.from({ length: MAX_ROWS }, (_, i) => createAlien(1000 + i, i % 2)) : []));
    steps(sim, 120);
    assert.equal(sim.over, false);
});

test('same seed and same taps give the same run', () => {
    const play = (seed) => {
        const sim = new Simulation({ seed });
        const bot = new Bot(30);
        for (let i = 0; i < 60 * 60 && !sim.over; i++) {
            bot.play(sim);
            sim.step();
        }
        return [sim.tick, sim.score, sim.kills, sim.grid.cols.map(species)];
    };
    assert.deepEqual(play(7), play(7));
    assert.notDeepEqual(play(7), play(8));
});

test('no alien is ever lost or duplicated', () => {
    const sim = new Simulation({ seed: 11 });
    const bot = new Bot(20);
    for (let i = 0; i < 60 * 90 && !sim.over; i++) {
        bot.play(sim);
        sim.step();
        const ids = [...sim.grid.spots.map((spot) => spot.alien), ...sim.held, ...sim.shots.flatMap((shot) => shot.aliens)].map((alien) => alien.id);
        assert.equal(new Set(ids).size, ids.length);
    }
});

test('explosions in a row raise the combo, its tier and the points', () => {
    const combo = new Combo();
    const ups = Array.from({ length: COMBO_TIERS[1].hits }, () => combo.hit());
    assert.deepEqual(ups, [false, false, true, false, false, true]);
    assert.equal(combo.tier, 2);
    assert.equal(combo.multiplier, COMBO_TIERS[1].multiplier);
    assert.ok(comboWindow(20) < comboWindow(1), 'a long combo burns faster');
});

test('a combo ends when its time is over and the best one stays', () => {
    const sim = new Simulation({ board: [[R], [R], [], [B], [R], [], [B]] });
    move(sim, 4, 2);
    const events = steps(sim, 60);
    assert.equal(ofType(events, Ev.MATCH)[0].combo, 1);
    assert.equal(sim.combo.count, 1);
    const [lost] = ofType(steps(sim, comboWindow(1)), Ev.COMBO_LOST);
    assert.equal(lost.count, 1);
    assert.deepEqual([sim.combo.count, sim.combo.charge, sim.combo.best], [0, 0, 1]);
});

test('the time of the combo stops while something explodes', () => {
    const sim = new Simulation({ board: [[R], [R], [], [], [R], [], []] });
    move(sim, 4, 2);
    while (!sim.busy) sim.step();
    while (sim.busy) {
        assert.equal(sim.combo.charge, 1);
        sim.step();
    }
    steps(sim, 10);
    assert.ok(sim.combo.charge < 1);
});
