import { MISSIONS } from '../config/Mission.js';
import { BAND_COLORS, C } from '../config/Palette.js';
import { DT, VIEW_H } from '../config/Tuning.js';
import { mix } from '../render/Font.js';
import { badge, button, chamfer, inside, panel } from '../render/ui.js';
import { bandById } from '../sim/Sectors.js';

const BACK = { x: 4, y: 3, w: 46, h: 15 };
const TOP = 22;
const CARD = { maxW: 190, side: 60, gap: 10, h: 118, picture: 62, strip: 15 };
const DOTS_Y = TOP + CARD.h + 5;
/** how fast the cards follow the one picked, a share of the way each tick */
const SLIDE = 0.2;
/** a finger that goes this far sideways turns the page */
const SWIPE = 18;
const DOT = 5;
/** how dark the sky behind a map is, and a locked map over it */
const VEIL = { sky: 0.45, locked: 0.7 };

/** the altitude whose sky a mission's card shows: its second row, the one most of its sectors fly */
const skyOf = (mission) => bandById(mission.bands[1]);

/**
 * The missions, one card next to the other: each with its map, its name,
 * whether it was won and the best score of a run on it. A mission opens when
 * the one before it is won. Left and right, a swipe, or a tap on a card at
 * the side picks another; a tap on the card in the middle flies it.
 */
export class MissionsScreen {
    #app;
    #index;
    /** where the cards are now: it runs after the index */
    #scroll;
    #clock = 0;
    /** where the finger came down, for a swipe */
    #from = null;

    /** @param {{mission?: number}} [params] the mission to show first */
    constructor(app, { mission = 1 } = {}) {
        this.#app = app;
        this.#index = Math.min(MISSIONS.length, Math.max(1, mission)) - 1;
        this.#scroll = this.#index;
    }

    tick() {
        this.#clock += DT;
        this.#scroll += (this.#index - this.#scroll) * SLIDE;
    }

