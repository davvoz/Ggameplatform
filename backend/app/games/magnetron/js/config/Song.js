/**
 * The music. The flight track is grunge in 8 bits, in B Phrygian (B C D E
 * F# G A, the half step C to B gives it its dark edge): quiet verses on the
 * bass and the clean arpeggio, then choruses where the fuzz guitar comes in
 * with power chords and palm-muted chugs; it runs about two minutes before
 * it loops back to its first verse. The boss track is in E Phrygian with
 * its G sharp (E Phrygian dominant), goes faster and hammers the bass.
 * The second mission flies to thrash metal: E Phrygian with the flat fifth
 * (E F G A Bb B C D), palm-muted riffs, gallops, double kicks, twin leads.
 *
 * Time runs in steps, sixteenth notes; a bar is 16 steps.
 * - Tunes, bass lines and riffs are bars of `token:steps`, which must add up
 *   to 16. A tune's token is a note (A4, C#5, Bb4) or `r` for a rest. A bass
 *   token is a degree of the bar's chord: R root, N the half step above the
 *   root, T third, F fifth, O root an octave up, or `r`. A riff's token is
 *   the root of a power chord (B2), which the bass doubles, `x` to chug the
 *   last one palm-muted once a step, or `r`.
 * - Drum bars are one character per step: kick and snare `x` hit, `,` ghost;
 *   hats `x` closed, `,` soft, `o` open.
 * - A section lists one chord per bar, a drum bar and a bass line for each
 *   bar, as `name*count`; lists shorter than the section start over. `tune`
 *   and `harmony` name melodies below, `riff` a guitar riff; `arp` runs the
 *   chord's notes every step; `crash` opens the section with a cymbal.
 * - A track starts at its first section and, at its end, goes back to its
 *   `loop` section, so an intro plays once.
 */

const VERSE = 'Bm Bm C C Bm Bm G Am';

export const SONG = {
    bpm: 156,
    loop: 1,
    sections: [
        { name: 'intro', bars: 4, chords: 'Bm', drums: 'hats*3 fill', riff: 'chorus' },
        { name: 'verse', bars: 8, chords: VERSE, drums: 'drive*7 fill', bass: 'walk', arp: 'broken', tune: 'verse', crash: true },
        { name: 'build', bars: 4, chords: 'Bm', drums: 'drive drive roll rush', riff: 'build' },
        { name: 'chorus', bars: 8, chords: 'Bm', drums: 'drive2*7 fill', riff: 'chorus', tune: 'chorus', crash: true },
        { name: 'verse 2', bars: 8, chords: VERSE, drums: 'drive2*7 fill', bass: 'gallop', arp: 'broken', tune: 'verseHigh', crash: true },
        { name: 'build 2', bars: 4, chords: 'Bm', drums: 'drive drive roll rush', riff: 'build' },
        { name: 'chorus 2', bars: 8, chords: 'Bm', drums: 'disco*7 fill', riff: 'chorus', tune: 'chorus', crash: true },
        { name: 'breakdown', bars: 8, chords: 'Em C Bm Bm Em C D D', drums: 'quiet*4 half*4', bass: 'hold', arp: 'updown', tune: 'bells', crash: true },
        { name: 'solo', bars: 8, chords: 'Bm', drums: 'rock*7 fill', riff: 'solo', tune: 'solo', crash: true },
        { name: 'chorus 3', bars: 8, chords: 'Bm', drums: 'disco*7 fill', riff: 'chorus', tune: 'chorus', harmony: 'chorusLow', crash: true },
        { name: 'turn', bars: 4, chords: 'Bm', drums: 'drive drive drive fill', riff: 'chorus', tune: 'turn' },
    ],
};

