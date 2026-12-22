/** Small hard-edged pictures, painted once from text. */

export function makeCanvas(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
}

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * A sprite from rows of characters, one a pixel, with a dark outline.
 * @param {string[]} rows
 * @param {Record<string, string>} inks character to colour; others are empty
 * @param {string|null} [outline]
 * @param {boolean} [flip] mirrored left to right
 */
export function paint(rows, inks, outline = null, flip = false) {
    const pad = outline ? 1 : 0;
    const w = Math.max(...rows.map((row) => row.length));
    const colorAt = (x, y) => {
        const row = rows[y];
        if (!row) return null;
        const char = row[flip ? w - 1 - x : x];
        return inks[char] ?? null;
    };
    const canvas = makeCanvas(w + pad * 2, rows.length + pad * 2);
    const ctx = canvas.getContext('2d');
    for (let y = -pad; y < rows.length + pad; y++) {
        for (let x = -pad; x < w + pad; x++) {
            const color = colorAt(x, y) ?? edgeColor(colorAt, x, y, outline);
            if (color) {
                ctx.fillStyle = color;
                ctx.fillRect(x + pad, y + pad, 1, 1);
            }
        }
    }
    return canvas;
}

function edgeColor(colorAt, x, y, outline) {
    return outline && SIDES.some(([dx, dy]) => colorAt(x + dx, y + dy)) ? outline : null;
}

/** The same picture in one flat colour, for flashes and silhouettes. */
export function tint(source, color) {
    const canvas = makeCanvas(source.width, source.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(source, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
}

/** A fixed pseudo-random number for a place, so that decoration never flickers. */
export function hash(a, b, salt = 0) {
    let n = (a * 374761393 + b * 668265263 + salt * 2147483647) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
