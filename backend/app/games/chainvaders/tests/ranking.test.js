import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RankingServer } from '../js/platform/RankingServer.js';
import { measure } from '../js/render/Font.js';
import { Avatars, avatarUrl, toneOf } from '../js/render/ui/Avatars.js';
import { RankingTable, cutName } from '../js/render/ui/RankingTable.js';
import { RankingScreen } from '../js/screens/RankingScreen.js';

const ANSWER = { entries: [], me: null, players: 0, paid: 10, ranked: true };
const settle = () => new Promise((resolve) => setImmediate(resolve));

test('the ranking comes from the server of the game, and nothing is thrown without it', async () => {
    const asked = [];
    const server = new RankingServer(async (url) => {
        asked.push(url);
        return { ok: true, json: async () => ANSWER };
    });
    assert.deepEqual(await server.load(), ANSWER);
    assert.deepEqual(asked, ['/api/chainvaders/ranking']);
    assert.equal(await new RankingServer(async () => ({ ok: false })).load(), null);
    assert.equal(await new RankingServer(() => Promise.reject(new Error('offline'))).load(), null);
});

test('a long name is cut to the room there is', () => {
    const name = 'averyverylongname';
    assert.ok(measure(cutName(name, 50, measure)) <= 50);
    assert.equal(cutName('bob', 50, measure), 'BOB');
    assert.equal(cutName('bob', 0, measure), 'B');
});

test('an avatar is asked for once, and who has none keeps the tile', async () => {
    const asked = [];
    const load = async (url) => {
        asked.push(url);
        if (url === avatarUrl('nobody')) throw new Error('404');
        return 'image';
    };
    const avatars = new Avatars({ font: null, load, shrink: (image, size) => `${image}${size}` });
    assert.equal(avatars.portrait(null), null);
    for (const steem of ['ann', 'nobody', 'ann', 'nobody']) assert.equal(avatars.portrait(steem), null);
    await settle();
    assert.equal(avatars.portrait('ann'), 'image9');
    assert.equal(avatars.portrait('nobody'), null);
    assert.deepEqual(asked, [avatarUrl('ann'), avatarUrl('nobody')]);
    assert.equal(toneOf('ann'), toneOf('ann'));
});

/** The screen on a small phone, with some players in the ranking. */
function screenWith(players) {
    const shown = [];
    const sounds = [];
    const entries = Array.from({ length: players }, (_, i) => ({ rank: i + 1, name: `p${i}`, steem: null, score: 100 - i, me: false }));
    const drawn = [];
    const app = {
        layout: { w: 132, h: 261 },
        renderer: { clear() { /* no picture here */ } },
        audio: { play: (name) => sounds.push(name) },
        rewards: { tick() { /* none */ }, current: null },
        weeklyTop: { ranking: { ...ANSWER, entries, players }, offline: false, endLine: '', prizeLine: '', refresh: async () => {} },
        ui: { header() { /* no picture here */ }, text() { /* no picture here */ }, button() { /* no picture here */ }, weekly: { news() { /* no picture here */ } } },
        rankingTable: { box() { /* no picture here */ }, mine() { /* no picture here */ }, rows: (ctx, box, ranking, state) => drawn.push({ ...state, box }) },
        show: (name) => shown.push(name),
    };
    const screen = new RankingScreen(app);
    screen.enter();
    const scroll = () => {
        screen.draw(null);
        return drawn.at(-1).scroll;
    };
    scroll();
    return { screen, shown, sounds, scroll, most: RankingTable.maxScroll(players, drawn[0].box) };
}

test('the rows scroll with the finger, the wheel and the arrows, and stop at both ends', () => {
    const { screen, sounds, scroll, most } = screenWith(50);
    assert.ok(most > 0);
    screen.drag(30);
    assert.equal(scroll(), 0);
    screen.drag(-30);
    assert.equal(scroll(), 30);
    assert.equal(screen.wheel(-1), true);
    assert.equal(scroll(), 4);
    screen.key('down');
    assert.equal(scroll(), 4 + RankingTable.ROW_H);
    screen.drag(-9999);
    assert.equal(scroll(), most);
    const before = sounds.length;
    screen.key('down');
    assert.equal(sounds.length, before);
    const few = screenWith(3);
    few.screen.drag(-50);
    assert.equal(few.scroll(), 0);
});

test('a finger that scrolled presses nothing, a tap does', () => {
    const { screen, shown } = screenWith(50);
    const { x, y } = screen.menu.buttons.find(({ id }) => id === 'play');
    const point = { x: x + 3, y: y + 3, mouse: false, travel: 0 };
    screen.press({ ...point, climb: 60 });
    assert.deepEqual(shown, []);
    screen.press({ ...point, climb: 1 });
    screen.key('back');
    assert.deepEqual(shown, ['fight', 'title']);
});