/** While a boss is alive. */
export const BOSS_SONG = {
    bpm: 168,
    loop: 1,
    fromStart: true,
    sections: [
        { name: 'alarm', bars: 2, chords: 'E F', drums: 'roll rush', bass: 'pump', tune: 'siren' },
        { name: 'menace', bars: 8, chords: 'E E E E F F E E', drums: 'blast*7 fill', bass: 'chug*4 octaves*2 chug*2', arp: 'up', tune: 'bossTheme', crash: true },
        { name: 'cadence', bars: 8, chords: 'Am G F E', drums: 'stomp*7 fill', bass: 'gallop', arp: 'updown', tune: 'bossCadence', crash: true },
        { name: 'menace 2', bars: 8, chords: 'E E E E F F E E', drums: 'blast*7 fill', bass: 'chug*4 octaves*2 chug*2', arp: 'broken', tune: 'bossTheme', harmony: 'bossLow', crash: true },
        { name: 'breath', bars: 4, chords: 'E F E F', drums: 'half*3 fill', bass: 'hold', arp: 'up', tune: 'bossBreath', crash: true },
        { name: 'cadence 2', bars: 8, chords: 'Am G F E', drums: 'blast*7 fill', bass: 'drive', arp: 'updown', tune: 'bossCadence', harmony: 'bossCadenceLow', crash: true },
    ],
};

/** The second mission, in flight: fast thrash on the low E. */
export const THRASH_SONG = {
    bpm: 184,
    loop: 1,
    sections: [
        { name: 'intro', bars: 4, chords: 'Em', drums: 'hats hats roll rush', riff: 'thrash' },
        { name: 'verse', bars: 8, chords: 'Em', drums: 'skank*7 fill', riff: 'thrash', tune: 'bark', crash: true },
        { name: 'gallop', bars: 8, chords: 'Em', drums: 'gallop*7 fill', riff: 'gallop', crash: true },
        { name: 'chorus', bars: 8, chords: 'Em', drums: 'blast*7 fill', riff: 'anthem', tune: 'twin', crash: true },
        { name: 'verse 2', bars: 8, chords: 'Em', drums: 'skank*7 fill', riff: 'thrash', tune: 'bark', crash: true },
        { name: 'chorus 2', bars: 8, chords: 'Em', drums: 'blast*7 fill', riff: 'anthem', tune: 'twin', harmony: 'twinLow', crash: true },
        { name: 'breakdown', bars: 8, chords: 'Em', drums: 'chug*7 fill', riff: 'breakdown', crash: true },
        { name: 'solo', bars: 8, chords: 'Em', drums: 'blast*7 fill', riff: 'gallop', tune: 'shred', crash: true },
        { name: 'chorus 3', bars: 8, chords: 'Em', drums: 'blast*7 fill', riff: 'anthem', tune: 'twin', harmony: 'twinLow', crash: true },
        { name: 'turn', bars: 4, chords: 'Em', drums: 'skank skank roll rush', riff: 'thrash' },
    ],
};

/** The second mission's bosses: faster still, a tritone siren, then no let-up. */
export const THRASH_BOSS_SONG = {
    bpm: 200,
    loop: 1,
    fromStart: true,
    sections: [
        { name: 'alarm', bars: 2, chords: 'Em', drums: 'rush rush', riff: 'alarm', tune: 'tritone' },
        { name: 'assault', bars: 8, chords: 'Em', drums: 'blast*7 fill', riff: 'gallop', tune: 'onslaught', crash: true },
        { name: 'grind', bars: 8, chords: 'Em', drums: 'skank*7 fill', riff: 'thrash', tune: 'bark', crash: true },
        { name: 'assault 2', bars: 8, chords: 'Em', drums: 'blast*7 fill', riff: 'anthem', tune: 'twin', harmony: 'twinLow', crash: true },
        { name: 'breakdown', bars: 4, chords: 'Em', drums: 'chug*3 fill', riff: 'breakdown', crash: true },
    ],
};

/**
 * The melodies. `voice` is the instrument (see Instruments.VOICES); `echo`
 * repeats every note quieter a few steps later, the old trick for a wide
 * lead; `shift` plays the tune that many half steps higher.
 */
