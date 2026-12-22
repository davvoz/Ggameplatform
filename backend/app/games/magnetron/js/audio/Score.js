/**
 * Turns a song written as in config/Song.js into what to play on each step.
 * Pure: no audio here, so the whole song can be checked by tests.
 */

export const STEPS_PER_BAR = 16;
/** how many steps after its note an echo sounds, and how loud */
export const ECHO = { delay: 3, volume: 0.35 };

const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHARPS = { '#': 1, b: -1, '': 0 };
/** a palm-muted chug sounds quieter than a struck chord, and its bass shorter */
const MUTE = { volume: 0.8 };
/** the lowest note of the bass's root and the arpeggio's root */
const BASS_FLOOR = 40;
const ARP_FLOOR = 62;

/**
 * @typedef {{voice: string, midi?: number, steps: number, volume: number}} Note
 * @typedef {{stepSeconds: number, steps: Note[][], loopAt: number, fromStart: boolean}} Score
 */

function pitchClass(letter, sign) {
    if (!(letter in LETTERS) || !(sign in SHARPS)) throw new Error(`no such note ${letter}${sign}`);
    return (LETTERS[letter] + SHARPS[sign] + 12) % 12;
}

/** 'A4' is 69, as in MIDI. */
export function noteMidi(name) {
    const match = /^([A-G])([#b]?)(-?\d)$/.exec(name);
    if (!match) throw new Error(`no such note ${name}`);
    return 12 * (Number(match[3]) + 1) + LETTERS[match[1]] + SHARPS[match[2]];
}

/** 'Am' is {root: 9, third: 3}; a plain letter is a major chord. */
export function parseChord(name) {
    const match = /^([A-G])([#b]?)(m?)$/.exec(name);
    if (!match) throw new Error(`no such chord ${name}`);
    return { root: pitchClass(match[1], match[2]), third: match[3] ? 3 : 4 };
}

/** The notes of a chord a degree stands for, above `floor`. */
function degree(chord, token, floor) {
    const root = floor + ((chord.root - floor) % 12 + 12) % 12;
    const offsets = { R: 0, N: 1, T: chord.third, F: 7, O: 12 };
    if (!(token in offsets)) throw new Error(`no such degree ${token}`);
    return root + offsets[token];
}

/**
 * A bar of `token:steps` as its notes, each with its start; rests give none.
 * @returns {{token: string, at: number, steps: number}[]}
 */
export function parseBar(bar) {
    const notes = [];
    let at = 0;
    for (const word of bar.trim().split(/\s+/)) {
        const [token, length] = word.split(':');
        const steps = Number(length);
        if (!Number.isInteger(steps) || steps <= 0) throw new Error(`bad length in ${word}`);
        if (token !== 'r') notes.push({ token, at, steps });
        at += steps;
    }
    if (at !== STEPS_PER_BAR) throw new Error(`bar "${bar}" lasts ${at} steps`);
    return notes;
}

/** 'drive*3 fill' is ['drive', 'drive', 'drive', 'fill']. */
export function expand(list) {
    return list.trim().split(/\s+/).flatMap((word) => {
        const [name, count = '1'] = word.split('*');
        return Array.from({ length: Number(count) }, () => name);
    });
}

const HITS = {
    kick: { x: ['kick', 1], ',': ['kick', 0.5] },
    snare: { x: ['snare', 1], ',': ['snare', 0.35] },
    hat: { x: ['hat', 1], ',': ['hat', 0.5], o: ['open', 1] },
};

/** Collects the notes of a song, step by step. */
class Sheet {
    /** @type {Note[][]} */
    steps;

    constructor(length) {
        this.steps = Array.from({ length }, () => []);
    }

    add(step, note) {
        if (step < this.steps.length) this.steps[step].push(note);
    }

    drums(start, pattern) {
        for (const [part, hits] of Object.entries(HITS)) {
            const line = pattern[part];
            if (line.length !== STEPS_PER_BAR) throw new Error(`drum bar "${line}" is not ${STEPS_PER_BAR} steps`);
            [...line].forEach((mark, step) => {
                const hit = hits[mark];
                if (hit) this.add(start + step, { voice: hit[0], steps: 1, volume: hit[1] });
            });
        }
    }

    bass(start, line, chord) {
        for (const { token, at, steps } of parseBar(line)) {
            this.add(start + at, { voice: 'bass', midi: degree(chord, token, BASS_FLOOR), steps, volume: 1 });
        }
    }

    arp(start, order, chord) {
        for (let step = 0; step < STEPS_PER_BAR; step++) {
            const midi = degree(chord, order[step % order.length], ARP_FLOOR);
            this.add(start + step, { voice: 'arp', midi, steps: 1, volume: 1 });
        }
    }

    /**
     * A bar of guitar riff: each note is the root of a power chord, doubled
     * by the bass; `x` chugs the last root palm-muted for its steps.
     */
    riff(start, bar) {
        let root = null;
        for (const { token, at, steps } of parseBar(bar)) {
            if (token !== 'x') root = noteMidi(token);
            else if (root === null) throw new Error(`riff bar "${bar}" chugs before any chord`);
            for (let step = 0; step < (token === 'x' ? steps : 1); step++) this.#strike(start + at + step, token === 'x', root, token === 'x' ? 1 : steps);
        }
    }

    #strike(step, muted, midi, steps) {
        const volume = muted ? MUTE.volume : 1;
        this.add(step, { voice: muted ? 'mute' : 'guitar', midi, steps, volume });
        this.add(step, { voice: 'bass', midi, steps, volume });
    }

    tune(start, tune, bar) {
        for (const { token, at, steps } of parseBar(bar)) {
            const midi = noteMidi(token) + (tune.shift ?? 0);
            this.add(start + at, { voice: tune.voice, midi, steps, volume: 1 });
            if (tune.echo) this.add(start + at + ECHO.delay, { voice: 'echo', midi, steps, volume: ECHO.volume });
        }
    }
}

function lookUp(table, name, what) {
    const found = table[name];
    if (!found) throw new Error(`no ${what} named ${name}`);
    return found;
}

function writeBar(sheet, parts, section, bar, start) {
    const { tunes, bass, arps, drums, riffs = {} } = parts;
    const pick = (list) => list[bar % list.length];
    const chord = parseChord(pick(expand(section.chords)));
    sheet.drums(start, lookUp(drums, pick(expand(section.drums)), 'drum bar'));
    if (bar === 0 && section.crash) sheet.add(start, { voice: 'crash', steps: 1, volume: 1 });
    if (section.bass) sheet.bass(start, lookUp(bass, pick(expand(section.bass)), 'bass line'), chord);
    if (section.riff) {
        const riff = lookUp(riffs, section.riff, 'riff');
        sheet.riff(start, riff[bar % riff.length]);
    }
    if (section.arp) sheet.arp(start, lookUp(arps, section.arp, 'arpeggio'), chord);
    for (const name of [section.tune, section.harmony].filter(Boolean)) {
        const tune = lookUp(tunes, name, 'tune');
        sheet.tune(start, tune, tune.bars[bar % tune.bars.length]);
    }
}

/**
 * @param {{bpm: number, loop: number, fromStart?: boolean, sections: Object[]}} song
 * @param {{tunes: Object, bass: Object, arps: Object, drums: Object, riffs?: Object}} parts
 * @returns {Score}
 */
export function compile(song, parts) {
    const bars = song.sections.reduce((sum, section) => sum + section.bars, 0);
    const sheet = new Sheet(bars * STEPS_PER_BAR);
    let loopAt = 0;
    let start = 0;
    song.sections.forEach((section, index) => {
        if (index === song.loop) loopAt = start;
        for (let bar = 0; bar < section.bars; bar++) {
            writeBar(sheet, parts, section, bar, start);
            start += STEPS_PER_BAR;
        }
    });
    return { stepSeconds: 60 / song.bpm / 4, steps: sheet.steps, loopAt, fromStart: Boolean(song.fromStart) };
}
