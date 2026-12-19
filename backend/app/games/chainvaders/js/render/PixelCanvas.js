/** Hard-edged drawing on a small canvas, used once at load time. */

export function makeCanvas(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
}

const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const CORNERS = [[1, 1], [-1, 1], [1, -1], [-1, -1]];

/** A grid of colours (null is empty). */
export class PixelCanvas {
    w;
    h;
    #cells;

    constructor(w, h) {
        this.w = w;
        this.h = h;
        this.#cells = new Array(w * h).fill(null);
    }

    /** Painted from text, one character a pixel, with an empty border. */
    static fromRows(rows, inks, pad = 1) {
        const pixels = new PixelCanvas(rows[0].length + pad * 2, rows.length + pad * 2);
        rows.forEach((row, y) => [...row].forEach((char, x) => pixels.set(pad + x, pad + y, inks[char] ?? null)));
        return pixels;
    }

    get(x, y) {
        return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.#cells[y * this.w + x];
    }

    set(x, y, color) {
        if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.#cells[y * this.w + x] = color;
    }

    /** A contour of one pixel around what is painted. */
    outline(color, corners = false) {
        const sides = corners ? [...AROUND, ...CORNERS] : AROUND;
        const edge = [];
        this.each((x, y, current) => {
            if (!current && sides.some(([dx, dy]) => this.get(x + dx, y + dy))) edge.push([x, y]);
        });
        for (const [x, y] of edge) this.set(x, y, color);
        return this;
    }

    /** @param {(x: number, y: number, color: string | null) => void} visit */
    each(visit) {
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) visit(x, y, this.get(x, y));
        }
    }

    toCanvas() {
        const canvas = makeCanvas(this.w, this.h);
        const ctx = canvas.getContext('2d');
        this.each((x, y, color) => {
            if (!color) return;
            ctx.fillStyle = color;
            ctx.fillRect(x, y, 1, 1);
        });
        return canvas;
    }
}
