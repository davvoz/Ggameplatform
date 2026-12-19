export const Kind = Object.freeze({ NORMAL: 'normal', BOMB: 'bomb', ARMOR: 'armor', GUNNER: 'gunner' });

/**
 * One invader.
 * @typedef {Object} Alien
 * @property {number} id
 * @property {number} species aliens of the same species explode together
 * @property {string} kind
 * @property {number} pop ticks left before it bursts; 0 when it is not exploding
 * @property {number} charge how close a gunner is to firing
 */

/** @returns {Alien} */
export function createAlien(id, species, kind = Kind.NORMAL) {
    return { id, species, kind, pop: 0, charge: 0 };
}

/** Can it be part of a group of the same species? */
export function canMatch(alien) {
    return alien.pop === 0 && (alien.kind === Kind.NORMAL || alien.kind === Kind.GUNNER);
}
