import { C } from '../config/Palette.js';
import { PixelCanvas } from './PixelCanvas.js';
import { mix } from './colors.js';
import { GLYPHS } from './glyphs.js';
import { magnify } from './magnify.js';

const PAD = 1;
const SPACING = 1;
const UNKNOWN_WIDTH = 3;
const SHADE = '#3a1d6e';
/** where the light and the dark part of a big letter start */
const LIGHT_END = 0.42;
const DARK_START = 0.74;

const shapeOf = (rows) => rows.map((row) => [...row].map((mark) => mark === '#'));

/** Width of a text in game pixels. */
export function measure(text, scale = 1) {
    const width = [...text].reduce((sum, char) => sum + advance(char), 0);
    return Math.max(0, width - SPACING) * scale;
}

const advance = (char) => (GLYPHS[char]?.[0].length ?? UNKNOWN_WIDTH) + SPACING;

/**
 * Draws text with the pixel typeface. Small text is flat; big letters are
 * rounded, shaded and thick. Each letter is painted once, on first use.
 */
export class Font {
    #letters = new Map();

    measure(text, scale = 1) {
        return measure(text, scale);
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {string} text uppercase
     * @param {number} x
     * @param {number} y top of the letters
     * @param {{color?: string, align?: 'left'|'center'|'right', scale?: number}} [style]
     */
    draw(ctx, text, x, y, { color = C.white, align = 'left', scale = 1 } = {}) {
        const shift = { left: 0, center: 0.5, right: 1 }[align];
        let left = Math.round(x - measure(text, scale) * shift);
        const top = Math.round(y) - PAD;
        for (const char of text) {
            if (GLYPHS[char]) ctx.drawImage(this.#letter(char, color, scale), left - PAD, top);
            left += advance(char) * scale;
        }
    }

    /** The blocks a centred text is made of, to break it into pieces. */
    blocks(text, x, y, scale) {
        const found = [];
        let left = Math.round(x - measure(text, scale) / 2);
        for (const char of text) {
            (GLYPHS[char] ?? []).forEach((row, j) => [...row].forEach((mark, i) => {
                if (mark === '#') found.push({ x: left + i * scale, y: y + j * scale });
            }));
            left += advance(char) * scale;
        }
        return found;
    }

    #letter(char, color, scale) {
        const key = `${char}${scale}${color}`;
        let letter = this.#letters.get(key);
        if (!letter) {
            letter = paintLetter(magnify(shapeOf(GLYPHS[char]), scale), color, scale);
            this.#letters.set(key, letter);
        }
        return letter;
    }
}

function paintLetter(shape, color, scale) {
    const [w, h] = [shape[0].length, shape.length];
    const depth = scale - 1;
    const pixels = new PixelCanvas(w + PAD * 2, h + PAD * 2 + depth);
    const inkAt = scale === 1 ? () => color : shader(color, h);
    const side = mix(color, SHADE, 0.7);
    shape.forEach((row, y) => row.forEach((full, x) => {
        if (!full) return;
        // the thickness goes down; the rows below paint over it where the letter goes on
        for (let d = 1; d <= depth; d++) pixels.set(PAD + x, PAD + y + d, side);
        pixels.set(PAD + x, PAD + y, inkAt(x, y, !shape[y - 1]?.[x]));
    }));
    return pixels.outline(C.ink, true).toCanvas();
}

/** Light on top, dark at the bottom, with a dithered row where they meet. */
function shader(color, height) {
    const light = mix(color, C.white, 0.5);
    const dark = mix(color, SHADE, 0.28);
    const lightEnd = Math.round(height * LIGHT_END);
    const darkStart = Math.round(height * DARK_START);
    return (x, y, edge) => {
        if (edge) return C.white;
        if (y < lightEnd || (y === lightEnd && x % 2 === 0)) return light;
        return y > darkStart || (y === darkStart && x % 2 === 0) ? dark : color;
    };
}
