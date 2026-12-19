const [RED, GREEN] = [0, 2];

/** Armours in a row, each with its chance; some rows bring a bomb too. */
const armors = (...chances) => chances.map((chance) => ({ kind: 'armor', chance }));
const bomb = (chance) => ({ kind: 'bomb', chance });

/**
 * World 3: the armours. An armoured alien cannot be grabbed until something
 * goes off next to it; then it is like the others, and can go on with the
 * chain. See contact.js for how the stars are chosen.
 * @type {import('../../sim/LevelRun.js').Level[]}
 */
export const IRON = [
    {
        goal: [{ kind: 'cracks', count: 10 }],
        hint: ['NOBODY CAN PULL IRON:', 'BLAST NEXT TO IT'],
        rows: { every: 9, species: 4, start: 3, specials: armors(1) },
        stars: { seconds: [30, 55] },
        seed: 41,
    },
    {
        goal: [{ kind: 'kills', count: 30, species: GREEN }],
        hint: ['SOME GREENS', 'ARE LOCKED UP'],
        rows: { every: 8, species: 4, specials: armors(0.9, 0.5) },
        stars: { seconds: [65, 100] },
        seed: 83,
    },
    {
        goal: [{ kind: 'clear' }],
        hint: ['BREAK THEM', 'IN THE RIGHT ORDER'],
        board: [
            'BGgYYy.',
            'GR.rBR.',
            '.....B.',
        ],
        shots: 7,
        stars: { shots: [3, 5] },
    },
    {
        goal: [{ kind: 'smashes', count: 5, size: 2 }],
        hint: ['ONE BLAST,', 'TWO ARMOURS'],
        rows: { every: 8, species: 4, specials: armors(1, 0.8) },
        stars: { seconds: [32, 60] },
        seed: 81,
    },
    {
        goal: [{ kind: 'rows', count: 22 }],
        hint: ['IRON PILES UP:', 'KEEP BREAKING IT'],
        rows: { every: 4.6, species: 4, specials: [...armors(0.9, 0.4), bomb(0.3)] },
        stars: { seconds: [62, 80] },
        seed: 78,
    },
    {
        goal: [{ kind: 'combo', count: 12 }],
        hint: ['THE FREED ONES', 'KEEP IT GOING'],
        rows: { every: 6, species: 4, specials: armors(0.9, 0.5) },
        stars: { seconds: [28, 50] },
        seed: 79,
    },
    {
        goal: [{ kind: 'iron' }],
        hint: ['ONLY THE IRON COUNTS,', 'LEAVE THE REST'],
        board: [
            'GRGbYRb',
            'YGyYRrb',
            'B.YRG..',
            '..BG...',
        ],
        shots: 8,
        stars: { shots: [4, 6] },
    },
    {
        goal: [{ kind: 'cracks', count: 20 }, { kind: 'kills', count: 25, species: RED }],
        hint: ['FIVE COLOURS', 'AND A LOT OF IRON'],
        rows: { every: 7, species: 5, specials: [...armors(1, 0.6), bomb(0.4)] },
        stars: { seconds: [65, 100] },
        seed: 42,
    },
    {
        goal: [{ kind: 'kills', count: 160 }],
        hint: ['A WALL OF IRON', 'IS COMING DOWN'],
        rows: { every: 4.3, species: 4, specials: [...armors(1, 0.8, 0.5), bomb(0.6)] },
        stars: { seconds: [60, 85] },
        seed: 76,
    },
    {
        goal: [{ kind: 'boss' }],
        hint: ['BREAK ARMOURS', 'TO OPEN ITS CORE'],
        rows: { every: 11, species: 4, start: 3, rush: false, specials: armors(0.3) },
        boss: { hp: 15, moveEvery: 480, angryPace: 1.35, iron: { rivets: 3, blows: 5 } },
        stars: { seconds: [90, 150] },
        seed: 54,
    },
];
