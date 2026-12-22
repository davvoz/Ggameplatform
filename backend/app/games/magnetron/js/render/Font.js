import { C } from '../config/Palette.js';
import { GLYPHS, THIN } from './glyphs.js';
import { makeCanvas } from './pixels.js';

const SPACING = 1;
const UNKNOWN_WIDTH = 3;
/** the heavy face's height, in pixels at scale 1 */
export const LETTER_HEIGHT = 7;
/** the thin face's height */
export const THIN_HEIGHT = 5;

const FACES = { heavy: GLYPHS, thin: THIN };

const advance = (glyphs, char) => (glyphs[char]?.[0].length ?? UNKNOWN_WIDTH) + SPACING;

/** Width of a text in game pixels. */
export function measure(text, scale = 1, face = 'heavy') {
    const glyphs = FACES[face];
    const width = [...text].reduce((sum, char) => sum + advance(glyphs, char), 0);
    return Math.max(0, width - SPACING) * scale;
}

/** A colour mixed toward another, `share` of the way. */
export function mix(hex, toward, share) {
    const channel = (color, i) => Number.parseInt(color.slice(1 + i * 2, 3 + i * 2), 16);
    const parts = [0, 1, 2].map((i) => Math.round(channel(hex, i) + (channel(toward, i) - channel(hex, i)) * share));
    return `#${parts.map((part) => part.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * The two pixel typefaces. Heavy is for titles, numbers and buttons: lit from
 * above (a light top, a darker foot) inside a dark outline with a drop under
 * it, so it reads over anything. Thin is for small labels and lines, with a
 * one-pixel shadow, or the outline when it sits over the play.
 * Each letter is painted once per colour and size.
 */
export class Font {
    #letters = new Map();

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {string} text capitals; in the thin face x is a times sign, ^ and v arrows, * a star
     * @param {number} x
     * @param {number} y top of the letters
     * @param {{color?: string, align?: 'left'|'center'|'right', scale?: number, face?: 'heavy'|'thin', outline?: boolean}} [style]
     */
    draw(ctx, text, x, y, { color = C.white, align = 'left', scale = 1, face = 'heavy', outline = face === 'heavy' } = {}) {
        const glyphs = FACES[face];
        const shift = { left: 0, center: 0.5, right: 1 }[align];
        let left = Math.round(x - measure(text, scale, face) * shift);
        const top = Math.round(y);
        for (const char of text) {
            if (glyphs[char]) {
                const letter = this.#letter({ face, char, color, scale, outline });
                ctx.drawImage(letter, left - 1, top - 1);
            }
            left += advance(glyphs, char) * scale;
        }
    }

    measure(text, scale = 1, face = 'heavy') {
        return measure(text, scale, face);
    }

    #letter(style) {
        const key = `${style.face}|${style.char}|${style.color}|${style.scale}|${style.outline}`;
        if (!this.#letters.has(key)) this.#letters.set(key, paintLetter(FACES[style.face][style.char], style));
        return this.#letters.get(key);
    }
}

/** Which pixels of a letter are ink, at its scale. */
function inkOf(rows, scale) {
    const w = rows[0].length * scale;
    const h = rows.length * scale;
    const ink = (x, y) => x >= 0 && y >= 0 && x < w && y < h && rows[Math.floor(y / scale)][Math.floor(x / scale)] === '#';
    return { w, h, ink };
}

/**
 * One letter on a canvas one pixel bigger all round (and two below), so the
 * outline and the drop fit: the letter's top left is at (1, 1).
 */
function paintLetter(rows, { face, color, scale, outline }) {
    const { w, h, ink } = inkOf(rows, scale);
    const canvas = makeCanvas(w + 2, h + 3);
    const ctx = canvas.getContext('2d');
    const shades = rowShades(color, face, h);
    for (let y = -1; y <= h + 1; y++) {
        for (let x = -1; x <= w; x++) {
            const paint = inkColor(ink, x, y, outline, shades);
            if (!paint) continue;
            ctx.fillStyle = paint;
            ctx.fillRect(x + 1, y + 1, 1, 1);
        }
    }
    return canvas;
}

/** The colour of each row of ink: the heavy face is lit at the top and darker at the foot. */
function rowShades(color, face, h) {
    const light = mix(color, '#ffffff', 0.45);
    const dark = mix(color, C.ink, 0.3);
    return Array.from({ length: h }, (_, y) => {
        const share = h > 1 ? y / (h - 1) : 0.5;
        if (face !== 'heavy') return color;
        if (share < 0.22) return light;
        return share > 0.8 ? dark : color;
    });
}

/** What goes at a pixel of a letter's canvas: its ink, its dark edge, or nothing. */
function inkColor(ink, x, y, outline, shades) {
    if (ink(x, y)) return shades[y];
    return edge(ink, x, y, outline) ? C.ink : null;
}

/** Whether an empty pixel is part of the dark edge: the outline round the ink, or just the drop under it. */
function edge(ink, x, y, outline) {
    if (outline) {
        return ink(x - 1, y) || ink(x + 1, y) || ink(x, y - 1) || ink(x, y + 1) || ink(x, y - 2) || ink(x - 1, y - 1);
    }
    return ink(x, y - 1);
}
