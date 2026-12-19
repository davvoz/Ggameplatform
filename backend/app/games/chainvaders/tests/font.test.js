import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GLYPHS } from '../js/render/glyphs.js';
import { magnify } from '../js/render/magnify.js';

const shape = (rows) => rows.map((row) => [...row].map((mark) => mark === '#'));
const text = (cells) => cells.map((row) => row.map((full) => (full ? '#' : '.')).join(''));

test('every letter is 7 pixels tall, with rows of the same width', () => {
    for (const [char, rows] of Object.entries(GLYPHS)) {
        assert.equal(rows.length, 7, char);
        assert.equal(new Set(rows.map((row) => row.length)).size, 1, char);
    }
});

test('digits have the same width, or the score would shake', () => {
    assert.equal(new Set([...'0123456789'].map((digit) => GLYPHS[digit][0].length)).size, 1);
});

test('enlarging keeps straight sides and rounds the corners', () => {
    assert.deepEqual(text(magnify(shape(['##', '##']), 2)), ['.##.', '####', '####', '.##.']);
    assert.deepEqual(text(magnify(shape(['###', '###', '###']), 3)).slice(3, 6), ['#########', '#########', '#########']);
    assert.equal(magnify(shape(GLYPHS.A), 6).length, 42);
});
