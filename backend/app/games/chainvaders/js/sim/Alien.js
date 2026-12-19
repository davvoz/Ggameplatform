export const Kind = Object.freeze({ NORMAL: 'normal', BOMB: 'bomb', ARMOR: 'armor', ROCKET: 'rocket' });

/**
 * One invader.
 * @typedef {Object} Alien
 * @property {number} id
 * @property {number} species aliens of the same species explode together
 * @property {string} kind
 * @property {number} pop ticks left before it bursts; 0 when it is not exploding
 * @property {boolean} upright a rocket that flies along its column, not along its row
 */

/** @returns {Alien} */
export function createAlien(id, species, kind = Kind.NORMAL) {
    return { id, species, kind, pop: 0, upright: false };
}

/** Can it be part of a group of the same species? */
export function canMatch(alien) {
    return alien.pop === 0 && (alien.kind === Kind.NORMAL || alien.kind === Kind.ROCKET);
}
