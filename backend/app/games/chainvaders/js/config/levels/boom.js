const [BLUE, PURPLE] = [1, 4];

/** A row with a bomb, always; a second one now and then. */
const bombs = (...chances) => chances.map((chance) => ({ kind: 'bomb', chance }));

/**
 * World 2: the bombs. A bomb burns the square around it wherever it lands, and
 * sets off the ones it reaches. See contact.js for how the stars are chosen.
 * @type {import('../../sim/LevelRun.js').Level[]}
 */
export const BOOM = [
    {
        goal: [{ kind: 'bombs', count: 10 }],
        hint: ['FIRE A BOMB ANYWHERE:', 'IT BURNS ALL AROUND'],
        rows: { every: 9, species: 4, start: 3, specials: bombs(1) },
        stars: { seconds: [25, 45] },
        seed: 21,
    },
    {
        goal: [{ kind: 'groups', count: 6, size: 6 }],
        hint: ['BOMBS HIT HARDER', 'IN THE MIDDLE'],
        rows: { every: 8, species: 4, specials: bombs(0.8) },
        stars: { seconds: [30, 60] },
        seed: 22,
    },
    {
        goal: [{ kind: 'clear' }],
        hint: ['ONLY TWO YELLOWS:', 'THEY NEED A BOMB'],
        board: [
            'B.GRRG*',
            'Y.BG.B*',
            '..Y...R',
        ],
        shots: 7,
        stars: { shots: [3, 5] },
    },
    {
        goal: [{ kind: 'booms', count: 5, size: 2 }],
        hint: ['A BOMB SETS OFF', 'THE ONES IT REACHES'],
        rows: { every: 8, species: 4, specials: bombs(0.8, 0.35) },
        stars: { seconds: [30, 55] },
        seed: 24,
    },
    {
        goal: [{ kind: 'rows', count: 22 }],
        hint: ['KEEP A BOMB', 'FOR THE WORST MOMENT'],
        rows: { every: 4.3, species: 4, specials: bombs(0.5) },
        stars: { seconds: [65, 85] },
        seed: 25,
    },
    {
        goal: [{ kind: 'chains', count: 1, size: 3 }],
        hint: ['ONE BLAST, THEN A 2ND,', 'THEN A 3RD'],
        rows: { every: 8, species: 3, specials: bombs(0.5) },
        stars: { seconds: [35, 75] },
        seed: 29,
    },
    {
        goal: [{ kind: 'clear' }],
        hint: ['TWO BOMBS,', 'NONE TO WASTE'],
        board: [
            'BGG.R*.',
            '.YY.BY.',
            '.BB.GR.',
            '.RR.*..',
        ],
        shots: 9,
        stars: { shots: [5, 7] },
    },
    {
        goal: [{ kind: 'kills', count: 25, species: BLUE }, { kind: 'kills', count: 25, species: PURPLE }],
        hint: ['THE PURPLES ARE HERE!'],
        rows: { every: 7, species: 5, specials: bombs(0.6) },
        stars: { seconds: [70, 110] },
        seed: 28,
    },
    {
        goal: [{ kind: 'kills', count: 180 }],
        hint: ['BURN THE WHOLE BELT'],
        rows: { every: 3.8, species: 4, start: 5, specials: bombs(0.8) },
        stars: { seconds: [60, 85] },
        seed: 31,
    },
    {
        goal: [{ kind: 'boss' }],
        hint: ['THROW ITS BOMBS BACK:', 'IT FEARS ANY COLOUR'],
        rows: { every: 9, species: 4, start: 3, rush: false },
        boss: { hp: 20, moveEvery: 420, angryPace: 1.35, bombs: { dropEvery: 480, dizzy: 300 } },
        stars: { seconds: [70, 120] },
        seed: 30,
    },
];
