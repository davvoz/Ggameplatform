import { C, RAINBOW } from '../../config/Palette.js';

const FALL = { ticks: 8, from: 90 };
const BOUNCE = { ticks: 10, height: 6 };
const LETTER_DELAY = 2;
const FLASH_TICKS = 14;
const EDGE = 4;

/**
 * Big words whose letters fall one by one, bounce and then float.
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('../ui/Ui.js').Ui} ui
 * @param {string} text
 * @param {{x: number, y: number, age: number, room: number, color?: string | null}} look x: the middle; room: the
 *     width there is; without a colour each letter has its own
 */
export function slam(ctx, ui, text, { x, y, age, room, color = null }) {
    const scale = [3, 2, 1].find((each) => ui.measure(text, each) <= room - EDGE) ?? 1;
    let left = Math.round(x - ui.measure(text, scale) / 2);
    [...text].forEach((char, i) => {
        const own = age - i * LETTER_DELAY;
        const isWhite = own < FLASH_TICKS && own % 4 < 2;
        if (own > 0) {
            ui.text(ctx, char, left, Math.round(y + lift(own)), {
                scale, align: 'left', color: isWhite ? C.white : color ?? RAINBOW[i % RAINBOW.length],
            });
        }
        left += ui.measure(char, scale) + scale;
    });
}

function lift(age) {
    if (age < FALL.ticks) return -FALL.from * (1 - (age / FALL.ticks) ** 2);
    const rest = age - FALL.ticks;
    if (rest < BOUNCE.ticks) return -Math.sin((rest / BOUNCE.ticks) * Math.PI) * BOUNCE.height;
    return Math.sin((rest - BOUNCE.ticks) / 12) * 2;
}
