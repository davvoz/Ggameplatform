import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../js/core/Rng.js';
import { growCircuits } from '../js/render/circuits.js';

const AREA = { w: 427, bottom: 190 };

const grow = (seed) => {
    const rng = new Rng(seed);
    return growCircuits(AREA, () => rng.next());
};

test('circuits stay inside the picture and have no holes', () => {
    for (let seed = 1; seed <= 40; seed++) {
        const traces = grow(seed);
        assert.ok(traces.length > 5, `seed ${seed}`);
        for (const trace of traces) {
            trace.forEach(({ x, y }, i) => {
                assert.ok(x >= 0 && x < AREA.w && y >= 0 && y < AREA.bottom);
                if (i > 0) assert.ok(Math.abs(x - trace[i - 1].x) <= 1 && trace[i - 1].y - y === 1);
            });
        }
    }
});

test('two circuits never share a pixel', () => {
    for (let seed = 1; seed <= 40; seed++) {
        const spots = grow(seed).flat().map(({ x, y }) => `${x}:${y}`);
        assert.equal(new Set(spots).size, spots.length, `seed ${seed}`);
    }
});
