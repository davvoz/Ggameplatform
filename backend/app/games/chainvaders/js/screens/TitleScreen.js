import { Example } from '../app/Example.js';
import { C } from '../config/Palette.js';
import { WEEKLY, weeklyHeight } from '../render/ui/WeeklyCard.js';
import { MenuScreen } from './Screen.js';

const CARD = { w: 122, plate: 18 };
/** under the card, side by side: the levels and the ranking */
const PAIR = { w: 59, h: 18, gap: 5, between: 4 };
/** a low window has the other two at the side of the card */
const LOW = { card: 80, side: 48, plate: 16, gap: 4, rowGap: 3, title: 'WEEKLY RANK' };
/** from the ship of the example to the first button */
const ROOM = 22;
const LETTER_H = 7;
const SCREENS = { survivor: 'fight', levels: 'worlds', ranking: 'ranking' };
/** how long each of the news of the ranking stays */
const NOTE_TICKS = 210;

/** The logo, a tiny fight that shows the rules, the two ways to play and the ranking. */
export class TitleScreen extends MenuScreen {
    field = false;
    /** @type {Example} */
    #example;

    enter() {
        this.#restart();
        void this.app.weeklyTop.refresh();
    }

    tick() {
        super.tick();
        this.#example.tick();
        this.app.renderer.handle(this.#example.sim.drain());
        if (this.#example.done) this.#restart();
    }

    layout() {
        const { shipY, bottom } = this.app.layout;
        const y = shipY + ROOM;
        const free = bottom - y - PAIR.h - PAIR.gap;
        if (free >= weeklyHeight(CARD.plate, true)) return this.#stacked(y, this.#note);
        if (free >= weeklyHeight(CARD.plate, false)) return this.#stacked(y, null);
        return this.#sideBySide(y);
    }

    #stacked(y, note) {
        const { centerX } = this.app.layout;
        const h = weeklyHeight(CARD.plate, Boolean(note));
        const x = centerX - CARD.w / 2;
        const pair = { y: y + h + PAIR.gap, w: PAIR.w, h: PAIR.h };
        return [
            this.#survivor({ x, y, w: CARD.w, h }, { title: WEEKLY, note }),
            { id: 'levels', label: 'LEVELS', x, ...pair },
            { id: 'ranking', label: 'RANKING', x: x + PAIR.w + PAIR.between, ...pair },
        ];
    }

    #sideBySide(y) {
        const { card, side, plate, gap, rowGap, title } = LOW;
        const x = Math.round(this.app.layout.centerX - (card + gap + side) / 2);
        const h = weeklyHeight(plate, false);
        const other = { x: x + card + gap, w: side, h: Math.floor((h - rowGap) / 2) };
        return [
            this.#survivor({ x, y, w: card, h }, { title }),
            { id: 'levels', label: 'LEVELS', y, ...other },
            { id: 'ranking', label: 'RANKING', y: y + h - other.h, ...other },
        ];
    }

    /** The golden card: at a glance, the mode that counts for the platform's ranking. */
    #survivor(box, { title, note }) {
        const { icons, weekly } = this.app.ui;
        return { id: 'survivor', kind: 'gold', ...box, face: weekly.face({ title, label: 'SURVIVOR', icon: icons.trophy, note }) };
    }

    /** In turn, who is first and how long is left. */
    get #note() {
        const { leaderLine, endLine } = this.app.weeklyTop;
        const isLeaderTurn = Math.floor(this.age / NOTE_TICKS) % 2 === 0;
        return isLeaderTurn && leaderLine ? leaderLine : endLine;
    }

    scene(ctx) {
        const { ui, layout, sprites } = this.app;
        const { centerX, top, shipY } = layout;
        ui.text(ctx, 'CHAIN', centerX, top + 18, { scale: 3 });
        ui.rainbow(ctx, 'VADERS', top + 44, this.age);

        const { caption, finger } = this.#example;
        const hand = sprites.finger.canvas;
        ctx.drawImage(hand, Math.round(layout.colX(finger.col) - hand.width / 2), shipY + (finger.down ? 8 : 12));
        ui.text(ctx, caption, centerX, shipY - 34, { color: C.gold });
        this.#best(ctx);
    }

    /** The player's record, when there is room. */
    #best(ctx) {
        const { layout, ui, best } = this.app;
        const { y, h } = this.menu.buttons.at(-1);
        const top = y + h + 6;
        if (best.value > 0 && top + LETTER_H <= layout.h) ui.text(ctx, `BEST ${best.value}`, layout.centerX, top);
    }

    action(id) {
        this.app.show(SCREENS[id]);
    }

    #restart() {
        this.#example = new Example();
        this.app.renderer.attach(this.#example.sim, { example: true });
    }
}
