import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Music } from '../js/audio/Music.js';
import { ECHO, STEPS_PER_BAR, compile, expand, noteMidi, parseBar, parseChord } from '../js/audio/Score.js';
import { VOICES } from '../js/audio/Instruments.js';
import { ARPS, BASS, BOSS_SONG, DRUMS, RIFFS, SONG, THRASH_BOSS_SONG, THRASH_SONG, TUNES } from '../js/config/Song.js';

const PARTS = { tunes: TUNES, bass: BASS, arps: ARPS, drums: DRUMS, riffs: RIFFS };
const score = compile(SONG, PARTS);
const boss = compile(BOSS_SONG, PARTS);
const thrash = compile(THRASH_SONG, PARTS);
const thrashBoss = compile(THRASH_BOSS_SONG, PARTS);
const TRACKS = { flight: score, boss, thrash, thrashBoss };
/** E Phrygian with the flat fifth: E F G A Bb B C D */
const E_THRASH = new Set([4, 5, 7, 9, 10, 11, 0, 2]);
/** B Phrygian: B C D E F# G A */
const B_PHRYGIAN = new Set([11, 0, 2, 4, 6, 7, 9]);
const DRUM_VOICES = new Set(['kick', 'snare', 'hat', 'open', 'crash']);
const GUITAR_VOICES = new Set(['guitar', 'mute']);
const sectionNamed = (name) => SONG.sections.findIndex((section) => section.name === name);
const sectionStart = (index) => SONG.sections.slice(0, index).reduce((sum, { bars }) => sum + bars, 0) * STEPS_PER_BAR;

test('notes and chords are read as written', () => {
    assert.equal(noteMidi('A4'), 69);
    assert.equal(noteMidi('C#5'), 73);
    assert.equal(noteMidi('Bb4'), 70);
    assert.deepEqual(parseChord('Am'), { root: 9, third: 3 });
    assert.deepEqual(parseChord('Bb'), { root: 10, third: 4 });
    assert.deepEqual(expand('drive*2 fill'), ['drive', 'drive', 'fill']);
    assert.throws(() => parseBar('A4:4 C5:4'), /lasts 8 steps/);
    assert.throws(() => noteMidi('H4'));
});

test('a riff strikes power chords the bass doubles, and chugs the last one muted on every step', () => {
    const riffs = { r: ['B2:3 x:2 D3:11'], bad: ['x:4 B2:12'] };
    const song = { bpm: 120, loop: 0, sections: [{ bars: 1, chords: 'Bm', drums: 'quiet', riff: 'r' }] };
    const { steps } = compile(song, { ...PARTS, riffs });
    const at = (step, voice) => steps[step].find((note) => note.voice === voice);
    assert.deepEqual(at(0, 'guitar'), { voice: 'guitar', midi: noteMidi('B2'), steps: 3, volume: 1 });
    assert.equal(at(0, 'bass').midi, noteMidi('B2'));
    for (const step of [3, 4]) assert.equal(at(step, 'mute').midi, noteMidi('B2'));
    assert.equal(at(5, 'guitar').midi, noteMidi('D3'));
    assert.throws(() => compile({ ...song, sections: [{ ...song.sections[0], riff: 'bad' }] }, { ...PARTS, riffs }), /chugs before/);
});

test('every bar of every tune and bass line fills its 16 steps', () => {
    for (const [name, tune] of Object.entries(TUNES)) {
        assert.ok(VOICES[tune.voice], `${name} plays on a known voice`);
        for (const bar of tune.bars) assert.doesNotThrow(() => parseBar(bar), `${name}: ${bar}`);
    }
    for (const line of Object.values(BASS)) assert.doesNotThrow(() => parseBar(line), line);
    for (const bar of Object.values(RIFFS).flat()) assert.doesNotThrow(() => parseBar(bar), bar);
});

test('the song is long, fast, and loops back past its intro', () => {
    const bars = SONG.sections.reduce((sum, section) => sum + section.bars, 0);
    assert.equal(score.steps.length, bars * STEPS_PER_BAR);
    assert.ok(SONG.bpm >= 150);
    assert.ok(score.steps.length * score.stepSeconds > 110, 'lasts close to two minutes');
    assert.equal(score.loopAt, sectionStart(SONG.loop));
    assert.ok(score.loopAt > 0);
});

