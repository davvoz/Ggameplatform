import { Kind, createAlien } from './Alien.js';

/** The letters of the species, in their order. */
const LETTERS = 'RBGYP';
const EMPTY = '.';
/** in a formation a bomb is the number after the last species, and this letter */
export const BOMB = LETTERS.length;
/** after the bomb, the species again, inside their armour: a small letter */
const ARMOR = BOMB + 1;
/** and twice more, with a rocket: a number */
const ROCKET = ARMOR + LETTERS.length;
const UPRIGHT = ROCKET + LETTERS.length;
const CODES = `${LETTERS}*${LETTERS.toLowerCase()}1234567890`;

/**
 * A formation drawn as text, one line for each row: R, B, G, Y, P are the
 * species, small when they wear an armour. With a rocket they are 1 to 5 when it flies along the row, and 6 to 0
 * when it flies along the column. * is a bomb and a dot is empty. A column hangs from the top, so it has no holes.
 * @param {string[]} rows
 * @returns {number[][]} what is in each column, top first
 */
export function columnsOf(rows) {
    return [...rows[0]].map((_, col) => rows.map((row) => row[col]).filter((letter) => letter !== EMPTY).map((letter) => CODES.indexOf(letter)));
}

export const isArmored = (code) => code >= ARMOR && code < ROCKET;
export const isRocket = (code) => code >= ROCKET;
export const isUpright = (code) => code >= UPRIGHT;

/** The species of a code, whatever it wears. */
export const speciesOf = (code) => (code > BOMB ? (code - ARMOR) % LETTERS.length : code);

function kindOf(code) {
    if (code === BOMB) return Kind.BOMB;
    if (isRocket(code)) return Kind.ROCKET;
    return isArmored(code) ? Kind.ARMOR : Kind.NORMAL;
}

/** @param {number} id @param {number} code a species, an armoured one, one with a rocket, or BOMB */
export function alienOf(id, code) {
    const alien = createAlien(id, code === BOMB ? 0 : speciesOf(code), kindOf(code));
    alien.upright = isUpright(code);
    return alien;
}
