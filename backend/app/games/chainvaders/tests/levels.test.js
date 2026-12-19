import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LevelMission, SurvivorMission } from '../js/app/missions.js';
import { CareerSync } from '../js/app/CareerSync.js';
import { LEVELS_PER_WORLD, MAX_STARS, WORLDS, isBoss, isReady, levelAt, levelName } from '../js/config/Worlds.js';
import { TICK_RATE } from '../js/config/Tuning.js';
import { measure } from '../js/render/Font.js';
import { mapPath } from '../js/render/ui/mapPath.js';
import { Career } from '../js/sim/Career.js';
import { Ev } from '../js/sim/Events.js';
import { Goal } from '../js/sim/Goal.js';
import { Stars } from '../js/sim/Stars.js';
import { BOMB, columnsOf, isArmored } from '../js/sim/board.js';
import { attempt, replay, solution } from '../tools/levels.js';

const BOSS = LEVELS_PER_WORLD - 1;
const SIM = { score: 900, wave: 3, kills: 40, bestChain: 2, combo: { best: 7 }, tick: 1000, over: true };
const FIELD_W = 126;
/** enough to find a way that wins three stars */
const QUICK = { width: 5000 };
const READY = WORLDS.filter((_, world) => isReady(world)).length;
const PLACES = WORLDS.flatMap(({ levels }, world) => levels.map((_, level) => ({ world, level })));

test('at the start only the first level of the first world is open', () => {
    const career = new Career();
    assert.ok(career.isOpen({ world: 0, level: 0 }));
    assert.ok(!career.isOpen({ world: 0, level: 1 }));
    assert.deepEqual(WORLDS.map((_, world) => career.isWorldOpen(world)), [true, false, false, false, false]);
    assert.deepEqual([career.currentWorld, career.current(0).level, career.totalStars, career.maxStars], [0, 0, 0, READY * LEVELS_PER_WORLD * MAX_STARS]);
});

test('winning opens the next level, up to the worlds that are ready', () => {
    const career = new Career();
    for (let level = 0; level < BOSS; level++) career.record({ world: 0, level }, 1);
    assert.ok(career.isOpen({ world: 0, level: BOSS }));
    assert.equal(career.next({ world: 0, level: 3 }).level, 4);
    career.record({ world: 0, level: BOSS }, 2);
    assert.equal(career.worldStars(0), BOSS + 2);
    assert.equal(career.isWorldOpen(1), isReady(1));
    assert.equal(career.currentWorld, isReady(1) ? 1 : 0);
});

test('a worse result never takes stars away', () => {
    const career = new Career();
    const place = { world: 0, level: 0 };
    career.record(place, 3);
    career.record(place, 1);
    assert.equal(career.starsOf(place), 3);
    career.record(place, 9);
    assert.equal(career.starsOf(place), 3);
});

test('after the last level there is nothing, and a world to come is closed even to look around', () => {
    const last = WORLDS.findLastIndex((_, world) => isReady(world));
    assert.equal(new Career().next({ world: last, level: BOSS }), null);
    assert.ok(WORLDS.every((_, world) => new Career({ allOpen: true }).isWorldOpen(world) === isReady(world)));
    assert.equal(levelName({ world: 1, level: 6 }), '2-7');
    assert.ok(isBoss({ level: BOSS }) && !isBoss({ level: 0 }));
});

test('stars won elsewhere are added and never lower the ones there are', () => {
    const career = new Career();
    career.record({ world: 0, level: 0 }, 2);
    career.merge({ '0-0': 1, '0-1': 3 });
    assert.deepEqual(career.stars, { '0-0': 2, '0-1': 3 });
});

const burst = (...species) => ({ type: Ev.BURST, spots: species.map((each) => ({ alien: { species: each, kind: 'normal' } })) });
const boom = (bombs, others = 0) => Array.from({ length: bombs + others }, (_, i) => ({ alien: { species: 0, kind: i < bombs ? 'bomb' : 'normal' } }));
const STILL = { still: true, combo: { best: 0, count: 0 } };

test('a goal counts only what it asks and waits for the explosions to end', () => {
    const goal = new Goal([{ kind: 'kills', count: 3, species: 1 }, { kind: 'chains', count: 1 }]);
    goal.observe([burst(1, 1, 0, 2), { type: Ev.MATCH, chain: 1, spots: [] }]);
    assert.deepEqual(goal.parts(STILL).map(({ left }) => left), [1, 1]);
    goal.observe([burst(1, 1), { type: Ev.MATCH, chain: 2, spots: [] }, { type: Ev.MATCH, chain: 3, spots: [] }]);
    assert.deepEqual(goal.parts(STILL).map(({ left }) => left), [0, 0]);
    assert.ok(goal.isReached(STILL) && !goal.isReached({ ...STILL, still: false }));
});

