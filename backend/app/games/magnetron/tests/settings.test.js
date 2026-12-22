import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Settings } from '../js/app/Settings.js';
import { OPTIONS } from '../js/config/Options.js';

/** A storage in memory, like the page's. */
class Shelf {
    items = new Map();

    getItem(key) {
        return this.items.get(key) ?? null;
    }

    setItem(key, value) {
        this.items.set(key, String(value));
    }
}

test('a new player gets the starting choice of every option', () => {
    const settings = new Settings(new Shelf());
    for (const { id, start, values } of OPTIONS) assert.equal(settings.value(id), values[start]);
    assert.equal(settings.name('sound'), 'MID');
});

test('choices go round both ways and are kept for the next visit', () => {
    const shelf = new Shelf();
    const settings = new Settings(shelf);
    settings.step('shake');
    assert.equal(settings.value('shake'), false);
    settings.step('shake');
    assert.equal(settings.value('shake'), true);
    settings.step('sound', -1);
    settings.step('touch', 1);
    const again = new Settings(shelf);
    assert.equal(again.name('sound'), 'LOW');
    assert.equal(again.name('touch'), 'FAST');
});

test('a watcher hears of the options at once and of every change', () => {
    const settings = new Settings(new Shelf());
    const heard = [];
    settings.watch((each) => heard.push(each.value('sound')));
    for (const index of [0, 99]) settings.set('sound', index);
    assert.deepEqual(heard, [0.7, 0, 1]);
});

test('nonsense or a broken storage leaves the starting choices, and nothing breaks', () => {
    const shelf = new Shelf();
    shelf.setItem('magnetron.settings.v1', '{"sound": 7, "shake": "yes", "flashes": 0}');
    const settings = new Settings(shelf);
    assert.equal(settings.name('sound'), 'MID');
    assert.equal(settings.value('shake'), true);
    assert.equal(settings.name('flashes'), 'OFF');
    shelf.setItem('magnetron.settings.v1', 'not json');
    assert.equal(new Settings(shelf).name('flashes'), 'FULL');
    const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('full'); } };
    const unkept = new Settings(broken);
    unkept.step('sound');
    assert.equal(unkept.name('sound'), 'HIGH');
    assert.equal(new Settings(null).name('touch'), 'NORMAL');
});
