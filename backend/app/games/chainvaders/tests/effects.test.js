import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COMBO_LOOKS, SPECIES_TONES } from '../js/config/Palette.js';
import { BITS } from '../js/render/bitData.js';
import { BOMB_BLAST, SPECIES_BLASTS } from '../js/render/blastStyles.js';
import { TIER_FIGURES } from '../js/render/tierFigures.js';

const AT = { x: 50, y: 50 };

/** The pixels a drawing covers. */
function inked(draw) {
    const pixels = new Set();
    draw({
        fillRect(x, y, w, h) {
            assert.ok([x, y, w, h].every(Number.isInteger), `${x} ${y} ${w} ${h} is not on the pixel grid`);
            for (let i = 0; i < w * h; i++) pixels.add(`${x + (i % w)}:${y + Math.floor(i / w)}`);
        },
    });
    return pixels;
}

/** How much two shapes have in common, 0 to 1. */
function likeness(a, b) {
    const shared = [...a].filter((pixel) => b.has(pixel)).length;
    return shared / (a.size + b.size - shared);
}

function assertDifferent(shapes) {
    shapes.forEach((shape, i) => {
        for (const other of shapes.slice(0, i)) assert.ok(likeness(shape, other) < 0.75, `shape ${i} looks like another one`);
    });
}

test('every drawing has rows of the same width', () => {
    for (const [name, frames] of Object.entries(BITS)) {
        for (const rows of frames) assert.equal(new Set(rows.map((row) => row.length)).size, 1, name);
    }
});

test('every species explodes in its own shape', () => {
    assert.equal(SPECIES_BLASTS.length, SPECIES_TONES.length);
    const styles = [...SPECIES_BLASTS, BOMB_BLAST];
    for (const style of styles) {
        for (let age = 0; age < style.life; age++) inked((ctx) => style.draw(ctx, AT, age / style.life, 1.3));
        for (const bit of style.bits()) assert.ok(BITS[bit.name], bit.name);
    }
    assertDifferent(styles.map((style) => inked((ctx) => style.draw(ctx, AT, 0.5, 1))));
});

test('every tier of the combo opens its own figure', () => {
    assert.equal(TIER_FIGURES.length, COMBO_LOOKS.length);
    assertDifferent(TIER_FIGURES.map((draw) => inked((ctx) => draw(ctx, AT, 14))));
});
