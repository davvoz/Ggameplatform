import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BAR, arrange, chordNotes, noteNumber } from '../js/audio/arrange.js';
import { SONGS } from '../js/audio/songs.js';

const seconds = (song) => arrange(song).length * song.step;

test('note names become MIDI numbers', () => {
    assert.equal(noteNumber('a4'), 69);
    assert.equal(noteNumber('c5'), 72);
    assert.equal(noteNumber('f#5'), 78);
});

test('every bar is complete and starts on a note of its chord', () => {
    for (const { sections } of Object.values(SONGS)) {
        for (const { chords, lead } of sections) {
            assert.equal(chords.length, lead.length);
            lead.forEach((line, bar) => {
                const marks = line.split(' ');
                assert.equal(marks.length, BAR, line);
                if (marks[0] === '.') return;
                const tones = chordNotes(chords[bar]).map((note) => note % 12);
                assert.ok(tones.includes(noteNumber(marks[0]) % 12), `${chords[bar]}: ${line}`);
            });
        }
    }
});

test('the songs are long enough not to bore', () => {
    assert.ok(seconds(SONGS.battle) > 70, `battle ${seconds(SONGS.battle)}`);
    assert.ok(seconds(SONGS.title) > 30, `title ${seconds(SONGS.title)}`);
});

test('a held note lasts as long as it is written', () => {
    const [first, second] = arrange({ sections: [{ chords: ['Em'], lead: ['e5 - - . g5 . . . . . . . . . . .'], bass: 'long', drums: 'soft' }] });
    assert.deepEqual(first.lead, { note: 76, steps: 3 });
    assert.equal(second.lead, null);
});
