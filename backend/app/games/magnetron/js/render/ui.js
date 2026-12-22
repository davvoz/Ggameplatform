import { C } from '../config/Palette.js';
import { LETTER_HEIGHT, THIN_HEIGHT, mix } from './Font.js';

/** pixels cut off each corner of a panel */
const CUT = 2;

/** Whether a point falls in a rectangle. */
export const inside = (point, { x, y, w, h }) => point.x >= x && point.x < x + w && point.y >= y && point.y < y + h;

/** Fills a box with its corners cut off, one pixel shorter each row nearer a corner. */
export function chamfer(ctx, { x, y, w, h }, color, cut = CUT) {
    ctx.fillStyle = color;
    for (let i = 0; i < cut; i++) {
        const inset = cut - i;
        ctx.fillRect(x + inset, y + i, w - inset * 2, 1);
        ctx.fillRect(x + inset, y + h - 1 - i, w - inset * 2, 1);
    }
    ctx.fillRect(x, y + cut, w, h - cut * 2);
}

/**
 * A panel: cut corners, a one-pixel rim, a lit top edge and a dark foot
 * inside, and a drop shadow under it. Over the play it may be see-through.
 * @param {{fill?: string, edge?: string, alpha?: number}} [style]
 */
export function panel(ctx, box, { fill = C.panel, edge = C.panelEdge, alpha = 1 } = {}) {
    const { x, y, w, h } = box;
    ctx.globalAlpha = alpha;
    chamfer(ctx, { x, y: y + 2, w, h }, C.ink);
    chamfer(ctx, box, edge);
    chamfer(ctx, { x: x + 1, y: y + 1, w: w - 2, h: h - 2 }, fill, CUT - 1);
    ctx.fillStyle = mix(fill, '#ffffff', 0.1);
    ctx.fillRect(x + CUT, y + 1, w - CUT * 2, 1);
    ctx.fillStyle = mix(fill, C.ink, 0.35);
    ctx.fillRect(x + CUT, y + h - 2, w - CUT * 2, 1);
    ctx.globalAlpha = 1;
}

/**
 * A button: a panel lit from above (a lighter top half), with a centred label
 * or icon. A pulsing one breathes, to show where to tap; a pressed-in look
 * for the one the keys point at.
 */
export function button(ctx, font, box, { label = '', icon = null, color = C.panel, edge = C.panelEdge, ink = C.white, scale = 1, pulse = 0, face = 'heavy' } = {}) {
    const lift = pulse && Math.sin(pulse * 6) > 0 ? 1 : 0;
    const shown = { ...box, y: box.y - lift };
    panel(ctx, shown, { fill: color, edge });
    ctx.fillStyle = mix(color, '#ffffff', 0.12);
    ctx.fillRect(shown.x + 1, shown.y + 2, shown.w - 2, Math.floor(shown.h / 2) - 2);
    if (icon) {
        ctx.drawImage(icon, Math.round(shown.x + (shown.w - icon.width) / 2), Math.round(shown.y + (shown.h - icon.height) / 2));
    }
    if (label) {
        const height = (face === 'heavy' ? LETTER_HEIGHT : THIN_HEIGHT) * scale;
        font.draw(ctx, label, shown.x + shown.w / 2, shown.y + Math.round((shown.h - height) / 2), { color: ink, align: 'center', scale, face });
    }
}

/**
 * A bar in a dark frame: what is left of something, lit along its top row.
 * @param {{color?: string, back?: string, ticks?: number}} [style] ticks: marks that split it in equal parts
 */
export function meter(ctx, { x, y, w, h }, share, { color = C.gold, back = C.metal, ticks = 0 } = {}) {
    ctx.fillStyle = C.ink;
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = back;
    ctx.fillRect(x, y, w, h);
    const filled = Math.max(0, Math.min(w, Math.ceil(w * share)));
    ctx.fillStyle = color;
    ctx.fillRect(x, y, filled, h);
    ctx.fillStyle = mix(color, '#ffffff', 0.45);
    ctx.fillRect(x, y, filled, 1);
    ctx.fillStyle = C.ink;
    for (let i = 1; i < ticks; i++) ctx.fillRect(x + Math.round((w * i) / ticks), y, 1, h);
}

