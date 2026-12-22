import { OPTIONS } from '../config/Options.js';
import { C } from '../config/Palette.js';
import { VIEW_H } from '../config/Tuning.js';
import { mix } from '../render/Font.js';
import { HEADER, button, chamfer, inside, titled } from '../render/ui.js';

const ROW = 17;
const HEAD = HEADER + 5;
const VALUE_W = 64;
const ARROW_W = 12;
const BACK = { w: 70, h: 16 };

/**
 * The options, one row each: a tap on the left arrow goes to the choice
 * before, anywhere else on the row to the next one. On keys the arrows walk
 * up and down and change left and right; Escape, or BACK, closes it.
 * Every change is kept at once (see Settings).
 */
export class OptionsPanel {
    #app;
    #onDone;
    /** the row the keys point at: one per option, then BACK */
    #focus = 0;

    /** @param {() => void} onDone */
    constructor(app, onDone) {
        this.#app = app;
        this.#onDone = onDone;
    }

    tick() {}

    #box() {
        const w = Math.min(220, this.#app.view.w - 16);
        const h = HEAD + OPTIONS.length * ROW + BACK.h + 14;
        return { x: Math.round((this.#app.view.w - w) / 2), y: Math.round((VIEW_H - h) / 2), w, h };
    }

    #rows() {
        const box = this.#box();
        return OPTIONS.map((_, i) => ({ x: box.x + 6, y: box.y + HEAD + i * ROW, w: box.w - 12, h: ROW - 2 }));
    }

    #back() {
        const box = this.#box();
        return { x: Math.round(box.x + (box.w - BACK.w) / 2), y: box.y + box.h - BACK.h - 6, w: BACK.w, h: BACK.h };
    }

    static #value(row) {
        return { x: row.x + row.w - VALUE_W, y: row.y, w: VALUE_W, h: row.h };
    }

    draw(ctx, clock) {
        const { font, view, settings } = this.#app;
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = C.ink;
        ctx.fillRect(0, 0, view.w, VIEW_H);
        ctx.globalAlpha = 1;
        const box = this.#box();
        titled(ctx, font, box, 'OPTIONS');
        this.#rows().forEach((row, i) => {
            const { id, label } = OPTIONS[i];
            const focused = i === this.#focus;
            if (focused) chamfer(ctx, row, mix(C.field, C.ink, 0.75), 2);
            font.draw(ctx, label, row.x + 4, row.y + 5, { color: focused ? C.white : C.grey, face: 'thin' });
            const value = OptionsPanel.#value(row);
            chamfer(ctx, value, C.night, 2);
            font.draw(ctx, '<', value.x + 3, value.y + 5, { color: C.field, face: 'thin' });
            font.draw(ctx, '>', value.x + value.w - 6, value.y + 5, { color: C.field, face: 'thin' });
            font.draw(ctx, settings.name(id), value.x + value.w / 2, value.y + 5, { color: C.gold, align: 'center', face: 'thin' });
        });
        const onBack = this.#focus === OPTIONS.length;
        button(ctx, font, this.#back(), { label: 'BACK', face: 'thin', color: C.fieldDim, edge: onBack ? C.white : C.field, pulse: onBack ? clock : 0 });
    }

    down(point) {
        if (inside(point, this.#back())) {
            this.#close();
            return;
        }
        const rows = this.#rows();
        const i = rows.findIndex((row) => inside(point, row));
        if (i < 0) return;
        this.#focus = i;
        const value = OptionsPanel.#value(rows[i]);
        this.#change(point.x < value.x + ARROW_W && point.x >= value.x ? -1 : 1);
    }

    key(action) {
        const onBack = this.#focus === OPTIONS.length;
        if (action === 'back' || action === 'pause' || (onBack && (action === 'confirm' || action === 'fire'))) this.#close();
        else if (action === 'up' || action === 'down') this.#walk(action === 'up' ? -1 : 1);
        else if (onBack) return;
        else if (action === 'left') this.#change(-1);
        else if (action === 'right' || action === 'confirm' || action === 'fire') this.#change(1);
    }

    #walk(by) {
        const count = OPTIONS.length + 1;
        this.#focus = (this.#focus + by + count) % count;
        this.#app.sfx.play('click');
    }

    /** The click plays after the change, so a new volume is heard at once. */
    #change(by) {
        this.#app.settings.step(OPTIONS[this.#focus].id, by);
        this.#app.sfx.play('click');
    }

    #close() {
        this.#app.sfx.play('go');
        this.#onDone();
    }
}
