import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Best } from '../js/app/Best.js';
import { CareerSync } from '../js/app/CareerSync.js';
import { MissionMode, SurvivorMode, modeFor } from '../js/app/modes.js';
import { weekLeft } from '../js/app/week.js';
import { WeeklyTop } from '../js/app/WeeklyTop.js';
import { MISSIONS } from '../js/config/Mission.js';
import { runDetails } from '../js/platform/PlatformGateway.js';
import { RankingServer } from '../js/platform/RankingServer.js';
import { MissionsServer } from '../js/platform/MissionsServer.js';
import { Career } from '../js/sim/Career.js';
import { MapRoute, SurvivorRoute } from '../js/sim/routes.js';
import { field } from './helpers.js';

test('the first mission is open; the next opens when the one before it is won', () => {
    const career = new Career();
    assert.ok(career.isOpen(1));
    assert.ok(!career.isOpen(2));
    assert.equal(career.current, 1);
    const lost = career.record(1, { won: false, score: 900 });
    assert.deepEqual(lost, { isNew: true, best: 900, unlocked: null });
    assert.ok(!career.isOpen(2));
    const won = career.record(1, { won: true, score: 500 });
    assert.deepEqual(won, { isNew: false, best: 900, unlocked: 2 });
    assert.ok(career.isOpen(2));
    assert.equal(career.current, 2);
    assert.equal(career.record(1, { won: true, score: 100 }).unlocked, null, 'it opens only once');
});

test('the last mission opens nothing, and on this computer every mission is open', () => {
    const career = new Career();
    for (const { number } of MISSIONS) career.record(number, { won: true, score: 10 });
    assert.equal(career.record(MISSIONS.length, { won: true, score: 1 }).unlocked, null);
    assert.equal(career.current, MISSIONS.length);
    assert.ok(new Career({ allOpen: true }).isOpen(MISSIONS.length));
});

test('merging keeps the best of both sides, and says when this side knew more', () => {
    const career = new Career();
    career.record(1, { won: true, score: 700 });
    assert.ok(career.merge({ 1: { won: false, best: 900 }, 2: { won: false, best: 50 } }));
    assert.deepEqual(career.missions, { 1: { won: true, best: 900 }, 2: { won: false, best: 50 } });
    assert.ok(!career.merge({ 1: { won: true, best: 900 }, 2: { won: false, best: 50 } }), 'nothing new to send');
});

/** A server in memory, that keeps the best like the real one. */
function memoryServer(saved = {}) {
    const calls = [];
    return {
        calls,
        load: async () => saved,
        save: async (missions) => {
            calls.push(structuredClone(missions));
            return missions;
        },
    };
}

test('the career comes from the server, and what the server lacked goes back to it', async () => {
    const career = new Career();
    career.record(1, { won: true, score: 300 });
    const server = memoryServer({ 1: { won: false, best: 100 } });
    await new CareerSync(server, career).load();
    assert.equal(server.calls.length, 1);
    assert.deepEqual(server.calls[0], { 1: { won: true, best: 300 } });
    const quiet = memoryServer({ 1: { won: true, best: 300 } });
    await new CareerSync(quiet, career).load();
    assert.equal(quiet.calls.length, 0);
});

test('the servers fail soft: no answer is null, never an error', async () => {
    const down = async () => {
        throw new Error('offline');
    };
    const refused = async () => ({ ok: false });
    assert.equal(await new MissionsServer(down).load(), null);
    assert.equal(await new MissionsServer(refused).save({}), null);
    assert.equal(await new RankingServer(down).load(), null);
    const top = new WeeklyTop(new RankingServer(down));
    await top.refresh();
    assert.ok(top.offline);
    assert.equal(top.leaderLine, null);
});

test('the week ends on Monday at midnight UTC; the leader line names the first', async () => {
    const sundayNoon = Date.UTC(2026, 11, 27, 12);
    assert.equal(weekLeft(sundayNoon), '12H');
    assert.equal(weekLeft(Date.UTC(2026, 11, 21, 0, 30)), '7D 0H', 'just past Monday midnight');
    assert.equal(weekLeft(Date.UTC(2026, 11, 22, 10)), '5D 14H');
    const ranking = { entries: [{ rank: 1, name: 'luciojolly', score: 4200, me: false }], me: null, players: 1, paid: 10, ranked: true };
    const top = new WeeklyTop({ load: async () => ranking }, () => sundayNoon);
    await top.refresh();
    assert.equal(top.leaderLine, '1. LUCIOJOLLY 4200');
    assert.equal(top.endLine, 'ENDS IN 12H');
});

test('what the platform keeps of a survivor run, for the quests', () => {
    assert.deepEqual(runDetails({ stages: 7, kills: 120, bestChain: 5, bestCombo: 33, time: 301.6 }), {
        stages: 7, stages_cleared: 6, checkpoints: 2, enemies_defeated: 120, best_chain: 5, best_combo: 33, seconds: 302,
    });
});

/** The pieces of the app a mode talks to, recording what it is told. */
function fakeApp() {
    const told = { runs: [], bests: [], screens: [], saves: 0 };
    const app = {
        told,
        best: new Best(),
        career: new Career(),
        careerSync: { save: async () => { told.saves += 1; } },
        platform: { startRun: () => told.runs.push('start'), finishRun: (report) => told.runs.push(report), saveBest: (score) => told.bests.push(score) },
        go: (name, params) => told.screens.push({ name, params }),
    };
    return app;
}

test('a survivor run opens a session, and its end sends the score to the ranking', () => {
    const app = fakeApp();
    const mode = modeFor(app, { mode: 'survivor' });
    assert.ok(mode instanceof SurvivorMode);
    assert.ok(mode.route() instanceof SurvivorRoute);
    mode.start();
    const world = field();
    world.score = 1234;
    world.kills = 9;
    mode.finish(world);
    assert.equal(app.told.runs[0], 'start');
    assert.equal(app.told.runs[1].score, 1234);
    assert.deepEqual(app.told.bests, [1234], 'a new best is kept by the platform');
    const [{ name, params }] = app.told.screens;
    assert.equal(name, 'result');
    assert.equal(params.mode, 'survivor');
    assert.equal(params.isNew, true);
    assert.deepEqual(params.again, { mode: 'survivor' });
});

test('a mission run never reaches the ranking; won, it opens the next and is saved', () => {
    const app = fakeApp();
    const mode = modeFor(app, { mission: 1 });
    assert.ok(mode instanceof MissionMode);
    assert.ok(mode.route() instanceof MapRoute);
    mode.start();
    const world = field();
    world.score = 800;
    world.state = 'won';
    mode.finish(world);
    assert.deepEqual(app.told.runs, []);
    assert.equal(app.told.saves, 1);
    assert.ok(app.career.won(1));
    const [{ params }] = app.told.screens;
    assert.equal(params.mode, 'mission');
    assert.equal(params.unlocked, 2);
    assert.deepEqual(params.again, { mission: 1 });
    mode.leave('quit');
    assert.deepEqual(app.told.screens.at(-1), { name: 'missions', params: { mission: 1 } });
});
