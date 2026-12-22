import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Grip } from '../js/input/Grip.js';

/** a field from 10 to 90 on both axes, like World.steer */
function field() {
    const aims = [];
    const steer = (aim) => {
        const got = { x: Math.min(90, Math.max(10, aim.x)), y: Math.min(90, Math.max(10, aim.y)) };
        aims.push(got);
        return got;
    };
    return { aims, steer, last: () => aims.at(-1) };
}

test('the ship moves by the slide times the gain, wherever the finger came down', () => {
    const { steer, last } = field();
    const grip = new Grip({ x: 200, y: 150 }, { x: 40, y: 50 });
    grip.follow({ x: 210, y: 145 }, 2, steer);
    assert.deepEqual(last(), { x: 60, y: 40 });
});

test('past an edge the finger is taken up there: coming back answers at once', () => {
    const { steer, last } = field();
    const grip = new Grip({ x: 0, y: 0 }, { x: 80, y: 50 });
    grip.follow({ x: 30, y: 0 }, 2, steer);
    assert.deepEqual(last(), { x: 90, y: 50 }, 'held at the edge');
    grip.follow({ x: 25, y: 0 }, 2, steer);
    assert.deepEqual(last(), { x: 80, y: 50 }, 'five back is ten back, not still at the edge');
});

test('an edge on one axis leaves the other as it was', () => {
    const { steer, last } = field();
    const grip = new Grip({ x: 0, y: 0 }, { x: 50, y: 85 });
    grip.follow({ x: 3, y: 20 }, 2, steer);
    assert.deepEqual(last(), { x: 56, y: 90 });
    grip.follow({ x: 6, y: 15 }, 2, steer);
    assert.deepEqual(last(), { x: 62, y: 80 });
});
