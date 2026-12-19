import { C } from '../config/Palette.js';
import { LEVELS_PER_WORLD, MAX_STARS, WORLDS, isReady } from '../config/Worlds.js';
import { MenuScreen } from './Screen.js';
import { backButton } from './backButton.js';

const CARD = { narrow: 108, wide: 126, gap: 8, maxH: 190, text: 47 };
const WIDE = 220;
const HEADER = 27;
const FOOTER = 38;
const SLIDE = 0.16;
/** the cards wait for the wipe to open before they move */
const WIPE_ROOM = 20;
/** a finger that goes this far sideways turns the page */
const SWIPE = 18;
const DOT = 5;
const PANEL = { fill: '#1f1a42', edge: '#100e24' };
const CLOSED = { fill: '#2c2750', edge: '#1b1738' };

/** The five worlds, one card next to the other. */
export class WorldsScreen extends MenuScreen {
    #index = 0;
    /** where the cards are now: it runs after the index */
    #scroll = 0;

    enter() {
        this.#index = this.params.world ?? this.app.career.currentWorld;
        this.#scroll = this.params.from ?? this.#index;
        this.menu.setFocus('enter');
        this.app.renderer.clear(WORLDS[this.#index].theme);
    }

    tick() {
        super.tick();
        if (this.age > WIPE_ROOM) this.#scroll += (this.#index - this.#scroll) * SLIDE;
    }

    layout() {
        return [{ id: 'enter', custom: true, ...this.#card(0) }, backButton(this.app.layout.h)];
    }

    /** The place of a card, some steps away from the middle. */
    #card(step) {
        const { w, h } = this.app.layout;
        const cardW = w < WIDE ? CARD.narrow : CARD.wide;
        const room = h - HEADER - FOOTER;
        const cardH = Math.min(CARD.maxH, room);
        const x = Math.round((w - cardW) / 2 + step * (cardW + CARD.gap));
        return { x, y: Math.round(HEADER + (room - cardH) / 2), w: cardW, h: cardH };
    }

    scene(ctx) {
        const { ui, career, layout } = this.app;
        ui.header(ctx, 'WORLDS');
        WORLDS.forEach((world, i) => {
            const box = this.#card(i - this.#scroll);
            if (box.x >= layout.w || box.x + box.w <= 0) return;
            this.#drawCard(ctx, i, box);
            if (i === this.#index) this.#frame(ctx, world, box);
            else dim(ctx, box);
        });
        this.#dots(ctx);
        const total = `${career.totalStars}/${career.maxStars}`;
        ui.starCount(ctx, total, layout.w - ui.starCountWidth(total) - 5, layout.h - 16);
    }

    #drawCard(ctx, index, box) {
        const { ui, career, worldCard } = this.app;
        const world = WORLDS[index];
        const { x, y, w, h } = box;
        const open = career.isWorldOpen(index);
        ui.panel(ctx, box, PANEL);
        const picture = { x: x + 3, y: y + 3, w: w - 6, h: h - CARD.text - 3 };
        worldCard.draw(ctx, world, picture, this.age + index * 40);
        if (!open) worldCard.lock(ctx, picture);

        const line = { x: x + w / 2, y: y + h - CARD.text + 5 };
        ui.text(ctx, world.name, line.x, line.y, { color: open ? world.accent : C.grey });
        if (open) {
            const stars = `${career.worldStars(index)}/${LEVELS_PER_WORLD * MAX_STARS}`;
            ui.starCount(ctx, stars, line.x - ui.starCountWidth(stars) / 2, line.y + 12);
        } else {
            ui.text(ctx, isReady(index) ? `BEAT WORLD ${index}` : 'COMING SOON', line.x, line.y + 12, { color: C.grey });
        }
        const strip = { x: x + 5, y: y + h - 20, w: w - 10, h: 15 };
        ui.panel(ctx, strip, open ? { fill: world.shade, edge: PANEL.edge } : CLOSED);
        ui.text(ctx, open ? 'ENTER' : 'LOCKED', line.x, strip.y + 3, { color: open ? C.white : C.grey });
    }

    #frame(ctx, { accent }, box) {
        const focused = !this.menu.showFocus || this.menu.focus === 'enter';
        this.app.ui.corners(ctx, box, { gap: this.age % 40 < 20 ? 2 : 3, color: focused ? accent : C.steelDark, size: 8 });
    }

    #dots(ctx) {
        const { y, h } = this.#card(0);
        const left = Math.round(this.app.layout.w / 2 - (WORLDS.length * DOT * 2 - DOT) / 2);
        WORLDS.forEach(({ accent }, i) => {
            ctx.fillStyle = i === this.#index ? accent : '#3a3466';
            ctx.fillRect(left + i * DOT * 2, y + h + 7, DOT, 3);
        });
    }

    #browse(step) {
        const next = this.#index + step;
        if (next < 0 || next >= WORLDS.length) return;
        this.#index = next;
        this.menu.setFocus('enter');
        this.app.renderer.clear(WORLDS[next].theme);
        this.app.audio.play('move');
    }

    /** A swipe, or a press on the cards at the sides, turns the page. */
    press(point) {
        const { travel = 0 } = point;
        const card = this.#card(0);
        const beside = point.y >= card.y && point.y < card.y + card.h;
        if (Math.abs(travel) > SWIPE) this.#browse(travel > 0 ? -1 : 1);
        else if (beside && point.x < card.x) this.#browse(-1);
        else if (beside && point.x >= card.x + card.w) this.#browse(1);
        else super.press(point);
    }

    key(action) {
        if (action === 'left' || action === 'right') this.#browse(action === 'left' ? -1 : 1);
        else super.key(action);
    }

    action(id) {
        if (id === 'back') this.back();
        else if (this.app.career.isWorldOpen(this.#index)) this.app.show('map', { world: this.#index });
        else this.app.audio.play('deny');
    }

    back() {
        this.app.show('title');
    }
}

function dim(ctx, { x, y, w, h }) {
    ctx.fillStyle = 'rgba(11, 10, 26, 0.6)';
    ctx.fillRect(x, y, w, h);
}
