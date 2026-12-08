import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Controls } from '../js/input/Controls.js';
import { Btn } from '../js/sim/Buttons.js';

/** A gamepad with the given buttons pressed, as navigator.getGamepads() reports it. */
const pad = (...pressed) => ({
    axes: [0, 0],
    buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.includes(i) })),
});

function withPads(read, fn) {
    const nav = globalThis.navigator;
    const had = Object.getOwnPropertyDescriptor(nav, 'getGamepads');
    Object.defineProperty(nav, 'getGamepads', { value: read, configurable: true });
    try {
        fn();
    } finally {
        if (had) Object.defineProperty(nav, 'getGamepads', had);
        else delete nav.getGamepads;
    }
}

const noWindow = { addEventListener: () => {} };

test('a gamepad fire press starts a run from any menu, polled once per tick', () => {
    let pads = [pad()];
    withPads(() => pads, () => {
        const controls = new Controls(noWindow);
        controls.poll();
        assert.equal(controls.consume('start'), false);

        pads = [pad(2)];
        controls.poll();
        assert.equal(controls.consume('start'), true, 'the press is seen without reading the buttons for the fight');
        assert.equal(controls.bits() & Btn.FIRE, Btn.FIRE);

        controls.poll();
        assert.equal(controls.consume('start'), false, 'held, not pressed again');

        pads = [pad()];
        controls.poll();
        pads = [pad(0)];
        controls.poll();
        assert.equal(controls.consume('start'), true, 'jump starts too');
    });
});

test('a button still held when the run ends does not restart it by itself', () => {
    let pads = [pad(2)];
    withPads(() => pads, () => {
        const controls = new Controls(noWindow);
        controls.poll();
        controls.release();
        controls.clearActions();
        assert.equal(controls.bits(), 0);
        controls.poll();
        assert.equal(controls.consume('start'), false);
        pads = [pad()];
        controls.poll();
        pads = [pad(2)];
        controls.poll();
        assert.equal(controls.consume('start'), true);
    });
});
