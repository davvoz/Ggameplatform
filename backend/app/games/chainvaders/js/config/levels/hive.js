const PURPLE = 4;

const bomb = (chance) => ({ kind: 'bomb', chance });
const armor = (chance) => ({ kind: 'armor', chance });
const rocket = (chance) => ({ kind: 'rocket', chance });

/**
 * World 5: the aliens of all the other worlds together, in five colours. See
 * contact.js for how the stars are chosen.
 * @type {import('../../sim/LevelRun.js').Level[]}
 */
export const HIVE = [
    {
        goal: [{ kind: 'bombs', count: 12 }, { kind: 'rockets', count: 12 }],
        hint: ['BOMBS AND ROCKETS,', 'TOGETHER AT LAST'],
        rows: { every: 8, species: 4, specials: [bomb(0.8), rocket(0.7)] },
        stars: { seconds: [42, 65] },
        seed: 61,
    },
    {
        goal: [{ kind: 'cracks', count: 16 }, { kind: 'bombs', count: 12 }],
        hint: ['A BOMB BURNS IRON', 'AND WHAT IS INSIDE'],
        rows: { every: 8, species: 4, specials: [armor(1), armor(0.5), bomb(0.9)] },
        stars: { seconds: [40, 70] },
        seed: 62,
    },
    {
        goal: [{ kind: 'clear' }],
        hint: ['IRON, ROCKETS, A BOMB:', 'FOUR SHOTS DO IT'],
        board: [
            'GG9G.Br',
            '*r6B.Yr',
            'BB.R.4G',
            '.Y.G.BY',
        ],
        shots: 8,
        stars: { shots: [4, 6] },
    },
    {
        goal: [{ kind: 'groups', count: 6, size: 9 }],
        hint: ['LET THEM PILE UP,', 'THEN SET THEM OFF'],
        rows: { every: 7, species: 4, specials: [bomb(0.9), bomb(0.5), armor(0.4)] },
        stars: { seconds: [45, 80] },
        seed: 64,
    },
    {
        goal: [{ kind: 'rows', count: 30 }],
        hint: ['THE HIVE IS AWAKE:', 'HOLD THE LINE'],
        rows: { every: 4.1, species: 4, specials: [rocket(0.5), armor(0.6), bomb(0.5)] },
        stars: { seconds: [60, 90] },
        seed: 413,
    },
    {
        goal: [{ kind: 'combo', count: 15 }],
        hint: ['NEVER STOP,', 'NOT EVEN TO THINK'],
        rows: { every: 5, species: 4, specials: [bomb(1), bomb(0.5), armor(0.4), rocket(0.3)] },
        stars: { seconds: [35, 65] },
        seed: 212,
    },
    {
        goal: [{ kind: 'clear' }],
        hint: ['FIVE COLOURS,', 'ONE WAY OUT'],
        board: [
            'Y*GGP6B',
            'bPYR4BG',
            '*GP.p..',
            'rR7.Y..',
        ],
        shots: 10,
        stars: { shots: [6, 8] },
    },
    {
        goal: [{ kind: 'kills', count: 30, species: PURPLE }, { kind: 'bombs', count: 15 }],
        hint: ['THE PURPLE GUARD', 'OF THE CORE'],
        rows: { every: 6.5, species: 5, specials: [bomb(0.9), armor(0.6), rocket(0.4)] },
        stars: { seconds: [55, 85] },
        seed: 209,
    },
    {
        goal: [{ kind: 'kills', count: 250 }],
        hint: ['THE WHOLE HIVE', 'IS COMING FOR YOU'],
        rows: { every: 4.2, species: 4, start: 5, specials: [bomb(0.7), armor(0.6), rocket(0.4)] },
        stars: { seconds: [68, 98] },
        seed: 326,
    },
    {
        goal: [{ kind: 'boss' }],
        hint: ['IT KNOWS ALL', 'THE TRICKS'],
        rows: { every: 10, species: 4, start: 4, rush: false, specials: [bomb(0.2)] },
        boss: {
            moveEvery: 420,
            angryPace: 1.25,
            isLast: true,
            lives: [
                { hp: 12, bombs: { dropEvery: 420, dizzy: 300 }, angry: { iron: { rivets: 2, blows: 4 } } },
                {
                    hp: 16,
                    rockets: { damage: 3 },
                    angry: { bombs: { dropEvery: 480, dizzy: 260 }, rockets: { damage: 3 } },
                },
            ],
        },
        stars: { seconds: [120, 180] },
        seed: 372,
    },
];