const VERSE_BARS = [
    'r:4 B4:2 D5:2 B4:4 A4:2 B4:2',
    'D5:6 C5:2 B4:8',
    'r:4 C5:2 E5:2 C5:4 B4:2 C5:2',
    'E5:6 D5:2 C5:8',
    'r:4 B4:2 D5:2 F#5:4 E5:2 D5:2',
    'E5:4 D5:4 B4:8',
    'r:2 G4:2 B4:2 D5:2 G5:4 F#5:2 E5:2',
    'E5:4 C5:4 A4:8',
];

export const TUNES = {
    /** low and lazy over the clean arpeggio */
    verse: { voice: 'second', bars: VERSE_BARS },
    /** the same an octave up, louder, with its echo */
    verseHigh: { voice: 'lead', echo: true, shift: 12, bars: VERSE_BARS },
    /** a few notes, shouted over the fuzz */
    chorus: {
        voice: 'lead',
        echo: true,
        bars: [
            'B5:2 B5:2 r:1 B5:1 A5:2 B5:2 C6:4 B5:2',
            'G5:3 A5:3 B5:2 B5:8',
            'B5:2 B5:2 r:1 B5:1 D6:2 C6:2 B5:4 A5:2',
            'G5:3 F#5:3 E5:2 F#5:8',
            'D6:4 D6:2 C6:2 B5:4 C6:2 D6:2',
            'E6:6 D6:2 C6:4 B5:4',
            'B5:2 B5:2 r:1 B5:1 A5:2 B5:2 C6:4 D6:2',
            'B5:12 r:4',
        ],
    },
    chorusLow: {
        voice: 'second',
        bars: [
            'G5:2 G5:2 r:1 G5:1 F#5:2 G5:2 A5:4 G5:2',
            'E5:3 F#5:3 G5:2 G5:8',
            'G5:2 G5:2 r:1 G5:1 B5:2 A5:2 G5:4 F#5:2',
            'E5:3 D5:3 C5:2 D5:8',
            'B5:4 B5:2 A5:2 G5:4 A5:2 B5:2',
            'C6:6 B5:2 A5:4 G5:4',
            'G5:2 G5:2 r:1 G5:1 F#5:2 G5:2 A5:4 B5:2',
            'F#5:12 r:4',
        ],
    },
    bells: {
        voice: 'bell',
        bars: [
            'G6:6 F#6:2 E6:8',
            'E6:6 D6:2 C6:8',
            'D6:6 C6:2 B5:8',
            'F#6:8 D6:8',
            'G6:6 A6:2 B6:8',
            'C7:6 B6:2 G6:8',
            'A6:4 F#6:4 D6:4 A5:4',
            'C6:4 B5:4 A5:8',
        ],
    },
    /** dirty: fast repeated notes and runs over the riff */
    solo: {
        voice: 'lead',
        bars: [
            'B5:1 B5:1 D6:1 B5:1 E6:2 D6:1 B5:1 C6:2 B5:1 A5:1 G5:2 A5:2',
            'B5:1 B5:1 D6:1 B5:1 F#6:4 E6:1 D6:1 C6:2 B5:2 A5:2',
            'F#6:1 E6:1 D6:1 E6:1 F#6:1 E6:1 D6:1 B5:1 C6:2 D6:2 E6:4',
            'G6:2 F#6:2 E6:2 D6:2 C6:4 B5:4',
            'B6:4 A6:1 G6:1 F#6:1 E6:1 F#6:4 D6:2 B5:2',
            'C6:1 D6:1 E6:1 F#6:1 G6:1 A6:1 B6:2 A6:2 G6:2 F#6:4',
            'B5:1 D6:1 B5:1 D6:1 B5:1 D6:1 B5:1 D6:1 E6:2 D6:2 C6:2 A5:2',
            'B5:8 r:4 F#5:2 A5:2',
        ],
    },
    turn: {
        voice: 'lead',
        echo: true,
        bars: [
            'B5:4 A5:4 G5:4 F#5:4',
            'E5:4 F#5:4 G5:4 A5:4',
            'B5:4 C6:4 D6:4 E6:4',
            'F#6:8 r:8',
        ],
    },
    /** short barked stabs between the riffs, like a shout */
    bark: {
        voice: 'lead',
        bars: [
            'r:8 E5:1 r:1 E5:1 r:1 F5:2 E5:2',
            'r:8 G5:1 r:1 G5:1 r:1 A5:2 G5:2',
            'r:8 E5:1 r:1 E5:1 r:1 F5:2 E5:2',
            'C6:2 Bb5:2 A5:2 G5:2 F5:4 E5:4',
        ],
    },
    /** the twin lead of the choruses, and its harmony a third under */
    twin: {
        voice: 'lead',
        echo: true,
        bars: [
            'E5:2 G5:2 B5:4 A5:2 G5:2 F5:4',
            'E5:2 F5:2 G5:2 A5:2 B5:8',
            'E5:2 G5:2 B5:4 C6:2 B5:2 A5:4',
            'Bb5:6 A5:2 F5:4 E5:4',
        ],
    },
    twinLow: {
        voice: 'second',
        bars: [
            'C5:2 E5:2 G5:4 F5:2 E5:2 D5:4',
            'C5:2 D5:2 E5:2 F5:2 G5:8',
            'C5:2 E5:2 G5:4 A5:2 G5:2 F5:4',
            'G5:6 F5:2 D5:4 C5:4',
        ],
    },
    /** the solo: runs up and down, trills on the flat fifth */
    shred: {
        voice: 'lead',
        bars: [
            'E6:1 B5:1 G5:1 E5:1 F5:1 G5:1 B5:1 E6:1 F6:1 E6:1 B5:1 G5:1 E6:2 F6:2',
            'G6:1 F6:1 E6:1 D6:1 C6:1 B5:1 A5:1 G5:1 F5:2 A5:2 C6:2 E6:2',
            'Bb5:1 A5:1 Bb5:1 A5:1 Bb5:1 A5:1 G5:1 F5:1 E5:4 r:2 B5:2',
            'C6:2 D6:2 E6:4 F6:2 E6:2 C6:4',
            'E6:1 F6:1 E6:1 D6:1 E6:1 F6:1 E6:1 D6:1 C6:2 B5:2 A5:2 G5:2',
            'F5:1 A5:1 C6:1 F6:1 E6:1 C6:1 A5:1 F5:1 G5:1 Bb5:1 D6:1 G6:1 F6:2 D6:2',
            'E6:2 B5:2 E6:2 G6:2 F6:4 E6:4',
            'E6:8 Bb5:4 E5:4',
        ],
    },
    /** the second mission's alarm: the flat fifth, up and down */
    tritone: {
        voice: 'lead',
        bars: ['E6:2 Bb5:2 E6:2 Bb5:2 E6:2 Bb5:2 E6:2 Bb5:2'],
    },
    onslaught: {
        voice: 'lead',
        echo: true,
        bars: [
            'E5:1 F5:1 E5:1 F5:1 E5:2 Bb5:2 A5:1 Bb5:1 A5:1 G5:1 F5:2 E5:2',
            'E5:1 F5:1 G5:1 A5:1 Bb5:4 A5:2 G5:2 F5:4',
            'B5:1 C6:1 B5:1 C6:1 B5:2 F6:2 E6:1 F6:1 E6:1 D6:1 C6:2 B5:2',
            'Bb5:4 A5:4 G5:4 F5:4',
        ],
    },
    siren: {
        voice: 'lead',
        bars: [
            'E5:4 F5:4 E5:4 F5:4',
            'G#5:4 A5:4 G#5:2 F5:2 E5:4',
        ],
    },
    bossTheme: {
        voice: 'lead',
        echo: true,
        bars: [
            'E5:2 F5:2 G#5:2 A5:2 B5:4 A5:2 G#5:2',
            'F5:4 E5:2 F5:2 G#5:4 E5:4',
            'E5:2 F5:2 G#5:2 B5:2 C6:4 B5:2 G#5:2',
            'A5:4 G#5:4 F5:4 E5:4',
            'F5:2 A5:2 C6:2 F6:2 E6:4 C6:2 A5:2',
            'D6:4 C6:4 A5:4 G#5:4',
            'B5:2 C6:2 B5:2 G#5:2 E6:4 F6:4',
            'E6:12 r:4',
        ],
    },
    bossLow: {
        voice: 'second',
        bars: [
            'B4:4 B4:4 E5:4 F5:4',
            'C5:4 B4:4 C5:4 B4:4',
            'B4:4 E5:4 G#5:4 E5:4',
            'F5:4 E5:4 C5:4 B4:4',
            'C5:4 F5:4 A5:4 F5:4',
            'A5:4 F5:4 C5:4 B4:4',
            'G#5:4 E5:4 B5:4 C6:4',
            'B5:12 r:4',
        ],
    },
    bossCadence: {
        voice: 'lead',
        echo: true,
        bars: [
            'A5:3 C6:3 E6:2 D6:3 C6:3 B5:2',
            'B5:3 D6:3 G6:2 F6:3 D6:3 B5:2',
            'A5:3 C6:3 F6:2 E6:3 C6:3 A5:2',
            'G#5:4 B5:4 E6:4 F6:2 E6:2',
            'E6:2 F6:2 E6:2 C6:2 A5:2 C6:2 E6:2 A6:2',
            'G6:2 F6:2 D6:2 B5:2 G5:2 B5:2 D6:2 G6:2',
            'F6:2 E6:2 C6:2 A5:2 F5:2 A5:2 C6:2 F6:2',
            'E6:2 F6:2 G#6:2 F6:2 E6:8',
        ],
    },
    bossCadenceLow: {
        voice: 'second',
        bars: [
            'E5:6 E5:6 G5:4',
            'D5:6 D5:6 F5:4',
            'C5:6 C5:6 A5:4',
            'B4:8 G#5:8',
        ],
    },
    bossBreath: {
        voice: 'bell',
        bars: [
            'B5:6 C6:2 B5:8',
            'C6:6 D6:2 C6:8',
            'G#5:6 A5:2 B5:8',
            'C6:4 B5:4 A5:4 G#5:4',
        ],
    },
};

