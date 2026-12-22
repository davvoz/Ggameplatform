import { C } from '../config/Palette.js';
import { DT } from '../config/Tuning.js';
import { mix } from '../render/Font.js';
import { button, inside, panel } from '../render/ui.js';

const BACK = { x: 4, y: 3, w: 46, h: 15 };
/** the least room between the words of the header */
const GAP = 6;
/** the title, whole and in short */
const TITLES = ['WEEKLY RANKING', 'RANKING'];
const LIST = { top: 21, h: 117, side: 4 };
const ROW = 10;
const FOOT_Y = 143;
const PLAY = { w: 62, h: 14 };
const MAX_NAME = 16;
/** pixels a drag must go before it scrolls instead of tapping */
const DRAG = 4;

/**
 * This week's SURVIVOR ranking, as the platform keeps it: the first places,
 * those that win in gold, the player's own row lit, and at the foot the
 * player's place. Drag, or up and down, to scroll; PLAY starts a run.
 */
export class RankingScreen {
    #app;
    #clock = 0;
    /** rows scrolled off the top */
    #scroll = 0;
    #placed = false;
    /** @type {{y: number, scroll: number, dragged: boolean} | null} */
    #drag = null;

    constructor(app) {
        this.#app = app;
        void app.weeklyTop.refresh();
    }

