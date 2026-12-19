import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLS, CORE_DAMAGE, steadyInvasion } from '../js/config/Tuning.js';
import { Kind } from '../js/sim/Alien.js';
import { Ev } from '../js/sim/Events.js';
import { Simulation } from '../js/sim/Simulation.js';
import { BOMB, alienOf } from '../js/sim/board.js';

const [R, B, G] = [0, 1, 2];
/** with a rocket that flies up */
const rocket = (species) => BOMB + 11 + species;
/** inside an armour */
const inIron = (species) => BOMB + 1 + species;
const IRON = { rivets: 2, blows: 2 };
const BOMBS = { dropEvery: 100, dizzy: 200 };
const ROCKETS = { damage: 3 };

/** A fight with the mothership, still, over the columns given. */
function fight(columns, { hp = 10, core = R, bombs, iron, rockets } = {}) {
    const sim = new Simulation({
        invasion: steadyInvasion({ every: 999, species: 3, start: 1, rush: false }),
        boss: { hp, moveEvery: 9999, angryPace: 2, bombs, iron, rockets },
    });
    let id = 1000;
    sim.grid.cols = columns.map((list) => list.map((code) => alienOf(id++, code)));
    sim.boss.core = core;
    sim.drain();
    return sim;
}

/** Grab from a column and fire into another. @returns {Object[]} what happened */
function shoot(sim, from, to) {
    for (const col of [from, to]) {
        sim.moveTo(col);
        sim.act();
        for (let i = 0; i < 12; i++) sim.step();
    }
    return sim.drain();
}

const typesOf = (events) => events.map(({ type }) => type);

test('the mothership is hurt only by its colour, through a gap below it', () => {
    const sim = fight([[G, R], [G, B], [], [B], [], [], []]);
    assert.ok(sim.boss.covers(2) && !sim.boss.covers(6));
    assert.ok(typesOf(shoot(sim, 0, 2)).includes(Ev.BOSS_HIT));
    assert.equal(sim.boss.hp, 9);
    assert.equal(sim.grid.cols[2].length, 0);
});

test('a wrong colour stays there and closes the gap', () => {
    const sim = fight([[G, B], [], [], [G], [], [], []]);
    assert.ok(typesOf(shoot(sim, 0, 2)).includes(Ev.BOSS_SHIELD));
    assert.equal(sim.boss.hp, 10);
    assert.equal(sim.grid.cols[2].length, 1);
});

test('an alien in the way protects it, and so does not being below', () => {
    const sim = fight([[G, R], [G, R], [G], [], [], [], []]);
    shoot(sim, 0, 2);
    shoot(sim, 1, 6);
    assert.equal(sim.boss.hp, 10);
});

test('two together hurt three times as much', () => {
    const sim = fight([[G, R, R], [], [], [B], [], [], []]);
    shoot(sim, 0, 2);
    assert.equal(sim.boss.hp, 10 - CORE_DAMAGE[1]);
    assert.equal(CORE_DAMAGE[1], 3 * CORE_DAMAGE[0]);
});

test('after a hit the core changes to a colour that is there', () => {
    const sim = fight([[G, R], [], [], [], [], [], []]);
    shoot(sim, 0, 2);
    assert.equal(sim.boss.core, G);
});

test('at half life it gets angry and hurries', () => {
    const sim = fight([[G, R], [G], [], [], [], [], []], { hp: 2 });
    assert.equal(sim.boss.pace, 1);
    assert.ok(typesOf(shoot(sim, 0, 2)).includes(Ev.BOSS_ANGRY));
    assert.equal(sim.boss.pace, 2);
});

test('with its last hit the whole formation falls and no row comes any more', () => {
    const sim = fight([[G, R], [G, B], [], [], [], [], []], { hp: 1 });
    assert.ok(typesOf(shoot(sim, 0, 2)).includes(Ev.BOSS_DOWN));
    assert.equal(sim.grid.count, 0);
    for (let i = 0; i < 80000; i++) sim.step();
    assert.ok(!sim.over && sim.grid.count === 0);
});

