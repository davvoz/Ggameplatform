/**
 * Original tunes. A song is a list of sections; a section has one chord and one
 * line of melody for each bar of 16 steps: a note name starts a note, "-" holds
 * it, "." is silence. Bass, drums and second voice follow a pattern.
 *
 * @typedef {Object} Section
 * @property {string[]} chords
 * @property {string[]} lead
 * @property {'drive'|'bounce'|'long'} bass
 * @property {'beat'|'push'|'soft'|'build'} drums
 * @property {boolean} [arp] a second voice runs on the notes of the chord
 */

const THEME = {
    chords: ['Em', 'Em', 'C', 'D', 'Em', 'G', 'Am', 'B'],
    lead: [
        'e5 . . e5 . . g5 . b5 . . a5 . g5 . .',
        'e5 . . b4 . . d5 . e5 - - - . . . .',
        'g5 . . g5 . . a5 . g5 . . e5 . d5 . .',
        'f#5 . . d5 . . a4 . d5 . . e5 . f#5 . .',
        'e5 . . e5 . . g5 . b5 . . a5 . g5 . .',
        'd6 . . b5 . . g5 . b5 . . a5 . g5 . .',
        'a5 . . c6 . . a5 . e5 . . g5 . a5 . .',
        'b5 . . a5 . f#5 . . d#5 . f#5 . b5 - - .',
    ],
    bass: 'drive',
    drums: 'beat',
};

const FLIGHT = {
    chords: ['C', 'D', 'Em', 'Em', 'C', 'D', 'G', 'B'],
    lead: [
        'g5 - - - e5 - g5 - c6 - - - b5 - a5 -',
        'a5 - - - f#5 - a5 - d6 - - - c6 - a5 -',
        'b5 - - - - - g5 - e5 - - - - - . .',
        '. . e5 - g5 - b5 - e6 - d6 - b5 - g5 -',
        'c6 - - - g5 - c6 - e6 - - - d6 - c6 -',
        'd6 - - - a5 - d6 - f#6 - - - e6 - d6 -',
        'd6 - - - b5 - - - g5 - - - b5 - - -',
        'b5 - a5 - f#5 - d#5 - f#5 - a5 - b5 - d#6 -',
    ],
    bass: 'bounce',
    drums: 'push',
    arp: true,
};

const BREAK = {
    chords: ['Am', 'Em', 'C', 'B'],
    lead: [
        'a4 - - - c5 - - - e5 - - - - - . .',
        'g5 - - - e5 - - - b4 - - - - - . .',
        'c5 - - - e5 - - - g5 - - - - - . .',
        'f#5 - - - d#5 - - - b4 - d#5 - f#5 - b5 -',
    ],
    bass: 'long',
    drums: 'soft',
    arp: true,
};

const SOLO = {
    chords: ['Em', 'D', 'C', 'B', 'Em', 'D', 'C', 'B'],
    lead: [
        'e5 . g5 . b5 . g5 . e6 . b5 . g5 . b5 .',
        'd5 . f#5 . a5 . f#5 . d6 . a5 . f#5 . a5 .',
        'c5 . e5 . g5 . e5 . c6 . g5 . e5 . g5 .',
        'b4 . d#5 . f#5 . d#5 . b5 . f#5 . d#5 . f#5 .',
        'e6 - - e6 - - d6 - b5 - - d6 - b5 - .',
        'a5 - - a5 - - b5 - d6 - - b5 - a5 - .',
        'g5 - - g5 - - a5 - c6 - - a5 - g5 - .',
        'f#5 - b5 - d#6 - f#6 - b5 - d#6 - f#6 - . .',
    ],
    bass: 'drive',
    drums: 'push',
};

const ORBIT = {
    chords: ['Em', 'C', 'G', 'D', 'Em', 'C', 'Am', 'B'],
    lead: [
        'e5 . g5 . b5 . g5 . e5 - - - . . . .',
        'e5 . g5 . c6 . g5 . e5 - - - . . . .',
        'd5 . g5 . b5 . g5 . d5 - - - . . . .',
        'd5 . f#5 . a5 . f#5 . a5 - - - - - . .',
        'e5 . g5 . b5 . g5 . e6 - - . b5 - - .',
        'c6 - - . g5 - - . e5 . g5 . c6 - - .',
        'a5 - - - c6 - - - b5 - a5 - g5 - e5 -',
        'f#5 - - - d#5 - - - b4 - - - . . . .',
    ],
    bass: 'bounce',
    drums: 'soft',
};

const HORIZON = {
    chords: ['C', 'D', 'Em', 'G', 'Am', 'C', 'B', 'B'],
    lead: [
        'g5 - - - - - e5 - g5 - - - c6 - - -',
        'a5 - - - - - f#5 - a5 - - - d6 - - -',
        'b5 - - - - - g5 - e5 - - - - - . .',
        'b5 - a5 - g5 - - - d5 - - - g5 - - -',
        'a5 - - - - - c6 - e6 - - - c6 - - -',
        'g5 - - - - - c6 - e6 - - - g5 - - -',
        'f#5 - - - a5 - - - b5 - - - d#6 - - -',
        'b5 - - - - - - - . . . . . . . .',
    ],
    bass: 'long',
    drums: 'soft',
    arp: true,
};

/** The end of the game: bright, in G, made to dance. */
const TRIUMPH = {
    chords: ['G', 'D', 'Em', 'C', 'G', 'D', 'C', 'D'],
    lead: [
        'g5 . g5 . b5 - - . d6 - - . b5 . d6 .',
        'a5 . a5 . d6 - - . f#6 - - . e6 . d6 .',
        'e6 - - . d6 . b5 . g5 - - . b5 . d6 .',
        'c6 - - . e6 - - . g6 - - - - - . .',
        'g6 . f#6 . e6 . d6 . b5 - - . g5 . b5 .',
        'd6 - - . a5 . d6 . f#6 - - . a6 - - .',
        'g6 - - . e6 . c6 . e6 - - . g6 - - .',
        'f#6 - - . d6 . f#6 . a6 - - - - - . .',
    ],
    bass: 'bounce',
    drums: 'beat',
    arp: true,
};

const PARADE = {
    chords: ['C', 'D', 'G', 'Em', 'Am', 'D', 'G', 'G'],
    lead: [
        'e6 - - - g6 - e6 - c6 - - - e6 - - -',
        'd6 - - - f#6 - d6 - a5 - - - d6 - - -',
        'b5 - d6 - g6 - - - d6 - b5 - g5 - - -',
        'g5 - b5 - e6 - - - b5 - g5 - e5 - - -',
        'a5 . c6 . e6 . c6 . a5 . c6 . e6 - - .',
        'f#5 . a5 . d6 . a5 . f#6 . d6 . a5 - - .',
        'g6 - - . d6 . b5 . g5 . b5 . d6 . g6 .',
        'g6 - - - - - - - . . . . d6 . d6 .',
    ],
    bass: 'drive',
    drums: 'push',
    arp: true,
};

/** @type {Object<string, {step: number, sections: Section[]}>} step: seconds */
export const SONGS = {
    title: { step: 0.14, sections: [ORBIT, HORIZON] },
    finale: { step: 0.1125, sections: [TRIUMPH, PARADE, { ...TRIUMPH, drums: 'push' }, PARADE] },
    battle: {
        step: 0.112,
        sections: [
            THEME, { ...THEME, drums: 'push', arp: true }, FLIGHT,
            { ...BREAK, drums: 'build' }, SOLO, { ...FLIGHT, bass: 'drive' },
        ],
    },
};