/** A see-through dark band across the screen, ruled in a colour top and bottom. */
export function band(ctx, { y, h, width }, color, alpha = 0.55) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = C.ink;
    ctx.fillRect(0, y, width, h);
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.fillRect(0, y, width, 1);
    ctx.fillRect(0, y + h - 1, width, 1);
}

/**
 * A see-through plate for what sits over the play: a dark glass, a dim rim in
 * its colour, and a short bright notch on its top left, like a display.
 */
export function plate(ctx, box, { accent = C.field, alpha = 0.62 } = {}) {
    const { x, y, w, h } = box;
    ctx.globalAlpha = alpha;
    chamfer(ctx, box, C.ink);
    ctx.globalAlpha = 1;
    const rim = mix(accent, C.ink, 0.62);
    ctx.fillStyle = rim;
    ctx.fillRect(x + CUT, y, w - CUT * 2, 1);
    ctx.fillRect(x + CUT, y + h - 1, w - CUT * 2, 1);
    ctx.fillRect(x, y + CUT, 1, h - CUT * 2);
    ctx.fillRect(x + w - 1, y + CUT, 1, h - CUT * 2);
    ctx.fillStyle = accent;
    ctx.fillRect(x + CUT, y, Math.min(10, w - CUT * 2), 1);
}

/** Corner marks just outside a box, the frame of a sight. */
export function brackets(ctx, { x, y, w, h }, color, length = 4) {
    ctx.fillStyle = color;
    for (const [left, top, dx, dy] of [[x - 2, y - 2, 1, 1], [x + w + 1, y - 2, -1, 1], [x - 2, y + h + 1, 1, -1], [x + w + 1, y + h + 1, -1, -1]]) {
        ctx.fillRect(dx > 0 ? left : left - length + 1, top, length, 1);
        ctx.fillRect(left, dy > 0 ? top : top - length + 1, 1, length);
    }
}

/** HEADER high: the title strip of a panel, darker, ruled under in its colour. */
export const HEADER = 15;

/** A panel with a title strip along its top. */
export function titled(ctx, font, box, title, { color = C.gold, edge = C.panelEdge, align = 'center' } = {}) {
    panel(ctx, box, { edge });
    const { x, y, w } = box;
    chamfer(ctx, { x: x + 1, y: y + 1, w: w - 2, h: HEADER - 1 }, mix(C.panel, C.ink, 0.45), CUT - 1);
    ctx.fillStyle = mix(color, C.ink, 0.3);
    ctx.fillRect(x + 1, y + HEADER, w - 2, 1);
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + HEADER, 12, 1);
    ctx.fillRect(x + w - 13, y + HEADER, 12, 1);
    const left = { left: x + 8, center: x + w / 2 }[align];
    font.draw(ctx, title, left, y + 4, { color, align });
}

/**
 * A small tag: a word in light ink on a deep box of its colour, rimmed in it.
 * @returns {number} its width
 */
export function badge(ctx, font, { x, y }, text, { color = C.field, align = 'left' } = {}) {
    const w = font.measure(text, 1, 'thin') + 6;
    const left = Math.round(x - { left: 0, center: w / 2, right: w }[align]);
    chamfer(ctx, { x: left, y, w, h: THIN_HEIGHT + 5 }, color, 1);
    chamfer(ctx, { x: left + 1, y: y + 1, w: w - 2, h: THIN_HEIGHT + 3 }, mix(color, C.ink, 0.62), 1);
    font.draw(ctx, text, left + 3, y + 2, { color: mix(color, '#ffffff', 0.55), face: 'thin', outline: false });
    return w;
}