test('bombs count one by one, and together only in the same explosion', () => {
    const goal = new Goal([{ kind: 'bombs', count: 5 }, { kind: 'booms', count: 2, size: 2 }]);
    goal.observe([{ type: Ev.MATCH, chain: 1, spots: boom(2, 4) }, { type: Ev.BURST, spots: boom(2, 4) }]);
    goal.observe([{ type: Ev.MATCH, chain: 1, spots: boom(1, 8) }, { type: Ev.BURST, spots: boom(1, 8) }]);
    assert.deepEqual(goal.parts(STILL).map(({ left }) => left), [2, 1]);
});

test('armours count when they break and when they burn, and together only in one blast', () => {
    const goal = new Goal([{ kind: 'cracks', count: 5 }, { kind: 'smashes', count: 2, size: 2 }]);
    const burnt = { alien: { species: 0, kind: 'armor' } };
    const crack = { type: Ev.CRACK, spot: burnt };
    goal.observe([crack, crack, { type: Ev.MATCH, chain: 1, cracks: 2, spots: [] }]);
    goal.observe([crack, { type: Ev.MATCH, chain: 1, cracks: 1, spots: [] }]);
    goal.observe([{ type: Ev.BURST, spots: [burnt] }]);
    assert.deepEqual(goal.parts(STILL).map(({ left, kind }) => [left, kind]), [[1, 'armor'], [1, undefined]]);
});

test('breaking all the iron is enough, whatever else is left', () => {
    const level = { goal: [{ kind: 'iron' }], stars: { shots: [1, 2] }, board: ['rRR.RB'.padEnd(7, '.')], shots: 3 };
    const { moves } = solution(level);
    const run = replay(level, moves);
    assert.deepEqual([moves.length, run.verdict], [1, 'won']);
    assert.ok(run.sim.grid.count > 0);
});

test('rockets count when they take off, and together only in one blast', () => {
    const goal = new Goal([{ kind: 'rockets', count: 5 }, { kind: 'volleys', count: 2, size: 2 }]);
    const rockets = (count) => Array.from({ length: count }, () => ({ alien: { species: 0, kind: 'rocket' } }));
    for (const count of [2, 1]) goal.observe([{ type: Ev.MATCH, chain: 1, spots: rockets(count) }, { type: Ev.BURST, spots: rockets(count) }]);
    assert.deepEqual(goal.parts(STILL).map(({ left }) => left), [2, 1]);
});

test('without the rockets a level that asks only for them is won', () => {
    const level = { goal: [{ kind: 'liftoff' }], stars: { shots: [1, 2] }, board: ['6RB.GR.'], shots: 3 };
    const { moves } = solution(level);
    const run = replay(level, moves);
    assert.deepEqual([moves.length, run.verdict], [1, 'won']);
    assert.ok(run.sim.grid.count > 0);
});

/** The solver has its own copy of the rules, to be quick: it must agree with the game. */
test('what the solver foresees is what happens, rockets included', () => {
    const level = { goal: [{ kind: 'clear' }], stars: { shots: [1, 2] }, board: ['RRB*YGB', 'Yg1B..G'], shots: 9 };
    const { moves } = solution(level) ?? {};
    assert.ok(moves);
    assert.equal(replay(level, moves).verdict, 'won');
});

test('a long chain counts only when it reaches the link asked', () => {
    const goal = new Goal([{ kind: 'chains', count: 1, size: 3 }]);
    goal.observe([1, 2].map((chain) => ({ type: Ev.MATCH, chain, spots: [] })));
    assert.equal(goal.parts(STILL)[0].left, 1);
    goal.observe([{ type: Ev.MATCH, chain: 3, spots: [] }]);
    assert.equal(goal.parts(STILL)[0].left, 0);
});

test('a combo goal shows what is left of the combo going on, until it is reached', () => {
    const goal = new Goal([{ kind: 'combo', count: 8 }]);
    const left = (best, count) => goal.parts({ combo: { best, count } })[0].left;
    assert.deepEqual([left(5, 5), left(5, 0), left(8, 0)], [3, 8, 0]);
});

test('the stars go out one by one and the last one stays', () => {
    const stars = new Stars({ seconds: [5, 10] });
    const at = (seconds) => ({ tick: seconds * TICK_RATE });
    assert.deepEqual([5, 8, 30].map((seconds) => stars.count(at(seconds))), [3, 2, 1]);
    assert.deepEqual([4, 8, 30].map((seconds) => stars.margin(at(seconds))), [1, 2, null]);
    assert.equal(new Stars({ shots: [3, 5] }).count({ fired: 4 }), 2);
});