/** Bass lines, one bar each, played on the bar's chord. */
export const BASS = {
    octaves: 'R:2 O:2 R:2 O:2 R:2 O:2 R:2 O:2',
    gallop: 'R:1 R:1 O:2 R:1 R:1 O:2 R:1 R:1 O:2 F:2 O:2',
    drive: 'R:2 R:2 R:2 R:1 O:1 R:2 R:2 F:2 O:2',
    walk: 'R:4 F:4 O:4 F:2 T:2',
    hold: 'R:12 F:2 O:2',
    pump: 'R:1 R:1 R:1 R:1 R:1 R:1 R:1 R:1 O:1 O:1 O:1 O:1 F:1 F:1 F:1 F:1',
    /** palm-muted sixteenths with the Phrygian half step: only on the home chord */
    chug: 'R:1 R:1 N:1 R:1 R:1 R:1 N:1 R:1 R:1 R:1 F:1 R:1 O:1 R:1 N:1 R:1',
};

/** Which of the chord's notes (R, T, F, O as above) the arpeggio plays, one a step. */
export const ARPS = {
    up: 'RTFO',
    updown: 'RTFOFT',
    broken: 'RFTOFR',
};

export const DRUMS = {
    hats: { kick: '................', snare: '................', hat: 'x.,.x.,.x.,.x.,.' },
    drive: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x,x,x,x,x,x,x,o,' },
    drive2: { kick: 'x...x...x.x.x...', snare: '....x.......x..,', hat: 'x,x,x,x,x,x,x,o,' },
    disco: { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'x.o.x.o.x.o.x.o.' },
    rock: { kick: 'x.....x.x.x.....', snare: '....x..,....x...', hat: 'x,x,x,x,x,x,x,x,' },
    fill: { kick: 'x...x...x.......', snare: '....x.....x.xxxx', hat: 'x,x,x,x,x,......' },
    quiet: { kick: '................', snare: '........x.......', hat: 'x...x...x...x...' },
    half: { kick: 'x.........x.....', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.' },
    roll: { kick: 'x...x...x...x...', snare: 'x...x...x...x...', hat: '................' },
    rush: { kick: 'x.x.x.x.x.x.x.x.', snare: 'xxxxxxxxxxxxxxxx', hat: '................' },
    /** double kick under the boss */
    blast: { kick: 'x.x.x.x.x.x.x.x.', snare: '....x.......x...', hat: 'x,x,x,x,x,x,x,x,' },
    stomp: { kick: 'x.xx..x.x.xx..x.', snare: '....x.......x...', hat: 'x.o.x.o.x.o.x.o.' },
    /** thrash: snare on every off-beat eighth */
    skank: { kick: 'x...x...x...x...', snare: '..x...x...x...x.', hat: 'x.x.x.x.x.x.x.x.' },
    /** the double kick galloping under the riff */
    gallop: { kick: 'x.xxx.xxx.xxx.xx', snare: '....x.......x...', hat: 'x.o.x.o.x.o.x.o.' },
    /** half time for the breakdown */
    chug: { kick: 'x..x..x...x..x..', snare: '........x.......', hat: 'o...x...o...x...' },
};

/** Guitar riffs, a bar each, played in turn through the section. */
export const RIFFS = {
    chorus: [
        'B2:3 x:1 B2:2 D3:2 x:1 D3:1 C3:4 x:2',
        'G2:3 x:1 G2:2 A2:2 x:1 A2:1 B2:4 x:2',
    ],
    /** the second mission's main riff: chugs on the low E, the half step and the flat fifth */
    thrash: [
        'E2:1 x:3 E2:1 x:1 F2:1 x:1 E2:1 x:3 G2:1 x:1 Bb2:2',
        'E2:1 x:3 E2:1 x:1 F2:1 x:1 E2:1 x:3 A2:2 G2:2',
        'E2:1 x:3 E2:1 x:1 F2:1 x:1 E2:1 x:3 G2:1 x:1 Bb2:2',
        'C3:2 x:1 C3:1 Bb2:2 x:1 Bb2:1 A2:2 x:1 A2:1 F2:4',
    ],
    /** eighth and two sixteenths, over and over */
    gallop: [
        'E2:2 x:2 E2:2 x:2 F2:2 x:2 E2:2 x:2',
        'G2:2 x:2 G2:2 x:2 F2:2 x:2 E2:4',
    ],
    /** open chords for the choruses */
    anthem: [
        'E2:4 G2:4 A2:4 Bb2:4',
        'A2:4 G2:4 F2:6 x:2',
        'E2:4 G2:4 A2:4 C3:4',
        'Bb2:6 A2:2 F2:4 E2:4',
    ],
    /** half time, heavy */
    breakdown: [
        'E2:2 x:4 E2:2 x:2 F2:3 x:3',
        'E2:2 x:4 E2:2 x:2 Bb2:4 x:2',
    ],
    alarm: ['E2:1 x:1 E2:1 x:1 F2:1 x:1 F2:1 x:1 E2:1 x:1 E2:1 x:1 Bb2:2 x:2'],
    /** chugging up to the chorus */
    build: [
        'B2:1 x:3 B2:1 x:3 C3:1 x:3 C3:1 x:1 C3:2',
        'D3:1 x:3 D3:1 x:3 E3:2 E3:2 G2:2 A2:2',
    ],
    solo: [
        'B2:2 x:1 B2:1 x:1 B2:1 C3:2 B2:2 x:1 B2:1 A2:2 G2:2',
        'B2:2 x:1 B2:1 x:1 B2:1 D3:2 C3:4 x:2 A2:2',
    ],
};