test('it moves about and always stays above the field', () => {
    const sim = fight([[G], [], [], [], [], [], []]);
    const mover = new Simulation({ seed: 3, invasion: steadyInvasion({ every: 999, species: 3, start: 1, rush: false }), boss: { hp: 5, moveEvery: 60, angryPace: 1 } });
    const places = new Set();
    for (let i = 0; i < 6000; i++) {
        mover.step();
        places.add(mover.boss.col);
    }
    assert.deepEqual([...places].sort((a, b) => a - b), [0, 1, 2, 3, 4]);
    assert.equal(sim.boss.col, 2);
});

test('the mothership takes the room of two rows', () => {
    const sim = fight([[R, B, R, B, R, B, R], [], [], [], [], [], []]);
    assert.ok(sim.inDanger);
    assert.equal(sim.maxRows, 7);
});

test('a bomb that goes off next to it leaves it dizzy, and then any colour hurts', () => {
    const sim = fight([[G, BOMB], [G], [], [], [], [], [G, B]], { core: R, bombs: BOMBS });
    assert.ok(typesOf(shoot(sim, 0, 3)).includes(Ev.BOSS_DIZZY));
    assert.ok(sim.boss.isDizzy && sim.boss.pace === 0);
    for (let i = 0; i < 30; i++) sim.step();
    shoot(sim, 6, 3);
    assert.equal(sim.boss.hp, 9);
    for (let i = 0; i < BOMBS.dizzy; i++) sim.step();
    assert.ok(!sim.boss.isDizzy && sim.boss.pace === 1);
});

test('a bomb too low or too far does nothing to it', () => {
    const sim = fight([[G, BOMB], [G, B], [G], [B, G], [G], [], [B, BOMB]], { bombs: BOMBS });
    for (const [from, to] of [[0, 3], [6, 6]]) assert.ok(!typesOf(shoot(sim, from, to)).includes(Ev.BOSS_DIZZY));
});

test('it closes the gaps with its bombs, one at a time', () => {
    const sim = fight([[G], [G], [G], [], [B], [], []], { bombs: BOMBS });
    for (let i = 0; i < BOMBS.dropEvery + 1; i++) sim.step();
    assert.deepEqual(sim.grid.cols[3].map(({ kind }) => kind), [Kind.BOMB]);
    assert.deepEqual(sim.drain().filter(({ type }) => type === Ev.BOSS_DROP), [{ type: Ev.BOSS_DROP, col: 3 }]);
    for (let i = 0; i < BOMBS.dropEvery * 3; i++) sim.step();
    assert.equal(sim.grid.count, 5);
});

test('the first mothership has no bombs', () => {
    const sim = fight([[G], [G], [], [], [B], [], []]);
    for (let i = 0; i < 2000; i++) sim.step();
    assert.equal(sim.grid.count, 3);
});

test('with nothing left to fire a row comes at once', () => {
    const sim = fight([[], [], [], [], [], [], []], { bombs: BOMBS });
    for (let i = 0; i < 30; i++) sim.step();
    assert.equal(sim.grid.count, COLS);
});

test('behind its iron nothing hurts it, and the shot stays there', () => {
    const sim = fight([[G, R], [G], [], [B], [], [], []], { iron: IRON });
    const shield = shoot(sim, 0, 2).find(({ type }) => type === Ev.BOSS_SHIELD);
    assert.ok(shield.isShut);
    assert.deepEqual([sim.boss.hp, sim.grid.cols[2].length], [10, 1]);
});

