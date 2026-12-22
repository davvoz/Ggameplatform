/**
 * Masks for the shader, drawn with shapes instead of typed out: ellipses,
 * polygons and rectangles of one letter, and turning a mask round.
 * Pure: no canvas here, only rows of letters.
 */
export class Raster {
    /**
     * @param {number} w
     * @param {number} h
     */
    constructor(w, h) {
        this.w = w;
        this.h = h;
        this.cells = Array.from({ length: h }, () => new Array(w).fill('.'));
    }

    set(x, y, letter) {
        if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y][x] = letter;
        return this;
    }

    get(x, y) {
        return this.cells[y]?.[x] ?? '.';
    }

    /** Every pixel whose centre passes the test. */
    fill(inside, letter) {
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) if (inside(x + 0.5, y + 0.5)) this.cells[y][x] = letter;
        }
        return this;
    }

    ellipse(cx, cy, rx, ry, letter) {
        return this.fill((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, letter);
    }

    rect(x0, y0, w, h, letter) {
        return this.fill((x, y) => x >= x0 && x < x0 + w && y >= y0 && y < y0 + h, letter);
    }

    /** @param {number[][]} points [x, y] corners, in order */
    polygon(points, letter) {
        return this.fill((x, y) => insidePolygon(points, x, y), letter);
    }

    /** Copies the letters of `rows` (not the dots) with its top left at x, y. */
    stamp(rows, x0, y0) {
        rows.forEach((row, dy) => [...row].forEach((letter, dx) => {
            if (letter !== '.') this.set(x0 + dx, y0 + dy, letter);
        }));
        return this;
    }

    /** Changes one letter to another where the test passes. */
    swap(from, to, where = () => true) {
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) if (this.cells[y][x] === from && where(x + 0.5, y + 0.5)) this.cells[y][x] = to;
        }
        return this;
    }

    rows() {
        return this.cells.map((row) => row.join(''));
    }
}

function insidePolygon(points, x, y) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i];
        const [xj, yj] = points[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
}

/** A shape drawn as its top half, mirrored below. */
export function mirrorDown(top, width = Math.max(...top.map((row) => row.length))) {
    const rows = top.map((row) => row.padEnd(width, '.'));
    return [...rows, ...rows.toReversed()];
}

/** The same, with one middle row between the halves: an odd height, a true centre line. */
export function mirrorAround(top, middle) {
    const width = Math.max(middle.length, ...top.map((row) => row.length));
    const rows = top.map((row) => row.padEnd(width, '.'));
    return [...rows, middle.padEnd(width, '.'), ...rows.toReversed()];
}

/**
 * A mask turned by an angle round its centre, in a square big enough for any
 * turn, so that every frame of a turning thing has the same size and centre.
 */
export function rotate(rows, angle, size = Math.ceil(Math.hypot(rows.length, rows[0].length))) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const cx = rows[0].length / 2;
    const cy = rows.length / 2;
    const out = new Raster(size, size);
    const half = size / 2;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const dx = x + 0.5 - half;
            const dy = y + 0.5 - half;
            const sx = Math.floor(cx + dx * cos + dy * sin);
            const sy = Math.floor(cy - dx * sin + dy * cos);
            const letter = rows[sy]?.[sx];
            if (letter && letter !== '.') out.set(x, y, letter);
        }
    }
    return out.rows();
}
