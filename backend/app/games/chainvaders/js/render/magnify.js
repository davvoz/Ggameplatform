/**
 * Enlarges a shape (rows of booleans) rounding its corners (Scale2x, Scale3x),
 * so that a big title looks drawn at its size and not just zoomed.
 *
 * @param {boolean[][]} shape
 * @param {number} times
 * @returns {boolean[][]}
 */
export function magnify(shape, times) {
    if (times === 1) return shape;
    if (times % 3 === 0) return magnify(enlarge(shape, 3, smoothThree), times / 3);
    if (times % 2 === 0) return magnify(enlarge(shape, 2, smoothTwo), times / 2);
    return enlarge(shape, times, (cell) => cell.here);
}

/** @param {(cell: Object, x: number, y: number) => boolean} pick colour of a piece of the cell */
function enlarge(shape, times, pick) {
    const cells = shape.map((row, y) => row.map((_, x) => look(shape, x, y)));
    return Array.from({ length: shape.length * times }, (_, y) => (
        Array.from({ length: shape[0].length * times }, (__, x) => (
            pick(cells[Math.floor(y / times)][Math.floor(x / times)], x % times, y % times)
        ))
    ));
}

/** A cell, its sides and which of its corners must be rounded. */
function look(shape, x, y) {
    const at = (dx, dy) => shape[y + dy]?.[x + dx] ?? false;
    const [up, right, down, left] = [at(0, -1), at(1, 0), at(0, 1), at(-1, 0)];
    const here = shape[y][x];
    const turn = (side, next, acrossSide, acrossNext) => side === next && side !== here && side !== acrossSide && next !== acrossNext;
    const round = [
        [turn(left, up, right, down), turn(right, up, left, down)],
        [turn(left, down, right, up), turn(right, down, left, up)],
    ];
    return { here, at, round };
}

const smoothTwo = ({ here, round }, x, y) => (round[y][x] ? !here : here);

function smoothThree({ here, at, round }, x, y) {
    if (x === 1 && y === 1) return here;
    if (x !== 1 && y !== 1) return round[y / 2][x / 2] ? !here : here;
    // the middle of a side follows a rounded corner unless the far corner already matches
    const ends = x === 1 ? [[y / 2, 0], [y / 2, 1]] : [[0, x / 2], [1, x / 2]];
    const turns = ends.some(([row, col], i) => {
        const [farRow, farCol] = ends[1 - i];
        return round[row][col] && at(farCol * 2 - 1, farRow * 2 - 1) !== here;
    });
    return turns ? !here : here;
}