test('every world is complete and every text fits the field', () => {
    for (const { levels } of WORLDS) assert.ok(levels.length === 0 || (levels.length === LEVELS_PER_WORLD && Boolean(levels.at(-1).boss)));
    for (const place of PLACES) {
        const { goal, hint } = levelAt(place);
        for (const text of [new Goal(goal).text, ...hint]) assert.ok(measure(text) <= FIELD_W, `${levelName(place)} ${text} ${measure(text)}`);
    }
});

test('every level can be won with three stars', () => {
    for (const place of PLACES) {
        const level = levelAt(place);
        const run = level.board ? replay(level, solution(level, QUICK).moves) : attempt(level, 34);
        assert.deepEqual([levelName(place), run.verdict, run.stars.count(run.sim)], [levelName(place), 'won', MAX_STARS]);
    }
});

/** A move that changes nothing: an alien back where it was. */
function putBack({ board }) {
    const col = columnsOf(board).findIndex((list) => list.length > 0 && !isArmored(list.at(-1)) && list.at(-1) !== BOMB);
    return [col, col];
}

test('without playing no level is won, and without shots a still one is lost', () => {
    for (const place of PLACES) {
        const level = levelAt(place);
        if (level.board) assert.equal(replay(level, Array.from({ length: level.shots }, () => putBack(level))).verdict, 'shots', levelName(place));
        else assert.equal(attempt(level, Infinity).verdict, 'invaded', levelName(place));
    }
});

test('the levels of a map never touch, on a phone and on a wide screen', () => {
    for (const area of [{ x: 24, y: 58, w: 84, h: 97 }, { x: 24, y: 58, w: 99, h: 185 }, { x: 60, y: 58, w: 360, h: 138 }]) {
        const path = mapPath(LEVELS_PER_WORLD, area);
        path.forEach((spot, i) => path.slice(i + 1).forEach((other) => {
            assert.ok(Math.abs(spot.x - other.x) >= 26 || Math.abs(spot.y - other.y) >= 26, `${JSON.stringify(spot)} ${JSON.stringify(other)}`);
        }));
    }
});

/** What a mission needs of the game, writing down what it asks. */
function fakeApp() {
    const calls = [];
    const note = (name) => (...args) => { calls.push([name, ...args]); };
    return {
        calls,
        names: () => calls.map(([name]) => name),
        career: new Career(),
        best: { value: 0, submit: () => true },
        platform: { startRun: note('startRun'), finishRun: note('finishRun'), saveBest: note('saveBest') },
        careerSync: { save: note('save') },
        newSeed: () => 7,
        show: note('show'),
        replace: note('replace'),
    };
}

test('a survivor run reaches the ranking, also when the player leaves it', () => {
    const app = fakeApp();
    const mission = new SurvivorMission(app);
    assert.equal(mission.verdict(mission.start()), null);
    assert.equal(mission.status(), null);
    mission.leave('end', SIM);
    assert.deepEqual(app.names(), ['startRun', 'finishRun', 'saveBest', 'replace']);
    assert.equal(app.calls[1][1].score, SIM.score);
});

test('a level never touches the ranking', () => {
    const app = fakeApp();
    const place = { world: 0, level: 0 };
    const mission = new LevelMission(app, place);
    const sim = mission.start();
    assert.equal(mission.verdict(), null);
    assert.equal(mission.status(sim).stars.count, MAX_STARS);
    mission.finish(sim, 'won');
    mission.leave('retry');
    mission.leave('map');
    assert.deepEqual(app.names(), ['save', 'replace', 'show', 'show']);
    assert.equal(app.career.starsOf(place), MAX_STARS);
});

test('a lost level opens nothing and saves nothing', () => {
    const app = fakeApp();
    const mission = new LevelMission(app, { world: 0, level: 0 });
    mission.finish(mission.start(), 'invaded');
    assert.equal(app.career.totalStars, 0);
    assert.deepEqual(app.names(), ['replace']);
    assert.equal(app.calls[0][2].stars, 0);
});

/** A server that keeps the stars, and can be out of reach. */
function fakeServer(saved) {
    const server = { saved, down: false };
    server.load = async () => (server.down ? null : { ...server.saved });
    server.save = async (stars) => {
        if (!server.down) server.saved = { ...server.saved, ...stars };
        return server.down ? null : server.saved;
    };
    return server;
}

test('the stars come back, and the ones not saved go with the next', async () => {
    const career = new Career();
    const server = fakeServer({ '0-0': 2 });
    const sync = new CareerSync(server, career);
    career.record({ world: 0, level: 1 }, 1);
    await sync.load();
    assert.deepEqual(server.saved, { '0-0': 2, '0-1': 1 });
    server.down = true;
    career.record({ world: 0, level: 2 }, 3);
    await sync.save();
    server.down = false;
    career.record({ world: 0, level: 3 }, 1);
    await sync.save();
    assert.deepEqual(server.saved, { '0-0': 2, '0-1': 1, '0-2': 3, '0-3': 1 });
});