test('the verse is quiet: four on the floor, backbeat snares, bass on B, the clean arpeggio and no guitar', () => {
    const start = sectionStart(1);
    const verse = score.steps.slice(start, sectionStart(2)).flat();
    const voicesAt = (step) => score.steps[start + step].map(({ voice }) => voice);
    for (const beat of [0, 4, 8, 12]) assert.ok(voicesAt(beat).includes('kick'), `kick on step ${beat}`);
    for (const beat of [4, 12]) assert.ok(voicesAt(beat).includes('snare'));
    assert.ok(voicesAt(0).includes('crash'));
    const bass = score.steps[start].find(({ voice }) => voice === 'bass');
    assert.equal(bass.midi % 12, 11, 'B, the root of Bm');
    assert.ok(verse.some(({ voice }) => voice === 'arp'));
    assert.ok(!verse.some(({ voice }) => GUITAR_VOICES.has(voice)));
    assert.equal(score.steps[start + 4].find(({ voice }) => voice === 'second').midi, noteMidi('B4'));
});

test('the chorus is loud: the fuzz guitar with its chugs, the shouted tune, and no arpeggio', () => {
    for (const name of ['chorus', 'chorus 2', 'chorus 3']) {
        const index = sectionNamed(name);
        const chorus = score.steps.slice(sectionStart(index), sectionStart(index + 1)).flat();
        assert.ok(chorus.some(({ voice }) => voice === 'guitar'), name);
        assert.ok(chorus.some(({ voice }) => voice === 'mute'), name);
        assert.ok(chorus.some(({ voice }) => voice === 'lead'), name);
        assert.ok(!chorus.some(({ voice }) => voice === 'arp'), name);
    }
});

test('every pitched note is in a playable range and every drum is a known one', () => {
    for (const step of [...score.steps, ...boss.steps, ...thrash.steps, ...thrashBoss.steps]) {
        for (const note of step) {
            if (DRUM_VOICES.has(note.voice)) continue;
            assert.ok(VOICES[note.voice] || GUITAR_VOICES.has(note.voice), note.voice);
            assert.ok(note.midi >= 40 && note.midi <= 96, `${note.voice} ${note.midi}`);
            assert.ok(note.steps >= 1);
        }
    }
});

test('an echoed tune sounds again quieter a few steps later', () => {
    const start = sectionStart(sectionNamed('chorus'));
    const echo = score.steps[start + ECHO.delay].find(({ voice }) => voice === 'echo');
    assert.equal(echo.midi, noteMidi('B5'));
    assert.equal(echo.volume, ECHO.volume);
});

test('the intro is the riff alone, no tune, the kick only in its fill', () => {
    const intro = score.steps.slice(0, sectionStart(1)).flat();
    assert.ok(intro.some(({ voice }) => voice === 'guitar'));
    assert.ok(!intro.some(({ voice }) => voice === 'lead' || voice === 'second'));
    const beforeFill = score.steps.slice(0, sectionStart(1) - STEPS_PER_BAR).flat();
    assert.ok(!beforeFill.some(({ voice }) => voice === 'kick'), 'the kick comes in with the fill');
});

/** An audio clock that moves only when told, and a mixer around it. */
function fakeMixer() {
    const levels = {};
    return {
        ctx: { currentTime: 0, state: 'running' },
        noise: null,
        levels,
        channel: () => ({}),
        level(name, value) {
            levels[name] = value;
        },
    };
}

/** Moves the fake audio clock on a frame at a time, as the game loop would. */
function advancer(mixer, music) {
    return (seconds) => {
        const end = mixer.ctx.currentTime + seconds;
        while (mixer.ctx.currentTime < end) {
            mixer.ctx.currentTime += 0.016;
            music.update();
        }
    };
}

function band() {
    const played = [];
    return { played, make: () => ({ play: (note, at) => played.push({ note, at }) }) };
}

test('music books notes only a little ahead, on the beat, and goes round to the loop', () => {
    const mixer = fakeMixer();
    const { played, make } = band();
    const music = new Music(mixer, TRACKS, make);
    music.update();
    const booked = new Set(played.map(({ at }) => at));
    assert.ok(booked.size >= 1 && booked.size <= 3, 'a fraction of a second');
    const times = [...booked].sort((a, b) => a - b);
    for (let i = 1; i < times.length; i++) {
        const steps = (times[i] - times[i - 1]) / score.stepSeconds;
        assert.ok(Math.abs(steps - Math.round(steps)) < 1e-9, 'on the steps');
    }
    for (let t = 0; t < score.steps.length * score.stepSeconds + 1; t += 0.05) {
        mixer.ctx.currentTime = t;
        music.update();
    }
    assert.ok(music.step >= score.loopAt && music.step < score.loopAt + 20, `went round, now at ${music.step}`);
});

