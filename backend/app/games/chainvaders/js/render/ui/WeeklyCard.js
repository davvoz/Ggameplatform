import { C } from '../../config/Palette.js';

/** Said with the same words as the platform's own page, so that it is clear which ranking it is. */
export const WEEKLY = 'WEEKLY LEADERBOARD';

export const GOLD_LOOK = { fill: '#d9801a', edge: '#8a430f', text: C.white };
const PLATE = { fill: C.red, edge: '#a3123c' };
/** the line of news is darker, for its golden words to stand out */
const SLOT = '#4d210c';
const SIDE = 4;
const RIBBON_H = 12;
const NOTE_H = 13;
const BOTTOM = 5;
const LETTER_H = 7;

/** Height of the card around a plate of a certain height. */
export const weeklyHeight = (plateH, hasNote) => RIBBON_H + plateH + (hasNote ? NOTE_H : 0) + BOTTOM;

/**
 * What is written on a golden card: the ranking on top, a red plate with the
 * mode to play and, where there is room, a line with news of the ranking.
 */
export class WeeklyCard {
    #ui;

    /** @param {import('./Ui.js').Ui} ui */
    constructor(ui) {
        this.#ui = ui;
    }

    /** The face of a button. @param {{title: string, label: string, icon?: HTMLCanvasElement, note?: string}} words */
    face({ title, label, icon, note }) {
        const ui = this.#ui;
        return (ctx, { x, y, w, h }) => {
            const middle = x + w / 2;
            ui.text(ctx, title, middle, y + 3);
            const plate = { x: x + SIDE, y: y + RIBBON_H, w: w - SIDE * 2, h: h - weeklyHeight(0, Boolean(note)) };
            ui.panel(ctx, plate, PLATE);
            ui.label(ctx, { label, icon, w: plate.w }, { x: plate.x, y: plate.y + Math.floor((plate.h - LETTER_H) / 2) - 1, color: C.white });
            if (note) this.#news(ctx, { x, y: y + h - NOTE_H - 3, w }, note);
        };
    }

    /** The face of a button with only the news of the ranking. */
    newsFace(note) {
        return (ctx, box) => {
            this.#ui.text(ctx, WEEKLY, box.x + box.w / 2, box.y + 4);
            this.#news(ctx, { ...box, y: box.y + 13 }, note);
        };
    }

    /** The same, where there is nothing to press. */
    news(ctx, box, note) {
        this.#ui.panel(ctx, box, GOLD_LOOK);
        this.newsFace(note)(ctx, box);
    }

    #news(ctx, { x, y, w }, note) {
        ctx.fillStyle = SLOT;
        ctx.fillRect(Math.round(x) + 2, Math.round(y), w - 4, NOTE_H - 2);
        this.#ui.text(ctx, note, x + w / 2, y + 2, { color: C.gold });
    }
}