    get #ranking() {
        return this.#app.weeklyTop.ranking;
    }

    get #visible() {
        return Math.floor((LIST.h - 6) / ROW);
    }

    get #most() {
        return Math.max(0, (this.#ranking?.entries.length ?? 0) - this.#visible);
    }

    #play() {
        const { w } = this.#app.view;
        return { x: w - PLAY.w - LIST.side, y: FOOT_Y - 3, w: PLAY.w, h: PLAY.h };
    }

    tick() {
        this.#clock += DT;
        if (!this.#placed && this.#ranking) this.#showMine();
    }

    /** The first time the ranking is known, the player's own row is brought into sight. */
    #showMine() {
        this.#placed = true;
        const index = this.#ranking.entries.findIndex(({ me }) => me);
        if (index >= this.#visible) this.#scroll = Math.min(this.#most, index - Math.floor(this.#visible / 2));
    }

    draw(ctx) {
        const { view, backdrop, font, weeklyTop } = this.#app;
        backdrop.draw(ctx, view.w, this.#clock * 0.4, 0);
        this.#header(ctx);
        font.draw(ctx, weeklyTop.endLine, view.w - 6, 7, { color: C.grey, align: 'right', face: 'thin' });
        const box = { x: LIST.side, y: LIST.top, w: view.w - LIST.side * 2, h: LIST.h };
        panel(ctx, box, { fill: C.night });
        if (this.#ranking?.entries.length) this.#rows(ctx, box);
        else this.#empty(ctx, box);
        this.#foot(ctx);
        button(ctx, font, this.#play(), { label: 'PLAY >', color: mix(C.gold, C.ink, 0.6), edge: C.gold, face: 'thin', pulse: this.#clock });
    }

    /** The title in the middle, in short where the whole of it would run into the time left. */
    #header(ctx) {
        const { view, font, weeklyTop } = this.#app;
        const room = view.w - 6 - font.measure(weeklyTop.endLine, 1, 'thin') - GAP;
        const fits = (text) => view.w / 2 + font.measure(text) / 2 <= room;
        const title = TITLES.find(fits) ?? TITLES.at(-1);
        font.draw(ctx, title, Math.round(view.w / 2), 5, { color: C.gold, align: 'center' });
        button(ctx, font, BACK, { label: '< BACK', face: 'thin' });
    }

    #rows(ctx, box) {
        const { font } = this.#app;
        const { entries, paid } = this.#ranking;
        const shown = entries.slice(this.#scroll, this.#scroll + this.#visible);
        shown.forEach(({ rank, name, score, me }, i) => {
            const y = box.y + 3 + i * ROW;
            if (me) {
                ctx.fillStyle = mix(C.gold, C.ink, 0.65);
                ctx.fillRect(box.x + 2, y, box.w - 4, ROW);
            } else if ((this.#scroll + i) % 2 === 1) {
                ctx.fillStyle = mix(C.night, '#ffffff', 0.04);
                ctx.fillRect(box.x + 2, y, box.w - 4, ROW);
            }
            const prize = rank <= paid;
            font.draw(ctx, `${rank}.`, box.x + 24, y + 3, { color: prize ? C.gold : C.grey, align: 'right', face: 'thin' });
            font.draw(ctx, name.toUpperCase().slice(0, MAX_NAME), box.x + 30, y + 3, { color: me ? C.white : C.grey, face: 'thin' });
            font.draw(ctx, String(score), box.x + box.w - 8, y + 3, { color: me || prize ? C.white : C.grey, align: 'right', face: 'thin' });
        });
        this.#scrollBar(ctx, box, entries.length);
    }

    #scrollBar(ctx, box, total) {
        if (total <= this.#visible) return;
        const track = box.h - 8;
        const h = Math.max(6, Math.round((track * this.#visible) / total));
        const y = box.y + 4 + Math.round(((track - h) * this.#scroll) / this.#most);
        ctx.fillStyle = C.metal;
        ctx.fillRect(box.x + box.w - 4, box.y + 4, 1, track);
        ctx.fillStyle = C.grey;
        ctx.fillRect(box.x + box.w - 4, y, 1, h);
    }

    #empty(ctx, box) {
        const { font, weeklyTop } = this.#app;
        const middle = Math.round(box.x + box.w / 2);
        const y = Math.round(box.y + box.h / 2) - 6;
        let lines = ['NO SCORES YET THIS WEEK.', 'PLAY SURVIVOR AND BE THE FIRST!'];
        if (!this.#ranking) lines = weeklyTop.offline ? ['THE RANKING CANNOT BE REACHED.', 'IT LIVES ON THE PLATFORM.'] : ['LOADING...'];
        lines.forEach((line, i) => font.draw(ctx, line, middle, y + i * 9, { color: i === 0 ? C.white : C.grey, align: 'center', face: 'thin' }));
    }

    /** The player's own place, or why there is none. */
    #foot(ctx) {
        const { font } = this.#app;
        const ranking = this.#ranking;
        let text = 'SURVIVOR SCORES ONLY';
        let color = C.grey;
        if (ranking && !ranking.ranked) text = 'SIGN IN TO BE RANKED';
        else if (ranking?.me) {
            text = `YOU: ${ranking.me.rank} OF ${ranking.players}`;
            color = C.gold;
        } else if (ranking) {
            text = `TOP ${ranking.paid} WIN PRIZES`;
        }
        font.draw(ctx, text, LIST.side + 2, FOOT_Y, { color, face: 'thin' });
    }

    down(point) {
        this.#drag = { y: point.y, scroll: this.#scroll, dragged: false };
    }

    move(point) {
        if (!this.#drag) return;
        const rows = Math.round((this.#drag.y - point.y) / ROW);
        if (Math.abs(this.#drag.y - point.y) > DRAG) this.#drag.dragged = true;
        this.#scrollTo(this.#drag.scroll + rows);
    }

    up(point) {
        const drag = this.#drag;
        this.#drag = null;
        if (!drag || drag.dragged) return;
        if (inside(point, BACK)) this.#back();
        else if (inside(point, this.#play())) this.#playNow();
    }

    key(action) {
        if (action === 'up' || action === 'down') this.#scrollTo(this.#scroll + (action === 'up' ? -1 : 1));
        else if (action === 'confirm' || action === 'fire') this.#playNow();
        else if (action === 'back') this.#back();
    }

    #scrollTo(row) {
        this.#scroll = Math.max(0, Math.min(this.#most, row));
    }

    #playNow() {
        this.#app.sfx.play('go');
        this.#app.go('play', { mode: 'survivor' });
    }

    #back() {
        this.#app.sfx.play('click');
        this.#app.go('title');
    }
}
