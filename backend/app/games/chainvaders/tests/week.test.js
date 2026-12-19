import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WeeklyTop } from '../js/app/WeeklyTop.js';
import { weekLeft } from '../js/app/week.js';

const at = (iso) => weekLeft(Date.parse(iso));

test('the week ends on Monday at 00:00 UTC, as on the platform', () => {
    assert.equal(at('2026-12-14T00:00:00Z'), '7D 0H');
    assert.equal(at('2026-12-19T19:30:00Z'), '1D 5H');
    assert.equal(at('2026-12-20T00:00:00Z'), '1D 0H');
    assert.equal(at('2026-12-20T00:00:01Z'), '1D 0H');
    assert.equal(at('2026-12-20T01:00:00Z'), '23H');
    assert.equal(at('2026-12-20T23:59:59Z'), '1H');
});

test('the line of the leader is there only when it is known, and fits the card', async () => {
    let ranking = null;
    const top = new WeeklyTop({ load: async () => ranking });
    await top.refresh();
    assert.equal(top.leaderLine, null);
    assert.equal(top.prizeLine, null);
    assert.ok(top.offline);
    ranking = { entries: [{ name: 'averyveryLongName', score: 123456 }], paid: 10 };
    await top.refresh();
    assert.equal(top.leaderLine, '1. AVERYVERY 123456');
    assert.equal(top.prizeLine, 'TOP 10 WIN');
    ranking = { entries: [], paid: 10 };
    await top.refresh();
    assert.equal(top.leaderLine, null);
});

test('without an answer the ranking last seen stays', async () => {
    const answers = [{ entries: [{ name: 'a', score: 1 }], paid: 10 }, null];
    const top = new WeeklyTop({ load: async () => answers.shift() });
    await top.refresh();
    await top.refresh();
    assert.equal(top.leader.name, 'a');
    assert.ok(top.offline);
});
