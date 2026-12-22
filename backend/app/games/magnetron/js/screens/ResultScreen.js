import { MISSIONS } from '../config/Mission.js';
import { BAND_COLORS, C } from '../config/Palette.js';
import { DT, VIEW_H } from '../config/Tuning.js';
import { mix } from '../render/Font.js';
import { HEADER, badge, button, inside, titled } from '../render/ui.js';

const COUNT_TIME = 1.2;
const PANEL = { w: 236, h: 152 };
const ROUTE_TOP = 67;
const ROUTE_GAP = 5;
const STATS_TOP = 81;
const ROW = 11;
const BUTTON = { h: 18, gap: 6, side: 12 };
/** seconds each piece of news stays, when there are two */
const NEWS_TURN = 1.5;

const clockText = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/**
 * @typedef {Object} Result what the run's mode sends (see modes.js)
 * @property {'survivor' | 'mission'} mode
 * @property {number} [mission] the mission's number
 * @property {Object} again the play screen's params for the same run
 * @property {number} score
 * @property {number} time
 * @property {number} stages
 * @property {{short: string, band: string, sky: number, goal: boolean, checkpoint: boolean}[]} path
 * @property {boolean} won
 * @property {number} kills
 * @property {number} chain
 * @property {number} combo
 * @property {number} best
 * @property {boolean} isNew
 * @property {number | null} [unlocked] the mission this run opened
 */

/** The title of the panel: how the run ended. */
function heading({ mode, mission, won }) {
    if (won) return { text: `MISSION ${mission} CLEAR`, color: C.gold };
    return { text: mode === 'survivor' ? 'RUN OVER' : 'SHIP LOST', color: C.red };
}

/** What can be done next: again, on to the next mission, the ranking, back. */
function choices({ mode, mission, won }) {
    if (mode === 'survivor') {
        return [{ id: 'again', label: 'RETRY', main: true }, { id: 'ranking', label: 'RANKING' }, { id: 'title', label: 'MENU' }];
    }
    const next = won && MISSIONS[mission] ? [{ id: 'next', label: 'NEXT >', main: true }] : [];
    return [{ id: 'again', label: 'RETRY', main: next.length === 0 }, ...next, { id: 'missions', label: 'MISSIONS' }];
}

/**
 * After a run: won or lost, the score counts up, then the record (and a
 * mission opened), the stages the run flew through, and the numbers behind
 * it. Below, what to do next: for SURVIVOR the ranking is one tap away.
 */
export class ResultScreen {
    #app;
    /** @type {Result} */
    #result;
    #choices;
    #focus = 0;
    #clock = 0;
    #shown = 0;
    #cheered = false;

    /** @param {Result} result */
    constructor(app, result) {
        this.#app = app;
        this.#result = result;
        this.#choices = choices(result);
        this.#focus = Math.max(0, this.#choices.findIndex(({ main }) => main));
    }