    /** The place of a card, some steps away from the middle one. */
    #card(step) {
        const { w } = this.#app.view;
        const cardW = Math.min(CARD.maxW, w - CARD.side);
        return { x: Math.round((w - cardW) / 2 + step * (cardW + CARD.gap)), y: TOP, w: cardW, h: CARD.h };
    }

    draw(ctx) {
        const { view, backdrop, font } = this.#app;
        const mission = MISSIONS[this.#index];
        backdrop.draw(ctx, view.w, this.#clock * 0.4, skyOf(mission).sky);
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = C.ink;
        ctx.fillRect(0, 0, view.w, VIEW_H);
        ctx.globalAlpha = 1;
        font.draw(ctx, 'MISSIONS', Math.round(view.w / 2), 5, { color: C.gold, align: 'center' });
        button(ctx, font, BACK, { label: '< BACK', face: 'thin' });
        MISSIONS.forEach((one, i) => {
            const box = this.#card(i - this.#scroll);
            if (box.x >= view.w || box.x + box.w <= 0) return;
            this.#drawCard(ctx, one, box);
            if (i !== this.#index) shade(ctx, box);
        });
        this.#dots(ctx);
        font.draw(ctx, '< >  CHOOSE    SPACE  FLY', Math.round(view.w / 2), 151, { color: C.dim, align: 'center', face: 'thin' });
    }

    #drawCard(ctx, mission, box) {
        const { font, career } = this.#app;
        const open = career.isOpen(mission.number);
        const color = open ? BAND_COLORS[skyOf(mission).id] : C.grey;
        panel(ctx, box, { edge: open && mission === MISSIONS[this.#index] ? color : C.panelEdge });
        const picture = { x: box.x + 3, y: box.y + 3, w: box.w - 6, h: CARD.picture };
        this.#picture(ctx, mission, picture, open);
        const middle = box.x + Math.round(box.w / 2);
        font.draw(ctx, `MISSION ${mission.number}`, middle, picture.y + picture.h + 4, { color: open ? C.white : C.grey, align: 'center' });
        font.draw(ctx, mission.label, middle, picture.y + picture.h + 14, { color, align: 'center', face: 'thin' });
        this.#status(ctx, mission, { middle, y: picture.y + picture.h + 23 }, open);
        const strip = { x: box.x + 6, y: box.y + box.h - CARD.strip - 5, w: box.w - 12, h: CARD.strip };
        const pulse = open && mission === MISSIONS[this.#index] ? this.#clock : 0;
        if (open) button(ctx, font, strip, { label: 'FLY >', color: C.fieldDim, edge: C.field, pulse, face: 'thin' });
        else button(ctx, font, strip, { label: 'LOCKED', ink: C.grey, face: 'thin' });
    }

    /** The mission's map on its sky; dimmed and barred while it is locked. */
    #picture(ctx, mission, box, open) {
        const { backdrop, sectorMap, view } = this.#app;
        ctx.save();
        ctx.beginPath();
        ctx.rect(box.x, box.y, box.w, box.h);
        ctx.clip();
        backdrop.draw(ctx, view.w, this.#clock * 0.4 + mission.number * 7, skyOf(mission).sky);
        veil(ctx, box, VEIL.sky);
        sectorMap.draw(ctx, { x: box.x + 2, y: box.y + 1, w: box.w - 4, h: box.h - 2 }, { mission, path: [mission.start], clock: this.#clock });
        if (!open) veil(ctx, box, VEIL.locked);
        ctx.restore();
        if (!open) lock(ctx, this.#app.font, box);
    }

    /** Won or not, and the best score; or what opens it. */
    #status(ctx, mission, { middle, y }, open) {
        const { font, career } = this.#app;
        const { number } = mission;
        if (!open) {
            font.draw(ctx, `CLEAR MISSION ${number - 1} TO OPEN`, middle, y + 2, { color: C.grey, align: 'center', face: 'thin' });
            return;
        }
        const best = career.best(number);
        const record = best > 0 ? `BEST ${best}` : 'NOT FLOWN YET';
        if (!career.won(number)) {
            font.draw(ctx, record, middle, y + 2, { color: C.grey, align: 'center', face: 'thin' });
            return;
        }
        const tag = 'CLEARED';
        const span = font.measure(tag, 1, 'thin') + 6 + 5 + font.measure(record, 1, 'thin');
        const left = Math.round(middle - span / 2);
        const w = badge(ctx, font, { x: left, y }, tag, { color: C.gold });
        font.draw(ctx, record, left + w + 5, y + 2, { color: C.gold, face: 'thin' });
    }

    #dots(ctx) {
        const left = Math.round(this.#app.view.w / 2 - (MISSIONS.length * DOT * 2 - DOT) / 2);
        MISSIONS.forEach((mission, i) => {
            ctx.fillStyle = i === this.#index ? BAND_COLORS[skyOf(mission).id] : C.metal;
            ctx.fillRect(left + i * DOT * 2, DOTS_Y, DOT, 2);
        });
    }

    down(point) {
        this.#from = point;
    }

    /** A swipe turns the page; a tap on a card at the side picks it, on the middle one flies it. */
    up(point) {
        const from = this.#from;
        this.#from = null;
        if (!from) return;
        const travel = point.x - from.x;
        if (Math.abs(travel) > SWIPE) {
            this.#browse(travel > 0 ? -1 : 1);
            return;
        }
        if (inside(point, BACK)) this.#back();
        else this.#tap(point);
    }

    #tap(point) {
        const middle = this.#card(0);
        if (inside(point, middle)) this.#fly();
        else if (point.y >= middle.y && point.y < middle.y + middle.h) this.#browse(point.x < middle.x ? -1 : 1);
    }

    key(action) {
        if (action === 'left' || action === 'right') this.#browse(action === 'left' ? -1 : 1);
        else if (action === 'confirm' || action === 'fire') this.#fly();
        else if (action === 'back') this.#back();
    }

    #browse(step) {
        const next = this.#index + step;
        if (next < 0 || next >= MISSIONS.length) return;
        this.#index = next;
        this.#app.sfx.play('click');
    }

    #fly() {
        const { career, sfx, go } = this.#app;
        const { number } = MISSIONS[this.#index];
        if (!career.isOpen(number)) {
            sfx.play('deny');
            return;
        }
        sfx.play('go');
        go('play', { mission: number });
    }

    #back() {
        this.#app.sfx.play('click');
        this.#app.go('title');
    }
}

function veil(ctx, { x, y, w, h }, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = C.ink;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 1;
}

function shade(ctx, { x, y, w, h }) {
    ctx.globalAlpha = 0.55;
    chamfer(ctx, { x, y, w, h }, C.ink);
    ctx.globalAlpha = 1;
}

/** A padlock over a locked mission's picture. */
function lock(ctx, font, box) {
    const x = Math.round(box.x + box.w / 2);
    const y = Math.round(box.y + box.h / 2);
    ctx.fillStyle = C.grey;
    ctx.fillRect(x - 4, y - 9, 8, 1);
    ctx.fillRect(x - 5, y - 8, 1, 5);
    ctx.fillRect(x + 4, y - 8, 1, 5);
    chamfer(ctx, { x: x - 7, y: y - 3, w: 14, h: 10 }, C.grey, 1);
    ctx.fillStyle = mix(C.grey, C.ink, 0.6);
    ctx.fillRect(x - 1, y, 2, 4);
    font.draw(ctx, 'LOCKED', x, y + 11, { color: C.grey, align: 'center', face: 'thin' });
}
