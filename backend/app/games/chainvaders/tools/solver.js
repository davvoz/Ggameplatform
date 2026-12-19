// The fewest shots that clear a still formation, or all of its iron or rockets, and how.
import { COLS, MATCH, MAX_ROWS } from '../js/config/Tuning.js';
import { BOMB, isArmored, isRocket, isUpright, speciesOf } from '../js/sim/board.js';

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const AROUND = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => [x, y]));

/** The places next to a place, with an alien in them. A place is row * COLS + column. */
function near(cols, at, offsets) {
    const [col, row] = [at % COLS, Math.floor(at / COLS)];
    return offsets.filter(([x, y]) => cols[col + x]?.[row + y] !== undefined).map(([x, y]) => (row + y) * COLS + col + x);
}

const codeAt = (cols, at) => cols[at % COLS][Math.floor(at / COLS)];

/** Explode and close up until nothing moves. @param {number} landed column of the shot @returns {number} links of the chain */
function settle(cols, landed) {
    const last = cols[landed].length - 1;
    let seeds = cols[landed][last] === BOMB ? [last * COLS + landed] : groupsOf(cols);
    for (let chain = 0; ; chain++) {
        if (seeds.length === 0) return chain;
        const burning = withBombs(cols, seeds);
        crackAround(cols, burning);
        cols.forEach((list, col) => { cols[col] = list.filter((_, row) => !burning.has(row * COLS + col)); });
        seeds = groupsOf(cols);
    }
}

/** The places of a whole column, or of a whole row. */
function lane(cols, at) {
    const [col, row] = [at % COLS, Math.floor(at / COLS)];
    if (isUpright(codeAt(cols, at))) return cols[col].map((_, each) => each * COLS + col);
    return cols.flatMap((list, each) => (list.length > row ? [row * COLS + each] : []));
}

/** What burns: a bomb goes off when something next to it does, and takes its square with it; a rocket takes its line. */
function withBombs(cols, seeds) {
    const burning = new Set(seeds);
    for (const at of burning) {
        const isBomb = codeAt(cols, at) === BOMB;
        const reached = near(cols, at, isBomb ? AROUND : SIDES).filter((each) => isBomb || codeAt(cols, each) === BOMB);
        if (isRocket(codeAt(cols, at))) reached.push(...lane(cols, at));
        for (const each of reached) burning.add(each);
    }
    return burning;
}

/** The armours next to what burns break, and what is inside stays. */
function crackAround(cols, burning) {
    for (const at of [...burning].flatMap((each) => near(cols, each, SIDES))) {
        const code = codeAt(cols, at);
        if (isArmored(code) && !burning.has(at)) cols[at % COLS][Math.floor(at / COLS)] = speciesOf(code);
    }
}

/** Two aliens that explode together: an armour is not one of them, until it breaks. */
const areAlike = (a, b) => a !== BOMB && b !== BOMB && !isArmored(a) && !isArmored(b) && speciesOf(a) === speciesOf(b);

/** @returns {number[]} the places of every group that explodes */
function groupsOf(cols) {
    const seen = new Set();
    const found = [];
    cols.forEach((list, col) => list.forEach((code, row) => {
        const start = row * COLS + col;
        if (seen.has(start) || !areAlike(code, code)) return;
        const group = new Set([start]);
        for (const at of group) near(cols, at, SIDES).filter((each) => areAlike(codeAt(cols, each), code)).forEach((each) => group.add(each));
        group.forEach((at) => seen.add(at));
        if (group.size >= MATCH) found.push(...group);
    }));
    return found;
}

function grab(cols, col) {
    const list = cols[col];
    let from = list.length - 1;
    while (from > 0 && areAlike(list[from - 1], list[from])) from--;
    return list.splice(from);
}

const keyOf = (cols) => cols.map((list) => list.join()).join('|');

/** Hopeless when a species still there has too few aliens to explode, and no bomb or rocket to burn them. */
function isLost(cols) {
    const counts = new Map();
    if (cols.some((list) => list.some((code) => code === BOMB || isRocket(code)))) return false;
    for (const species of cols.flat().map(speciesOf)) counts.set(species, (counts.get(species) ?? 0) + 1);
    return [...counts.values()].some((count) => count < MATCH);
}

/** Every other position a single shot leads to. @returns {{cols: number[][], move: [number, number], links: number}[]} */
function shotsFrom(cols, isDone) {
    const found = [];
    for (let i = 0; i < COLS * COLS; i++) {
        const [from, to] = [Math.floor(i / COLS), i % COLS];
        if (from === to || cols[from].length === 0 || isArmored(cols[from].at(-1))) continue;
        const trial = cols.map((list) => [...list]);
        trial[to].push(...grab(trial, from));
        if (trial[to].length > MAX_ROWS) continue;
        const links = settle(trial, to);
        if (!isLost(trial) || isDone(trial)) found.push({ cols: trial, move: [from, to], links });
    }
    return found;
}

const sizeOf = ({ cols }) => cols.reduce((sum, list) => sum + list.length, 0);

/** The positions one shot further that were never seen before. */
function advance(front, seen, isDone) {
    const next = [];
    for (const { cols: before, moves, chain } of front) {
        for (const { cols, move, links } of shotsFrom(before, isDone)) {
            const key = keyOf(cols);
            if (seen.has(key)) continue;
            seen.add(key);
            next.push({ cols, done: isDone(cols), moves: [...moves, move], chain: Math.max(chain, links) });
        }
    }
    return next.sort((a, b) => b.done - a.done || sizeOf(a) - sizeOf(b));
}

const isEmpty = (cols) => cols.every((list) => list.length === 0);
export const hasNoIron = (cols) => !cols.flat().some(isArmored);
export const hasNoRocket = (cols) => !cols.flat().some(isRocket);

/**
 * @param {number[][]} board
 * @param {{most?: number, width?: number, isDone?: (cols: number[][]) => boolean}} [limits]
 *     width: positions kept at each depth; the answer is exact while they are fewer
 * @returns {{moves: [number, number][], chain: number, exact: boolean} | null}
 */
export function solve(board, { most = 8, width = 60000, isDone = isEmpty } = {}) {
    let front = [{ cols: board, moves: [], chain: 0 }];
    const seen = new Set([keyOf(board)]);
    let exact = true;
    for (let depth = 1; depth <= most && front.length > 0; depth++) {
        const next = advance(front, seen, isDone);
        if (next.length > 0 && next[0].done) return { moves: next[0].moves, chain: next[0].chain, exact };
        if (next.length > width) exact = false;
        front = next.slice(0, width);
    }
    return null;
}