test('music waits for the audio to start, stops at no volume, and catches up after a stall', () => {
    const mixer = fakeMixer();
    const { played, make } = band();
    const music = new Music(mixer, TRACKS, make);
    mixer.ctx.state = 'suspended';
    music.update();
    assert.equal(played.length, 0);
    mixer.ctx.state = 'running';
    music.volume = 0;
    music.update();
    assert.equal(played.length, 0);
    assert.equal(mixer.levels.music, 0);
    music.volume = 1;
    music.update();
    const step = music.step;
    mixer.ctx.currentTime = 30;
    music.update();
    assert.ok(music.step - step <= 3, 'it picks up where it was, not 30 seconds on');
    assert.ok(played.every(({ at }) => at < 0.5 || at >= 30), 'nothing booked in the past');
});

test('the pause menu lowers the music and resuming brings it back', () => {
    const mixer = fakeMixer();
    const music = new Music(mixer, TRACKS, band().make);
    const full = mixer.levels.music;
    music.duck(true);
    assert.ok(mixer.levels.music < full / 2);
    music.duck(false);
    assert.equal(mixer.levels.music, full);
});

test('the flight track keeps to B Phrygian, power chords included; the boss track adds its G sharp', () => {
    const pitched = (track) => track.steps.flat().filter(({ midi }) => midi !== undefined);
    for (const { voice, midi } of pitched(score)) {
        assert.ok(B_PHRYGIAN.has(midi % 12), `${voice} ${midi} is outside B Phrygian`);
        if (GUITAR_VOICES.has(voice)) assert.ok(B_PHRYGIAN.has((midi + 7) % 12), `the fifth of ${midi} is outside B Phrygian`);
    }
    assert.ok(pitched(boss).some(({ midi }) => midi % 12 === 8), 'G sharp');
    assert.ok(pitched(boss).some(({ voice, midi }) => voice === 'bass' && midi % 12 === 5), 'the bass leans on F, the half step');
    assert.ok(BOSS_SONG.bpm > SONG.bpm);
});

test('a boss track starts from its alarm on the next beat, and flight comes back past its intro', () => {
    const mixer = fakeMixer();
    const { played, make } = band();
    const music = new Music(mixer, TRACKS, make);
    const advance = advancer(mixer, music);
    advance(3);
    music.play('boss');
    const before = played.length;
    advance(0.5);
    assert.equal(music.track, 'boss');
    const first = played.slice(before).find(({ note }) => note.voice === 'lead');
    assert.equal(first.note.midi, noteMidi('E5'), 'the siren');
    music.play('flight');
    advance(0.5);
    assert.equal(music.track, 'flight');
    assert.ok(music.step >= score.loopAt && music.step < score.loopAt + 8, `back at the verse, step ${music.step}`);
    assert.throws(() => music.play('nope'));
});

test('the thrash tracks keep to E Phrygian with its flat fifth, chug the low E, and run faster than the flight track', () => {
    for (const track of [thrash, thrashBoss]) {
        const pitched = track.steps.flat().filter(({ midi }) => midi !== undefined);
        for (const { voice, midi } of pitched) {
            assert.ok(E_THRASH.has(midi % 12), `${voice} ${midi} is outside the scale`);
            if (GUITAR_VOICES.has(voice)) assert.ok(E_THRASH.has((midi + 7) % 12), `the fifth of ${midi}`);
        }
        const chugs = pitched.filter(({ voice }) => voice === 'mute');
        assert.ok(chugs.length > 100);
        assert.ok(chugs.filter(({ midi }) => midi === noteMidi('E2')).length > chugs.length / 2, 'mostly on the low E');
    }
    assert.ok(THRASH_SONG.bpm > SONG.bpm);
    assert.ok(THRASH_BOSS_SONG.bpm > THRASH_SONG.bpm);
    assert.ok(thrash.steps.length * thrash.stepSeconds > 80, 'long enough not to wear thin');
});

test('a track heard before comes back past its intro; a boss track starts from its alarm every time', () => {
    const mixer = fakeMixer();
    const { played, make } = band();
    const music = new Music(mixer, TRACKS, make);
    const advance = advancer(mixer, music);
    music.play('thrash');
    advance(0.5);
    assert.equal(music.track, 'thrash');
    assert.ok(music.step < thrash.loopAt, 'the first time, from its intro');
    for (let round = 0; round < 2; round++) {
        music.play('thrashBoss');
        const before = played.length;
        advance(0.5);
        const first = played.slice(before).find(({ note }) => note.voice === 'lead');
        assert.equal(first.note.midi, noteMidi('E6'), `the alarm, round ${round + 1}`);
        music.play('thrash');
        advance(0.5);
        assert.ok(music.step >= thrash.loopAt && music.step < thrash.loopAt + 12, `back past the intro, step ${music.step}`);
    }
});