test('every armour broken takes a rivet off, and with the last one it opens', () => {
    const sim = fight([[inIron(G), R, R], [inIron(B), B], [], [], [], [G, R], [B]], { iron: { rivets: 2, blows: 2 } });
    assert.deepEqual(sim.boss.rivets, { left: 2, total: 2 });
    const types = typesOf(shoot(sim, 5, 0));
    assert.ok(types.includes(Ev.BOSS_RIVET) && !types.includes(Ev.BOSS_OPEN));
    assert.equal(sim.boss.rivets.left, 1);
    for (let i = 0; i < 40; i++) sim.step();
    assert.equal(sim.grid.cols[0][0].kind, Kind.NORMAL);
    sim.grid.append(1, [alienOf(2000, B)]);
    assert.ok([...typesOf(shoot(sim, 6, 1))].includes(Ev.BOSS_OPEN));
    assert.ok(!sim.boss.isShut);
});

test('after a few blows it closes again', () => {
    const sim = fight([[G, R], [G, B], [], [], [], [], []], { iron: { rivets: 1, blows: 2 } });
    sim.boss.feel({ spots: [], cracks: 1 });
    sim.boss.core = R;
    assert.ok(!typesOf(shoot(sim, 0, 2)).includes(Ev.BOSS_SHUT));
    sim.boss.core = B;
    assert.ok(typesOf(shoot(sim, 1, 2)).includes(Ev.BOSS_SHUT));
    assert.deepEqual([sim.boss.isShut, sim.boss.rivets.left, sim.boss.hp], [true, 1, 8]);
});

test('an armour burnt by a bomb counts too', () => {
    const sim = fight([[inIron(G)], [], [], [], [], [], [B, BOMB]], { iron: { rivets: 1, blows: 2 } });
    assert.ok(typesOf(shoot(sim, 6, 1)).includes(Ev.BOSS_OPEN));
});

test('every row it sends has an armour below it', () => {
    const sim = new Simulation({ seed: 4, invasion: steadyInvasion({ every: 5, species: 4, start: 1, rush: false }), boss: { hp: 5, moveEvery: 60, angryPace: 1, iron: IRON } });
    const hasIron = () => sim.grid.cols.some(([first], col) => first.kind === Kind.ARMOR && sim.boss.covers(col));
    assert.ok(hasIron());
    for (let rows = 0; rows < 4; rows++) {
        do sim.step(); while (!sim.drain().some(({ type }) => type === Ev.ROW));
        assert.ok(hasIron());
    }
});

test('with nothing but iron left to grab a row comes at once', () => {
    const sim = fight([[inIron(G)], [inIron(B)], [], [], [], [], []], { iron: IRON });
    for (let i = 0; i < 30; i++) sim.step();
    assert.ok(sim.grid.count > COLS);
});

/** Let time pass until something happens. @returns {Object[]} what happened up to then */
function waitFor(sim, type, most = 400) {
    const events = [];
    for (let i = 0; i < most && !events.some((event) => event.type === type); i++) {
        sim.step();
        events.push(...sim.drain());
    }
    assert.ok(events.some((event) => event.type === type), type);
    return events;
}

test('a rocket that takes off below it hits it, whatever its colour, and digs the way', () => {
    const sim = fight([[G, R], [G], [rocket(G), B], [], [B], [], [G]], { rockets: ROCKETS });
    shoot(sim, 6, 3);
    assert.equal(sim.boss.hp, 10, 'the rocket has not left yet');
    waitFor(sim, Ev.BOSS_HIT);
    assert.deepEqual([sim.boss.hp, sim.grid.cols[2].length], [10 - ROCKETS.damage, 0]);
});

test('a rocket far from it, or that flies along the row, does not touch it', () => {
    const far = fight([[rocket(G)], [G], [], [B], [], [], [G]], { rockets: ROCKETS });
    shoot(far, 6, 2);
    const across = fight([[R], [G], [BOMB + 6 + G], [], [B], [], [G]], { rockets: ROCKETS });
    shoot(across, 6, 3);
    for (const sim of [far, across]) {
        waitFor(sim, Ev.BURST);
        assert.equal(sim.boss.hp, 10);
    }
});

