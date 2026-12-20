import { C } from '../config/Palette.js';
import { RankingTable } from '../render/ui/RankingTable.js';
import { blink } from '../render/ui/ease.js';
import { MenuScreen } from './Screen.js';
import { backButton } from './backButton.js';

const MAX_W = 190;
const SIDE = 4;
const NEWS = { y: 26, h: 28 };
const GAP = 5;
const FOOTER = 27;
const PLAY = { w: 62, h: 17 };
/** how long each of the news stays */
const NOTE_TICKS = 180;
/** a run just ended needs a moment to be in the ranking */
const AGAIN_TICKS = 150;
/** a finger that goes this far has scrolled, and presses nothing */
const SLIDE = 6;

/** The ranking of the week: the first places, which scroll, and the player's own. */
export class RankingScreen extends MenuScreen {
    #scroll = 0;
    /** when the rows came, for them to slide in */
    #shownAt = null;

    enter() {
        this.app.renderer.clear();
        this.menu.setFocus('play');
        void this.app.weeklyTop.refresh();
    }

    tick() {
        super.tick();
        const { weeklyTop } = this.app;
        if (this.age === AGAIN_TICKS) void weeklyTop.refresh();
        if (weeklyTop.ranking) this.#shownAt ??= this.age;
    }

    layout() {
        const { w, h } = this.app.layout;
        return [backButton(h), { id: 'play', label: 'PLAY', kind: 'primary', x: w - 5 - PLAY.w, y: h - 22, ...PLAY }];
    }

    /** The places of the three boxes, one under the other. */
    get #boxes() {
        const { w: screenW, h: screenH } = this.app.layout;
        const w = Math.min(MAX_W, screenW - SIDE * 2);
        const x = Math.round((screenW - w) / 2);
        const top = NEWS.y + NEWS.h + GAP;
        const mineY = screenH - FOOTER - RankingTable.STRIP_H;
        return {
            news: { x, y: NEWS.y, w, h: NEWS.h },
            rows: { x, y: top, w, h: mineY - GAP - top },
            mine: { x, y: mineY, w, h: RankingTable.STRIP_H },
        };
    }

    scene(ctx) {
        const { ui, weeklyTop, rankingTable } = this.app;
        const { news, rows, mine } = this.#boxes;
        ui.header(ctx, 'RANKING');
        const isPrizeTurn = Math.floor(this.age / NOTE_TICKS) % 2 === 1;
        ui.weekly.news(ctx, news, (isPrizeTurn && weeklyTop.prizeLine) || weeklyTop.endLine);
        rankingTable.box(ctx, rows);
        const { ranking } = weeklyTop;
        if (!ranking) {
            this.#waiting(ctx, rows);
            return;
        }
        // the window, or the ranking, may have changed
        this.#scrollTo(this.#scroll);
        if (ranking.entries.length > 0) rankingTable.rows(ctx, rows, ranking, { scroll: this.#scroll, age: this.age - (this.#shownAt ?? this.age) });
        else this.#words(ctx, rows, ['NO SCORES YET:', 'BE THE FIRST!']);
        rankingTable.mine(ctx, mine, ranking);
    }

    #waiting(ctx, box) {
        if (this.app.weeklyTop.offline) this.#words(ctx, box, ['NO CONNECTION', 'TRY AGAIN LATER']);
        else if (blink(this.age)) this.#words(ctx, box, ['LOADING...']);
    }

    #words(ctx, { x, y, w, h }, lines) {
        lines.forEach((line, i) => this.app.ui.text(ctx, line, x + w / 2, y + h / 2 - 12 + i * 12, { color: i === 0 ? C.white : C.gold }));
    }

    /** @returns {boolean} whether the rows moved */
    #scrollTo(scroll) {
        const count = this.app.weeklyTop.ranking?.entries.length ?? 0;
        const next = Math.max(0, Math.min(RankingTable.maxScroll(count, this.#boxes.rows), scroll));
        const moved = next !== this.#scroll;
        this.#scroll = next;
        return moved;
    }

    drag(dy) {
        this.#scrollTo(this.#scroll - dy);
    }

    wheel(steps) {
        this.#scrollTo(this.#scroll + steps * RankingTable.ROW_H * 2);
        return true;
    }

    press(point) {
        if (Math.abs(point.climb ?? 0) <= SLIDE) super.press(point);
    }

    key(action) {
        const step = { up: -1, down: 1 }[action];
        if (!step) super.key(action);
        else if (this.#scrollTo(this.#scroll + step * RankingTable.ROW_H)) this.app.audio.play('move');
    }

    action(id) {
        if (id === 'play') this.app.show('fight');
        else this.back();
    }

    back() {
        this.app.show('title');
    }
}
