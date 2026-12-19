import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FinaleTally } from '../js/app/FinaleTally.js';
import { LevelMission } from '../js/app/missions.js';
import { RANKS, rankOf } from '../js/config/Ranks.js';
import { LEVELS_PER_WORLD, MAX_STARS, WORLDS } from '../js/config/Worlds.js';
import { Career } from '../js/sim/Career.js';

const ALL = WORLDS.length * LEVELS_PER_WORLD * MAX_STARS;

test('every star brings the next rank closer, and the last rank wants them all', () => {
    assert.deepEqual([0, 49, 50, 124, ALL].map((stars) => rankOf(stars).rank.name), ['ROOKIE', 'ROOKIE', 'PILOT', 'HERO', 'IMMORTAL']);
    assert.equal(RANKS.at(-1).stars, ALL);
    assert.deepEqual([rankOf(62.5).part, rankOf(ALL).part, rankOf(ALL).next], [0.5, 1, null]);
});

test('who has won every level is at least a pilot', () => {
    assert.equal(rankOf(WORLDS.length * LEVELS_PER_WORLD).rank.name, 'PILOT');
});

test('the stars are counted one world after the other, up to the last one', () => {
    const tally = new FinaleTally([30, 20, 10, 0, 15]);
    assert.deepEqual([tally.at(0).total, tally.at(0).landed, tally.at(tally.length).total, tally.at(tally.length).landed], [0, 0, 75, 5]);
    let before = 0;
    for (let tick = 1; tick <= tally.length; tick++) {
        const { total } = tally.at(tick);
        assert.ok(total >= before);
        before = total;
    }
});

test('each medal lands once and each new rank is told once', () => {
    const tally = new FinaleTally([30, 30, 30, 30, 30]);
    const news = Array.from({ length: tally.length }, (_, i) => tally.newsAt(i + 1));
    assert.deepEqual(news.map(({ landed }) => landed).filter((each) => each !== null), [0, 1, 2, 3, 4]);
    assert.deepEqual(news.map(({ rank }) => rank).filter((each) => each !== null), [1, 2, 3, 4, 5]);
    assert.equal(news.reduce((sum, { stars }) => sum + stars, 0), ALL);
});

/** Where a mission goes when it ends. */
function endOf(place, verdict) {
    const shown = [];
    const app = { career: new Career(), careerSync: { save: () => shown.length }, replace: (name) => shown.push(name) };
    const mission = new LevelMission(app, place);
    mission.finish(mission.start(), verdict);
    return shown;
}

test('only the last mothership, when beaten, opens the finale', () => {
    const last = { world: WORLDS.length - 1, level: LEVELS_PER_WORLD - 1 };
    assert.deepEqual(endOf(last, 'won'), ['finale']);
    assert.deepEqual(endOf(last, 'invaded'), ['levelResults']);
    for (let world = 0; world < last.world; world++) assert.deepEqual(endOf({ world, level: last.level }, 'won'), ['levelResults']);
    assert.deepEqual(endOf({ world: last.world, level: 0 }, 'won'), ['levelResults']);
});
