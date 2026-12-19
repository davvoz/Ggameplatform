/** Turns the written songs into steps ready to be played. */

export const BAR = 16;

const SEMITONES = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const CHORDS = { Em: ['e', 3], Am: ['a', 3], C: ['c', 4], D: ['d', 4], G: ['g', 4], B: ['b', 4] };
const FIFTH = 7;
const OCTAVE = 12;
/** the lowest bass note: B1 */
const BASS_FLOOR = 35;

/** Bass lines: semitones over the root, null is silence. */
const BASSES = {
    drive: [0, 0, 12, 0, 0, 12, 0, 12],
    bounce: [0, null, 12, 0, null, 12, 7, 12],
    long: [0, null, null, null, null, null, 0, null],
};
/** Drums: k kick, s snare, h hat. The last bar of a section uses the second line. */
const DRUMS = {
    beat: ['k.h.s.hhk.k.s.h.', 'k.h.s.hhk.k.s.ss'],
    push: ['k.hhs.hhkhk.s.hh', 'k.hhs.hhk.ssssss'],
    soft: ['k...h...s...h...', 'k...h...s...h.h.'],
    build: ['k...h...k...h...', 's.s.s.s.ssssssss'],
};
const ARP_ORDER = [0, 1, 2, 3, 2, 1, 2, 3];

/** 'f#5' to its MIDI number. */
export function noteNumber(name) {
    const sharp = name[1] === '#' ? 1 : 0;
    return SEMITONES[name[0]] + sharp + OCTAVE * (Number(name.at(-1)) + 1);
}

/** The notes of a chord over its bass note. */
export function chordNotes(name) {
    const [root, third] = CHORDS[name];
    const low = BASS_FLOOR + ((SEMITONES[root] - BASS_FLOOR) % OCTAVE + OCTAVE) % OCTAVE;
    return [low, low + third, low + FIFTH, low + OCTAVE];
}

/**
 * @typedef {{lead: {note: number, steps: number} | null, bass: number | null, arp: number, second: boolean, drum: string}} Step
 * @param {{sections: import('./songs.js').Section[]}} song
 * @returns {Step[]}
 */
export function arrange(song) {
    return song.sections.flatMap((section) => section.lead.flatMap((_, bar) => arrangeBar(section, bar)));
}

function arrangeBar(section, bar) {
    const melody = section.lead[bar].split(' ');
    const chord = chordNotes(section.chords[bar]);
    const bass = BASSES[section.bass];
    const drums = DRUMS[section.drums][bar === section.lead.length - 1 ? 1 : 0];
    return melody.map((mark, i) => {
        const interval = bass[i % bass.length];
        return {
            lead: mark === '.' || mark === '-' ? null : { note: noteNumber(mark), steps: lengthAt(melody, i) },
            bass: interval === null ? null : chord[0] + interval,
            arp: chord[ARP_ORDER[i % ARP_ORDER.length]] + OCTAVE * 2,
            second: Boolean(section.arp),
            drum: drums[i],
        };
    });
}

/** How many steps a note lasts. */
function lengthAt(melody, start) {
    let end = start + 1;
    while (melody[end] === '-') end++;
    return end - start;
}
