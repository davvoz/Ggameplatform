import { C, SPECIES_TONES } from '../config/Palette.js';
import { MenuScreen } from './Screen.js';

const COUNT_UP_TICKS = 50;
const ROW_DELAY = 14;
/** taps of the lost fight must not press a button */
const BUTTONS_DELAY = 45;
/** the server needs a moment to put the run on the leaderboard */
const LEADER_DELAY = 150;
const SCORE_Y = 30;
const ROWS = { top: 76, step: 12, count: 4 };
const WEEK = { w: 122, h: 28 };
const WEEK_AT = COUNT_UP_TICKS + (ROWS.count + 1) * ROW_DELAY;
const SCREENS = { again: 'fight', menu: 'title', ranking: 'ranking' };
const BUTTONS_UP = 43;
const BUTTON = { h: 20, again: 76, menu: 44, gap: 6 };

/** The end of a Survivor run: score, record and the first of the week. */
export class SurvivorResultsScreen extends MenuScreen {
    enter() {
        // the lost fight stays behind the veil
    }

    tick() {
        super.tick();
        if (this.age === LEADER_DELAY) void this.app.weeklyTop.refresh();
    }

    layout() {
        if (this.age <= BUTTONS_DELAY) return [];
        const { centerX, bottom } = this.app.layout;
        const { h, again, menu, gap } = BUTTON;
        const x = Math.round(centerX - (again + gap + menu) / 2);
        const y = bottom - BUTTONS_UP;
        return [
            { id: 'again', label: 'PLAY AGAIN', kind: 'primary', x, y, w: again, h },
            { id: 'menu', label: 'MENU', x: x + again + gap, y, w: menu, h },
            ...(this.age >= WEEK_AT ? [this.#week(y)] : []),
        ];
    }

    scene(ctx) {
        const { ui, layout } = this.app;
        const { result } = this.params;
        const { age } = this;
        ui.veil(ctx, Math.min(0.86, age / 25));
        const { centerX, left, right, top } = layout;
        const y = top + SCORE_Y;
        ui.text(ctx, 'SCORE', centerX, y, { scale: 2, color: C.grey });
        const counted = Math.round(result.score * Math.min(1, age / COUNT_UP_TICKS));
        ui.text(ctx, String(counted), centerX, y + 22, { scale: 3, color: C.gold });
        if (age > COUNT_UP_TICKS) this.#record(ctx, centerX, y + 50);

        const rows = [
            ['WAVE', result.wave, C.cyan], ['ALIENS', result.kills, SPECIES_TONES[2].main],
            ['BEST COMBO', result.bestCombo, C.gold], ['BEST CHAIN', `X${result.bestChain}`, C.red],
        ];
        rows.forEach(([label, value, color], i) => {
            if (age < COUNT_UP_TICKS + (i + 1) * ROW_DELAY) return;
            const rowY = y + ROWS.top + i * ROWS.step;
            ui.text(ctx, label, left + 10, rowY, { align: 'left' });
            ui.text(ctx, String(value), right - 10, rowY, { align: 'right', color });
        });
    }

    /** The ranking the run was for, halfway between the rows and the buttons: a press opens it. */
    #week(buttonsY) {
        const { ui, layout, weeklyTop } = this.app;
        const { leader, leaderLine, endLine } = weeklyTop;
        const isTop = leader !== null && this.params.result.score >= leader.score;
        const from = layout.top + SCORE_Y + ROWS.top + ROWS.count * ROWS.step;
        const y = Math.floor((from + buttonsY - WEEK.h) / 2);
        const face = ui.weekly.newsFace(isTop ? 'TOP OF THE WEEK!' : leaderLine ?? endLine);
        return { id: 'ranking', kind: 'gold', ...WEEK, x: layout.centerX - WEEK.w / 2, y, face };
    }

    #record(ctx, x, y) {
        const { best, isNewBest } = this.params;
        if (isNewBest) this.app.ui.text(ctx, 'NEW BEST!', x, y, { scale: 2, color: this.age % 16 < 8 ? C.red : C.white });
        else this.app.ui.text(ctx, `BEST ${best}`, x, y + 4);
    }

    action(id) {
        this.app.show(SCREENS[id]);
    }

    back() {
        this.app.show('title');
    }
}