    #box() {
        const w = Math.min(PANEL.w, this.#app.view.w - 8);
        return { x: Math.round((this.#app.view.w - w) / 2), y: Math.round((VIEW_H - PANEL.h) / 2) - 1, w, h: PANEL.h };
    }

    #buttons() {
        const box = this.#box();
        const count = this.#choices.length;
        const w = Math.floor((box.w - BUTTON.side * 2 - BUTTON.gap * (count - 1)) / count);
        const y = box.y + box.h - 24;
        return this.#choices.map((_, i) => ({ x: box.x + BUTTON.side + i * (w + BUTTON.gap), y, w, h: BUTTON.h }));
    }

    get #counted() {
        return this.#clock >= COUNT_TIME;
    }

    tick() {
        this.#clock += DT;
        this.#app.effects.update(DT);
        const target = Math.round(this.#result.score * Math.min(1, this.#clock / COUNT_TIME));
        if (target !== this.#shown && Math.floor(this.#clock * 30) % 2 === 0) this.#app.sfx.play('tick');
        this.#shown = target;
        if (this.#counted && !this.#cheered) this.#cheer();
    }

    #cheer() {
        this.#cheered = true;
        const { isNew, score, unlocked } = this.#result;
        if ((!isNew || score === 0) && !unlocked) return;
        const box = this.#box();
        this.#app.sfx.play('best');
        this.#app.effects.burst({ x: box.x + box.w / 2, y: box.y + 36, count: 40, colors: [C.gold, C.field, C.white], speed: 110, life: 0.8 });
    }

    draw(ctx) {
        const { view, backdrop, font, effects } = this.#app;
        backdrop.draw(ctx, view.w, this.#clock * 0.3, this.#result.path.at(-1).sky);
        const box = this.#box();
        const title = heading(this.#result);
        titled(ctx, font, box, title.text, { color: title.color, edge: title.color === C.gold ? C.gold : C.panelEdge });
        const middle = box.x + box.w / 2;
        font.draw(ctx, 'SCORE', middle, box.y + HEADER + 5, { color: C.grey, align: 'center', face: 'thin' });
        font.draw(ctx, String(this.#shown), middle, box.y + HEADER + 13, { color: C.white, align: 'center', scale: 3 });
        if (this.#counted) this.#record(ctx, middle, box.y + HEADER + 40);
        this.#route(ctx, box);
        this.#stats(ctx, box);
        this.#buttons().forEach((place, i) => this.#button(ctx, place, i));
        effects.draw(ctx, font, view.w);
    }

    #button(ctx, place, i) {
        const { label, main } = this.#choices[i];
        const focused = i === this.#focus;
        const style = main
            ? { color: C.fieldDim, edge: focused ? C.white : C.field, pulse: this.#counted ? this.#clock : 0 }
            : { edge: focused ? C.white : C.panelEdge };
        button(ctx, this.#app.font, place, { label, face: 'thin', ...style });
    }

    /** A mission opened, a new best, or the best to beat; the first two take turns. */
    #record(ctx, middle, y) {
        const { font, sprites } = this.#app;
        const { isNew, best, score, unlocked } = this.#result;
        const news = [unlocked && `MISSION ${unlocked} UNLOCKED!`, isNew && score > 0 && 'NEW BEST!'].filter(Boolean);
        if (news.length > 0) {
            const text = news[Math.floor(this.#clock / NEWS_TURN) % news.length];
            if (Math.floor(this.#clock * 4) % 4 !== 0) badge(ctx, font, { x: middle, y: y - 3 }, text, { color: C.gold, align: 'center' });
            return;
        }
        const text = `BEST ${best}`;
        ctx.drawImage(sprites.icons.trophy, Math.round(middle - font.measure(text, 1, 'thin') / 2 - 5), y);
        font.draw(ctx, text, middle + 4, y, { color: C.grey, align: 'center', face: 'thin' });
    }

    /** The stages flown, in a row of tags in the colour of their altitude; the last ones if they do not all fit. */
    #route(ctx, box) {
        const { font } = this.#app;
        const { path, won } = this.#result;
        const width = ({ short }) => font.measure(short, 1, 'thin') + 6;
        const shown = [...path];
        const span = () => shown.reduce((sum, stop) => sum + width(stop) + ROUTE_GAP, -ROUTE_GAP);
        while (shown.length > 1 && span() > box.w - 24) shown.shift();
        let x = Math.round(box.x + (box.w - span()) / 2);
        const y = box.y + ROUTE_TOP;
        ctx.fillStyle = C.dim;
        ctx.fillRect(x, y + 4, span(), 1);
        shown.forEach((stop, i) => {
            const last = i === shown.length - 1;
            let color = stop.goal || stop.checkpoint ? C.gold : BAND_COLORS[stop.band];
            if (last && !won) color = C.red;
            x += badge(ctx, font, { x, y }, stop.short, { color }) + ROUTE_GAP;
        });
    }

    /** The numbers of the run, in a table of two columns on striped rows. */
    #stats(ctx, box) {
        const { font } = this.#app;
        const { time, stages, kills, chain, combo, mode } = this.#result;
        const rows = [
            ['TIME', clockText(time)], [mode === 'survivor' ? 'STAGES' : 'SECTORS', String(stages)], ['KILLS', String(kills)],
            ['BEST CHAIN', `x${chain}`], ['BEST COMBO', String(combo)],
        ];
        const left = box.x + 10;
        const w = box.w - 20;
        const half = Math.floor(w / 2);
        for (let row = 0; row < 3; row++) {
            ctx.fillStyle = mix(C.panel, row % 2 ? C.ink : '#ffffff', row % 2 ? 0.35 : 0.04);
            ctx.fillRect(left, box.y + STATS_TOP + row * ROW, w, ROW);
        }
        ctx.fillStyle = mix(C.panel, C.panelEdge, 0.5);
        ctx.fillRect(left + half, box.y + STATS_TOP, 1, ROW * 3);
        rows.forEach(([label, value], i) => {
            const x = left + (i < 3 ? 0 : half) + 4;
            const y = box.y + STATS_TOP + (i % 3) * ROW + 3;
            font.draw(ctx, label, x, y, { color: C.grey, face: 'thin' });
            font.draw(ctx, value, x + half - 9, y, { color: C.white, align: 'right', face: 'thin' });
        });
    }

    down(point) {
        if (!this.#counted) {
            this.#clock = COUNT_TIME;
            return;
        }
        const i = this.#buttons().findIndex((place) => inside(point, place));
        if (i >= 0) this.#choose(this.#choices[i].id);
    }

    key(action) {
        if (action === 'left' || action === 'right') this.#walk(action === 'left' ? -1 : 1);
        else if (action === 'confirm' || action === 'fire') this.#choose(this.#choices[this.#focus].id);
        else if (action === 'retry') this.#choose('again');
        else if (action === 'back') this.#choose(this.#result.mode === 'survivor' ? 'title' : 'missions');
    }

    #walk(by) {
        const count = this.#choices.length;
        this.#focus = (this.#focus + by + count) % count;
        this.#app.sfx.play('click');
    }

    #choose(id) {
        const { go, sfx } = this.#app;
        const { again, mission } = this.#result;
        sfx.play('click');
        if (id === 'again') go('play', again);
        else if (id === 'next') go('play', { mission: mission + 1 });
        else if (id === 'missions') go('missions', { mission });
        else go(id);
    }
}
