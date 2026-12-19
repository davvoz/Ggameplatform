import { BOOM } from './levels/boom.js';
import { CONTACT } from './levels/contact.js';
import { CROSSFIRE } from './levels/crossfire.js';
import { HIVE } from './levels/hive.js';
import { IRON } from './levels/iron.js';

/**
 * The five worlds of the LEVELS mode, as data. `kind` and `species` are the
 * alien on the world's card; `theme` colours the sky and the hull of the
 * mothership, `accent` the menus. A
 * world with no levels is announced and cannot be opened yet.
 */
export const LEVELS_PER_WORLD = 10;
export const MAX_STARS = 3;

/**
 * @typedef {{world: number, level: number}} Place a level, both counted from 0
 */
export const WORLDS = [
    {
        id: 'contact', name: 'FIRST CONTACT', kind: 'normal', species: 1, accent: '#35d6ff', shade: '#1560c8', levels: CONTACT,
        theme: { sky: '#07070f', circuit: '#13132b', line: '#2c2a66', glow: '#6a63dc' },
    },
    {
        id: 'boom', name: 'BOOM BELT', kind: 'bomb', species: 0, accent: '#ff9d2e', shade: '#a8480c', levels: BOOM,
        theme: { sky: '#0f0806', circuit: '#28150c', line: '#5e2f14', glow: '#d8742a', hull: '#ffb347' },
    },
    {
        id: 'iron', name: 'IRON MOON', kind: 'armor', species: 2, accent: '#4fe05a', shade: '#13934f', levels: IRON,
        theme: { sky: '#060c0a', circuit: '#0e221b', line: '#1a503b', glow: '#3bab78', hull: '#7fc79a' },
    },
    {
        id: 'crossfire', name: 'CROSSFIRE', kind: 'rocket', species: 4, accent: '#ff6ad5', shade: '#8c2478', levels: CROSSFIRE,
        theme: { sky: '#0c0610', circuit: '#220f2a', line: '#551d57', glow: '#bb43a8', hull: '#9d7bff' },
    },
    {
        id: 'hive', name: 'HIVE CORE', kind: 'mother', species: 0, accent: '#ff5468', shade: '#a3123c', levels: HIVE,
        theme: { sky: '#0f0508', circuit: '#2a0d15', line: '#64182a', glow: '#d83c56', hull: '#ff8a96' },
    },
];

/** @param {Place} place @returns {import('../sim/LevelRun.js').Level} */
export function levelAt({ world, level }) {
    return WORLDS[world].levels[level];
}

/** Does this world have its levels? */
export function isReady(world) {
    return (WORLDS[world]?.levels.length ?? 0) > 0;
}

/** The name of a level as the player reads it: "2-7". */
export function levelName({ world, level }) {
    return `${world + 1}-${level + 1}`;
}

/** The last level of a world is its boss. */
export function isBoss({ level }) {
    return level === LEVELS_PER_WORLD - 1;
}
