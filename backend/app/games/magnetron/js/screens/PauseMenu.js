import { C } from '../config/Palette.js';
import { VIEW_H } from '../config/Tuning.js';
import { mix } from '../render/Font.js';
import { HEADER, button, inside, titled } from '../render/ui.js';

/** what the menu always offers, the map when there is one; the run's own exits follow (see modes.js) */
const RESUME = { id: 'resume', label: 'RESUME' };
const MAP = { id: 'map', label: 'MAP' };
const OPTIONS = { id: 'options', label: 'OPTIONS' };
const BUTTON = { w: 112, h: 17, gap: 4 };
const HEAD = 37;

/**
 * The run stands still under a menu: go on, look at the map, change the
 * options, or one of the run's exits (start over, leave, end it). The exits
 * ask "sure?" before they throw the run away. Taps pick a button; on keys
 * the arrows walk, Space or Enter picks, Escape or P goes back to the run.
 * Where the pause button was, the full screen button (not on phones), as in
 * the menus of Chainvaders.
 */
export class PauseMenu {
    #app;
    #actions;
    #lines;
    #items;
    #leave;
    #focus = 0;
    /** @type {string | null} the item that asked "sure?" and waits for a second press */
    #asking = null;

    /**
     * @param {string[]} lines a few words on where the run is
     * @param {{resume: () => void, map: (() => void) | null, options: () => void}} actions map: null without a map
     * @param {{exits: {id: string, label: string, sure: string}[], leave: (id: string) => void}} run what else the run offers
     */
    constructor(app, lines, actions, { exits, leave }) {
        this.#app = app;
        this.#lines = lines;
        this.#actions = actions;
        this.#items = [RESUME, ...(actions.map ? [MAP] : []), OPTIONS, ...exits];
        this.#leave = leave;
    }

    tick() {}

    #box() {
        const h = HEAD + this.#items.length * (BUTTON.h + BUTTON.gap) + 6;
        const w = BUTTON.w + 24;
        return { x: Math.round((this.#app.view.w - w) / 2), y: Math.round((VIEW_H - h) / 2), w, h };
    }

    #buttons() {
        const box = this.#box();
        return this.#items.map((_, i) => ({ x: box.x + 12, y: box.y + HEAD + i * (BUTTON.h + BUTTON.gap), w: BUTTON.w, h: BUTTON.h }));
    }

    draw(ctx, clock) {
        const { font, view } = this.#app;
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = C.ink;
        ctx.fillRect(0, 0, view.w, VIEW_H);
        ctx.globalAlpha = 1;
        const box = this.#box();
        titled(ctx, font, box, 'PAUSED');
        const middle = box.x + box.w / 2;
        this.#lines.forEach((line, i) => font.draw(ctx, line, middle, box.y + HEADER + 5 + i * 7, { color: C.grey, align: 'center', face: 'thin' }));
        this.#buttons().forEach((place, i) => this.#button(ctx, place, i, clock));
        const corner = this.#corner();
        if (corner) button(ctx, font, corner, { icon: this.#app.sprites.icons.fullscreen });
    }

    /** null on phones, where it is not offered */
    #corner() {
        const { fullscreen, hud, view } = this.#app;
        return fullscreen.offered ? hud.menuButton(view.w) : null;
    }

    #button(ctx, place, i, clock) {
        const item = this.#items[i];
        const asking = this.#asking === item.id;
        const focused = i === this.#focus;
        let style = { label: item.label, face: 'thin', edge: focused ? C.white : C.panelEdge };
        if (asking) style = { ...style, label: item.sure, color: mix(C.red, C.ink, 0.6), edge: C.red, pulse: clock };
        else if (i === 0) style = { ...style, color: C.fieldDim, edge: focused ? C.white : C.field };
        button(ctx, this.#app.font, place, style);
    }

    down(point) {
        const corner = this.#corner();
        if (corner && inside(point, corner)) {
            this.#app.fullscreen.toggle();
            return;
        }
        const i = this.#buttons().findIndex((place) => inside(point, place));
        if (i < 0) return;
        this.#focus = i;
        this.#choose(i);
    }

    key(action) {
        if (action === 'back' || action === 'pause') this.#run('resume');
        else if (action === 'confirm' || action === 'fire') this.#choose(this.#focus);
        else if (action === 'up' || action === 'down') this.#walk(action === 'up' ? -1 : 1);
    }

    #walk(by) {
        this.#focus = (this.#focus + by + this.#items.length) % this.#items.length;
        this.#asking = null;
        this.#app.sfx.play('click');
    }

    #choose(i) {
        const item = this.#items[i];
        if (item.sure && this.#asking !== item.id) {
            this.#asking = item.id;
            this.#app.sfx.play('click');
            return;
        }
        this.#run(item.id);
    }

    #run(id) {
        this.#app.sfx.play('go');
        if (id in this.#actions) this.#actions[id]();
        else this.#leave(id);
    }
}
