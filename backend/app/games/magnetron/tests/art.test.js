import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BARREL_STEPS, barrelStep } from '../js/render/art/enemies.js';
import { Raster, mirrorAround, rotate } from '../js/render/art/raster.js';

test('a raster ellipse is symmetric round its centre', () => {
    const rows = new Raster(9, 7).ellipse(4.5, 3.5, 4, 3, 'o').rows();
    assert.deepEqual(rows, rows.toReversed(), 'top and bottom match');
    assert.deepEqual(rows.map((row) => [...row].toReversed().join('')), rows, 'left and right match');
    assert.equal(rows[3][4], 'o');
    assert.equal(rows[0][0], '.');
});

test('a polygon fills its inside only', () => {
    const rows = new Raster(6, 6).polygon([[0, 0], [6, 0], [0, 6]], 'p').rows();
    assert.equal(rows[0][0], 'p');
    assert.equal(rows[5][5], '.');
});

test('a mirrored shape has a true centre line', () => {
    const rows = mirrorAround(['..a', '.aa'], 'aaaa');
    assert.deepEqual(rows, ['..a.', '.aa.', 'aaaa', '.aa.', '..a.']);
});

test('turning a mask keeps its size and its centre, and a quarter turn swings right to down', () => {
    const bar = ['.....', '.....', '..xxx', '.....', '.....'];
    const turned = rotate(bar, Math.PI / 2, 5);
    assert.equal(turned.length, 5);
    assert.ok(turned.every((row) => row.length === 5));
    assert.equal(turned[4][2], 'x', 'what pointed right now points down (y grows downward)');
    assert.equal(turned[2][4], '.');
});

test('a barrel picture is picked by the angle it points along', () => {
    assert.equal(barrelStep(0), 0);
    assert.equal(barrelStep(Math.PI), BARREL_STEPS / 2);
    assert.equal(barrelStep(-Math.PI / 2), (BARREL_STEPS * 3) / 4, 'up is three quarters round, as y grows downward');
    assert.equal(barrelStep(Math.PI * 2 - 1e-9), 0, 'a full turn comes back to the start');
});
