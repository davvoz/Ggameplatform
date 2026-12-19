/**
 * The drawings. Each one is the left half of a symmetrical figure.
 * # main  + light  - dark  o white  x ink  s steel  d dark steel
 * r red  y yellow  . empty
 *
 * `legs` replace the last rows in the second frame of the march.
 */
export const ALIENS = [
    { // the angry one
        body: [
            '#......',
            '##.....',
            '.######',
            '#######',
            '#xx####',
            '#oxx###',
            '#ooxx##',
            '#oooo##',
            '#######',
            '##xoxox',
            '.######',
            '.##.##.',
        ],
        legs: ['##..##.'],
    },
    { // the crab
        body: [
            '..##...',
            '...##..',
            '..#####',
            '.######',
            '##ooo##',
            '##oxx##',
            '##oxx##',
            '#######',
            '#.###xx',
            '#.#####',
            '#..##..',
            '..##...',
        ],
        legs: ['#.#####', '...##..', '....##.'],
    },
    { // the cyclops
        body: [
            '.....##',
            '...####',
            '..#####',
            '.###ooo',
            '.##oooo',
            '###ooxx',
            '###ooxx',
            '.##oooo',
            '.###ooo',
            '..#####',
            '.##.##.',
            '##..#..',
        ],
        legs: ['..##.##', '..#..##'],
    },
    { // the skull
        body: [
            '...####',
            '.######',
            '#######',
            '#######',
            '#xxx###',
            '#xxxx##',
            '#xxxx##',
            '##xx##x',
            '.#####x',
            '..#####',
            '..#x#x#',
            '..#.#.#',
        ],
        legs: ['..#####', '..#x#x#'],
    },
    { // the jellyfish
        body: [
            '....###',
            '..#####',
            '.######',
            '.######',
            '##xx###',
            '##xo###',
            '##xx###',
            '#######',
            '####x##',
            '#.#.#.#',
            '#.#.#.#',
            '..#...#',
        ],
        legs: ['#.#.#.#', '.#.#.#.', '.#...#.'],
    },
];

export const BOMB = [
    '......y',
    '.....yy',
    '.....ss',
    '...xxxx',
    '..xxsss',
    '.xxxxxx',
    '.rrrrrr',
    '.roroor',
    '.rrrrrr',
    '.xxxxxx',
    '..xxxxx',
    '...xxxx',
];

/** Worn over an alien. */
export const HELMET = [
    '...ssss',
    '.ssssss',
    'sssssss',
    'ssosssd',
    'ssssssd',
    'ddddddd',
    'sxxxxxs',
    'sxxxxxs',
    'sssssss',
    'dsssssd',
    '.dsssss',
    '..ddddd',
];

/** A rocket in the colour of its alien, that looks out of the windows: it flies along the column. */
export const ROCKET_UP = [
    '......o',
    '.....oo',
    '....ooo',
    '....###',
    '...####',
    '...#oo#',
    '...#xo#',
    '.r.####',
    'rrr####',
    'rrr####',
    'rr..snn',
    'r....ny',
];

/** The same, along the row: the only figure written in full, because its halves are different. */
export const ROCKET_ACROSS = [
    '..............',
    'rrr...........',
    '.rrr..........',
    '..#########...',
    'ns#########oo.',
    'yn###ox#ox#ooo',
    'yn###oo#oo#ooo',
    'ns#########oo.',
    '..#########...',
    '.rrr..........',
    'rrr...........',
    '..............',
];

/** Points at the two ends of the line of a rocket. */
export const ARROW = [
    '..o..',
    '.ooo.',
    'ooooo',
];

/** The finger that shows how to play. */
export const FINGER = [
    '...oo',
    '...oo',
    '...oo',
    '...oo',
    '.oooo',
    'ooooo',
    'ooooo',
    '.oooo',
    '..ooo',
];

/** A flying magnet: the prongs hold the aliens. */
export const SHIP = [
    '.ooo.......',
    '.ooo.......',
    '.rrr.......',
    '.rrr.......',
    '.rrr.......',
    '.rrrr......',
    '.-rrrrr....',
    '..-rrrrrrrr',
    '...-rrrrooo',
    '..sss--rocc',
    '.ssssssssoc',
    'sssd.ssssoo',
    'sd...dsssss',
    'd.....dd.ss',
];
