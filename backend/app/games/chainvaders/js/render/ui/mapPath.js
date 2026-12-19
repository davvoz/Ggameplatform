const MIN_WIDE = 260;
const COLS = 3;
const WOBBLE = 4;
/** height a level needs with its stars: what is left lets the path sway */
const ROW_ROOM = 30;
/** the waves of the path on a wide screen, and how much it climbs on the way */
const WAVES = 1.5;
const CLIMB = 0.3;

/**
 * Where the levels of a world stand: a path that climbs to the last one.
 * @param {number} count
 * @param {{x: number, y: number, w: number, h: number}} area the centres stay inside it
 * @returns {{x: number, y: number}[]} whole pixels
 */
export function mapPath(count, area) {
    const wide = area.w >= MIN_WIDE;
    const spotAt = wide ? onWave : onStairs;
    const spare = area.h / lastRowOf(count) - ROW_ROOM;
    const sway = wide ? 0 : Math.min(WOBBLE, Math.max(0, Math.floor(spare / 2)));
    return Array.from({ length: count }, (_, i) => {
        const { x, y } = spotAt(i, count);
        return { x: Math.round(area.x + x * area.w), y: Math.round(area.y + (1 - y) * area.h) + sway * sideOf(i, count) };
    });
}

/** Wide: one wave from left to right. @returns {{x: number, y: number}} 0 to 1, y from the bottom */
function onWave(i, count) {
    const along = i / (count - 1);
    const swing = (1 - CLIMB) / 2;
    return { x: along, y: swing + along * CLIMB - Math.cos(along * Math.PI * 2 * WAVES) * swing };
}

/** Narrow: rows to the right, then to the left; a level alone on the last one stands in the middle. */
function onStairs(i, count) {
    const row = Math.floor(i / COLS);
    const step = row % 2 === 0 ? i % COLS : COLS - 1 - (i % COLS);
    return { x: isAlone(i, count) ? 0.5 : step / (COLS - 1), y: row / lastRowOf(count) };
}

/** Levels stand a little lower and a little higher, in turn. */
function sideOf(i, count) {
    if (isAlone(i, count)) return 0;
    return i % 2 === 0 ? 1 : -1;
}

const lastRowOf = (count) => Math.ceil(count / COLS) - 1;
const isAlone = (i, count) => i === count - 1 && i % COLS === 0;
