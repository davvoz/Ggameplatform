import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Menu } from '../js/screens/Menu.js';

const box = (id, x, y, more = {}) => ({ id, x, y, w: 20, h: 10, ...more });

function menuOf(...buttons) {
    const menu = new Menu();
    menu.set(buttons, 0);
    return menu;
}

test('the arrows go to the nearest button that way, and stay when there is none', () => {
    const menu = menuOf(box('a', 0, 0), box('b', 30, 0), box('c', 0, 20));
    menu.key('right', 0);
    assert.equal(menu.focus, 'b');
    menu.key('right', 0);
    assert.equal(menu.focus, 'b');
    menu.key('left', 0);
    menu.key('down', 0);
    assert.equal(menu.focus, 'c');
    assert.equal(menu.key('confirm', 0), 'c');
});

test('a disabled button takes neither the focus nor a press', () => {
    const menu = menuOf(box('a', 0, 0, { disabled: true }), box('b', 30, 0));
    assert.equal(menu.focus, 'b');
    assert.equal(menu.press({ x: 5, y: 5, mouse: false }, 0), null);
    assert.equal(menu.press({ x: 35, y: 5, mouse: false }, 0), 'b');
    assert.equal(menuOf().key('confirm', 0), null);
});

test('the focus shows for the mouse and the keys, not for a finger', () => {
    const menu = menuOf(box('a', 0, 0), box('b', 30, 0, { hover: false }));
    menu.hover({ x: 35, y: 5 });
    assert.equal(menu.focus, 'a');
    menu.hover({ x: 5, y: 5 });
    assert.ok(menu.showFocus);
    menu.press({ x: 5, y: 5, mouse: false }, 0);
    assert.ok(!menu.showFocus);
});
