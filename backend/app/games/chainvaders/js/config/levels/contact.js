const [RED, BLUE, GREEN] = [0, 1, 2];

/**
 * World 1: learning. Three species, then four, and no special alien.
 * The numbers of `stars` come from `npm run levels`, which plays every level.
 * @type {import('../../sim/LevelRun.js').Level[]}
 */
export const CONTACT = [
    {
        goal: [{ kind: 'kills', count: 20 }],
        hint: ['PULL ONE, FIRE IT BACK'],
        rows: { every: 10, species: 3, start: 3 },
        stars: { seconds: [15, 30] },
        seed: 11,
    },
    {
        goal: [{ kind: 'kills', count: 20, species: BLUE }],
        hint: ['ONLY BLUES COUNT'],
        rows: { every: 9, species: 3, start: 3 },
        stars: { seconds: [28, 50] },
        seed: 12,
    },
    {
        goal: [{ kind: 'clear' }],
        hint: ['TAKE YOUR TIME'],
        board: [
            '.RRGBB.',
            '..GBGG.',
            '....BR.',
            '.....R.',
        ],
        shots: 7,
        stars: { shots: [3, 5] },
    },
    {
        goal: [{ kind: 'chains', count: 3 }],
        hint: ['SET OFF A 2ND BLAST'],
        rows: { every: 9, species: 3 },
        stars: { seconds: [30, 55] },
        seed: 14,
    },
    {
        goal: [{ kind: 'rows', count: 15 }],
        hint: ['KEEP THEM UP THERE'],
        rows: { every: 5, species: 4 },
        stars: { seconds: [45, 65] },
        seed: 15,
    },
    {
        goal: [{ kind: 'combo', count: 10 }],
        hint: ['BLAST, BLAST, BLAST!'],
        rows: { every: 7, species: 3 },
        stars: { seconds: [20, 40] },
        seed: 16,
    },
    {
        goal: [{ kind: 'clear' }],
        hint: ['LOOK FOR THE CHAIN'],
        board: [
            'RGBRRBB',
            'BGR.GGR',
            '.B..BRG',
            '....G..',
        ],
        shots: 9,
        stars: { shots: [5, 7] },
    },
    {
        goal: [{ kind: 'kills', count: 20, species: RED }, { kind: 'kills', count: 20, species: GREEN }],
        hint: ['REDS AND GREENS, BOTH'],
        rows: { every: 7, species: 4 },
        stars: { seconds: [40, 70] },
        seed: 18,
    },
    {
        goal: [{ kind: 'kills', count: 120 }],
        hint: ['THE BIG WAVE IS HERE'],
        rows: { every: 4.5, species: 4, start: 5 },
        stars: { seconds: [55, 80] },
        seed: 19,
    },
    {
        goal: [{ kind: 'boss' }],
        hint: ['OPEN A GAP BELOW IT,', 'FIRE ITS CORE COLOUR'],
        rows: { every: 9, species: 3, start: 3, rush: false },
        boss: { hp: 16, moveEvery: 420, angryPace: 1.35 },
        stars: { seconds: [65, 110] },
        seed: 20,
    },
];
