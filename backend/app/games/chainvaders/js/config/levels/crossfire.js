const BLUE = 1;

/** Rockets in a row, each with its chance; the aliens of the other worlds come with them. */
const rockets = (...chances) => chances.map((chance) => ({ kind: 'rocket', chance }));
const bomb = (chance) => ({ kind: 'bomb', chance });
const armor = (chance) => ({ kind: 'armor', chance });

/**
 * World 4: the rockets. An alien that carries one is like the others, but when
 * it explodes the rocket sweeps its whole row, or its whole column: the arrows
 * say which. See contact.js for how the stars are chosen.
 * @type {import('../../sim/LevelRun.js').Level[]}
 */
export const CROSSFIRE = [
    {
        goal: [{ kind: 'rockets', count: 15 }],
        hint: ['A ROCKET CLEARS', 'THE LINE IT POINTS AT'],
        rows: { every: 9, species: 4, start: 3, specials: rockets(1) },
        stars: { seconds: [28, 50] },
        seed: 42,
    },
    {
        goal: [{ kind: 'groups', count: 7, size: 8 }],
        hint: ['FIRST FILL THE LINE,', 'THEN LAUNCH'],
        rows: { every: 8, species: 4, start: 3, specials: rockets(0.9, 0.3) },
        stars: { seconds: [48, 75] },
        seed: 52,
    },
    {
        goal: [{ kind: 'liftoff' }],
        hint: ['ONLY THE ROCKETS', 'COUNT: LEAVE THE REST'],
        board: [
            '6BYGYG2',
            'G1.BBRB',
            '.Y.RR.Y',
            '.Y..8.G',
        ],
        shots: 7,
        stars: { shots: [3, 5] },
    },
    {
        goal: [{ kind: 'volleys', count: 8, size: 2 }],
        hint: ['A ROCKET SETS OFF', 'THOSE ON ITS WAY'],
        rows: { every: 8, species: 4, specials: [...rockets(1, 0.5), bomb(0.3)] },
        stars: { seconds: [28, 45] },
        seed: 43,
    },
    {
        goal: [{ kind: 'rows', count: 28 }],
        hint: ['ROWS FALL FAST:', 'SWEEP THEM AWAY'],
        rows: { every: 4.1, species: 4, specials: [...rockets(0.5), bomb(0.3)] },
        stars: { seconds: [60, 85] },
        seed: 44,
    },
    {
        goal: [{ kind: 'combo', count: 13 }],
        hint: ['NEVER STOP:', 'ROCKETS BUY YOU TIME'],
        rows: { every: 5, species: 4, specials: [...rockets(0.7), bomb(0.4)] },
        stars: { seconds: [28, 50] },
        seed: 175,
    },
    {
        goal: [{ kind: 'clear' }],
        hint: ['BOMBS, IRON, ROCKETS:', 'USE THEM ALL'],
        board: [
            'GY8bYGG',
            '*Y.RRB1',
            'bR...BY',
            '.B...R.',
        ],
        shots: 9,
        stars: { shots: [5, 7] },
    },
    {
        goal: [{ kind: 'rockets', count: 16 }, { kind: 'kills', count: 25, species: BLUE }],
        hint: ['THE PURPLES ARE BACK', 'TO GET IN THE WAY'],
        rows: { every: 6.5, species: 5, specials: [...rockets(0.8, 0.2), armor(0.4), bomb(0.4)] },
        stars: { seconds: [58, 85] },
        seed: 53,
    },
    {
        goal: [{ kind: 'kills', count: 230 }],
        hint: ['EVERYTHING AT ONCE:', 'BLAST AWAY'],
        rows: { every: 4.2, species: 4, specials: [...rockets(0.6), armor(0.6), bomb(0.5)] },
        stars: { seconds: [62, 90] },
        seed: 58,
    },
    {
        goal: [{ kind: 'boss' }],
        hint: ['LAUNCH A ROCKET', 'FROM RIGHT BELOW IT'],
        rows: { every: 9, species: 4, start: 4, rush: false, specials: [bomb(0.3)] },
        boss: { hp: 28, moveEvery: 420, angryPace: 1.35, rockets: { damage: 3 } },
        stars: { seconds: [60, 100] },
        seed: 58,
    },
];
