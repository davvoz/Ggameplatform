import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bot } from '../js/app/Bot.js';
import { SPAWN } from '../js/config/Enemies.js';
import { BANDS } from '../js/config/Stages.js';
import { DT } from '../js/config/Tuning.js';
import { Spawner } from '../js/sim/Spawner.js';
import { World } from '../js/sim/World.js';
import { missionThreat } from '../js/sim/threat.js';

const WIDTH = 390;
const LIMIT = 300;

/** Plays a run to its end, or to the time limit; `act` is the player, who may learn talents. */
function playOut(seed, act = () => {}) {
    const world = new World({ width: WIDTH, seed });
    while (world.state === 'play' || world.state === 'talents') {
        if (world.time > LIMIT) break;
        act(world);
        if (world.state === 'talents') world.closeTalents();
        world.step(DT);
    }
    return world;
}

const botRun = (seed) => {
    const bot = new Bot();
    return playOut(seed, (world) => bot.act(world));
};

test('the same seed plays the same run', () => {
    const a = botRun(7);
    const b = botRun(7);
    assert.equal(a.time, b.time);
    assert.equal(a.score, b.score);
});

test('a stage starts with easy waves and opens up as it goes', () => {
    const belt = BANDS.find((band) => band.id === 'belt');
    assert.deepEqual(Spawner.patternsAt(belt, 0).map((wave) => wave.pattern), ['single', 'column']);
    assert.equal(Spawner.patternsAt(belt, 30).length, belt.waves.length);
    assert.ok(Spawner.waveEvery(missionThreat(0), 0) > Spawner.waveEvery(missionThreat(0), 30));
    assert.equal(Spawner.waveEvery(missionThreat(9), 9999), SPAWN.waveEveryMin);
});

test('rocks are on screen from the start', () => {
    const world = new World({ width: WIDTH });
    assert.equal(world.rocks.length, SPAWN.primeRocks);
});

test('standing still loses, but not at once', () => {
    const world = playOut(3);
    assert.equal(world.state, 'dead');
    assert.ok(world.time > 5, `died at ${world.time.toFixed(1)} s`);
    assert.equal(world.score, 0);
});

test('a simple player scores and outlives one that stands still', () => {
    const seeds = [1, 2, 3, 4, 5, 6];
    const runs = seeds.map(botRun);
    const idle = seeds.map((seed) => playOut(seed).time);
    const report = runs.map((world) => `${world.time.toFixed(0)}s ${world.score}pts x${world.bestChain}`).join(' | ');
    for (const [i, world] of runs.entries()) {
        assert.ok(world.score > 0, report);
        assert.ok(world.time > idle[i], report);
    }
    assert.ok(runs.some((world) => world.bestChain >= 3), `some volley should chain 3 kills: ${report}`);
    console.log('bot runs:', report);
});
