import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { Rewards } from '../js/app/Rewards.js';
import { Cur8Platform } from '../js/platform/Cur8Platform.js';
import { levelUpLines, runDetails, xpLines } from '../js/platform/PlatformGateway.js';

const RUN = { score: 1200, wave: 4, kills: 90, bestCombo: 15, bestChain: 3, ticks: 5000, seed: 7 };

/** An SDK that writes down the calls it gets. */
function fakeSdk(overrides = {}) {
    const calls = [];
    const handlers = {};
    const note = (name) => (...args) => {
        calls.push([name, ...args]);
        return Promise.resolve();
    };
    const sdk = {
        init: note('init'), gameOver: note('gameOver'), resetSession: note('resetSession'), saveProgress: note('saveProgress'),
        on: (type, handler) => { handlers[type] = handler; },
        ...overrides,
    };
    globalThis.PlatformSDK = sdk;
    return { calls, handlers, names: () => calls.map(([name]) => name) };
}

afterEach(() => { delete globalThis.PlatformSDK; });

test('a run reaches the platform with its score and its details', () => {
    const { calls } = fakeSdk();
    new Cur8Platform().finishRun(RUN);
    assert.deepEqual(calls, [['gameOver', 1200, { extra_data: runDetails(RUN) }]]);
    assert.equal(runDetails(RUN).waves_cleared, 3);
    assert.equal(runDetails(RUN).cosmic_runs, 1);
    assert.equal(runDetails({ ...RUN, bestCombo: 14 }).cosmic_runs, 0);
});

test('every run opens its own session, the first one too', () => {
    const { names } = fakeSdk();
    const platform = new Cur8Platform();
    for (let i = 0; i < 2; i++) {
        platform.startRun();
        platform.finishRun(RUN);
    }
    assert.deepEqual(names(), ['resetSession', 'gameOver', 'resetSession', 'gameOver']);
});

test('a reward announced twice is shown once', async () => {
    const { handlers } = fakeSdk();
    const platform = new Cur8Platform();
    const shown = [];
    platform.onReward((lines) => shown.push(lines));
    await platform.connect();
    const payload = { xp_earned: 12.34 };
    handlers.showXPBanner(payload);
    handlers.showXPBanner(payload);
    assert.deepEqual(shown, [['+12.3 XP']]);
});

test('without a platform or with a broken one the game goes on', async () => {
    const alone = new Cur8Platform();
    await alone.connect();
    alone.startRun();
    alone.finishRun(RUN);
    assert.equal(await alone.loadBest(), 0);
    fakeSdk({ loadProgress: () => Promise.reject(new Error('offline')) });
    assert.equal(await new Cur8Platform().loadBest(), 0);
});

test('coins are announced only to who can keep them', () => {
    assert.deepEqual(levelUpLines({ new_level: 5, coins_awarded: 50 }), ['LEVEL 5!', '+50 COINS']);
    assert.deepEqual(levelUpLines({ new_level: 5, coins_awarded: 50, user_data: { is_anonymous: true } }), ['LEVEL 5!']);
    assert.deepEqual(xpLines({ xp_earned: 0 }), []);
});

test('rewards are shown one after the other', () => {
    const rewards = new Rewards();
    rewards.add(['A']);
    rewards.add(['B']);
    const seen = [];
    while (rewards.current) {
        if (seen.at(-1) !== rewards.current.lines[0]) seen.push(rewards.current.lines[0]);
        rewards.tick();
    }
    assert.deepEqual(seen, ['A', 'B']);
});
