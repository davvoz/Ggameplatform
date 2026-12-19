import { C } from './Palette.js';

/**
 * What the player becomes with the stars of all the worlds. The fifty wins
 * needed to see the end are already worth PILOT; the last one wants them all.
 * A rank with no colour takes every colour.
 */
export const RANKS = [
    { stars: 0, name: 'ROOKIE', color: C.grey },
    { stars: 50, name: 'PILOT', color: C.cyan },
    { stars: 75, name: 'ACE', color: '#4fe05a' },
    { stars: 100, name: 'HERO', color: C.gold },
    { stars: 125, name: 'LEGEND', color: '#ff6ad5' },
    { stars: 150, name: 'IMMORTAL', color: null },
];

/**
 * @param {number} stars
 * @returns {{index: number, rank: typeof RANKS[number], next: typeof RANKS[number] | null, part: number}} part: how far the next one is, 0 to 1
 */
export function rankOf(stars) {
    const index = RANKS.findLastIndex((rank) => stars >= rank.stars);
    const rank = RANKS[index];
    const next = RANKS[index + 1] ?? null;
    return { index, rank, next, part: next ? (stars - rank.stars) / (next.stars - rank.stars) : 1 };
}