test('the last rocket ends the fight, and nothing is left burning', () => {
    const sim = fight([[G, R], [G], [rocket(G), B], [], [B], [], [G]], { hp: 2, rockets: ROCKETS });
    shoot(sim, 6, 3);
    waitFor(sim, Ev.BOSS_DOWN);
    for (let i = 0; i < 30; i++) sim.step();
    assert.deepEqual([sim.grid.count, sim.still], [0, true]);
});

const TWO_LIVES = {
    isLast: true,
    lives: [{ hp: 2, bombs: BOMBS, angry: { iron: IRON } }, { hp: 4, rockets: ROCKETS, angry: { bombs: BOMBS, rockets: ROCKETS } }],
};

/** A fight with a mothership that has more than one life. */
function longFight(columns) {
    const sim = new Simulation({
        invasion: steadyInvasion({ every: 999, species: 3, start: 2, rush: false }),
        boss: { moveEvery: 9999, angryPace: 2, ...TWO_LIVES },
    });
    let id = 1000;
    sim.grid.cols = columns.map((list) => list.map((code) => alienOf(id++, code)));
    sim.boss.core = R;
    sim.drain();
    return sim;
}

/** Take the first life away, and be there when it falls. */
function firstLife() {
    const sim = longFight([[G, R, R], [], [], [B, G], [], [], [B]]);
    return { sim, types: typesOf(shoot(sim, 0, 2)) };
}

test('at half of a life it changes its tricks, and the iron comes with the armours that open it', () => {
    const sim = longFight([[G, R], [G, B, G], [], [B, G, B], [], [], []]);
    const events = shoot(sim, 0, 2);
    assert.deepEqual(events.find(({ type }) => type === Ev.BOSS_ARM).tricks, ['iron']);
    assert.ok(sim.boss.isShut);
    const plated = sim.grid.spots.filter(({ alien }) => alien.kind === Kind.ARMOR);
    assert.equal(plated.length, IRON.rivets);
    assert.ok(plated.every(({ col, row }) => row < sim.grid.cols[col].length - 1));
});

test('when a life ends another begins: the formation falls, nothing comes for a while, then everything again', () => {
    const { sim, types } = firstLife();
    assert.ok(types.includes(Ev.BOSS_BREAK) && !types.includes(Ev.BOSS_DOWN));
    assert.deepEqual([sim.boss.isDown, sim.boss.isRising, sim.boss.form, sim.boss.strength, sim.grid.count], [false, true, 0, 0, 0]);
    waitFor(sim, Ev.BOSS_BORN);
    assert.deepEqual([sim.boss.isRising, sim.boss.form, sim.boss.strength, sim.boss.hp], [false, 1, 1, 4]);
    assert.equal(sim.grid.count, COLS * 2);
    assert.ok(sim.boss.core >= 0);
    const [plated] = sim.grid.spots.filter(({ alien }) => alien.kind === Kind.ROCKET);
    assert.ok(plated.alien.upright && sim.boss.covers(plated.col));
});

test('nothing hurts it between two lives, and a shot stays there', () => {
    const { sim } = firstLife();
    sim.held = [alienOf(3000, R)];
    sim.moveTo(2);
    sim.act();
    for (let i = 0; i < 12; i++) sim.step();
    assert.deepEqual([sim.boss.hp, sim.grid.cols[2].length], [4, 1]);
});

test('only its last life is the end, and it says that it is the last of all', () => {
    const { sim } = firstLife();
    waitFor(sim, Ev.BOSS_BORN);
    const events = [];
    for (let i = 0; i < 2; i++) {
        sim.boss.core = R;
        sim.boss.take(2, [alienOf(4000 + i, R), alienOf(4100 + i, R)]);
        events.push(...sim.drain());
    }
    assert.deepEqual(events.find(({ type }) => type === Ev.BOSS_ARM).tricks, ['bombs', 'rockets']);
    assert.deepEqual(events.at(-1), { type: Ev.BOSS_DOWN, isLast: true });
    assert.ok(sim.boss.isDown);
});
