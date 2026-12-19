import { C } from '../config/Palette.js';
import { MAX_STARS, WORLDS, levelName } from '../config/Worlds.js';
import { VERDICTS } from '../render/FightOverlay.js';
import { progress } from '../render/ui/ease.js';
import { MenuScreen } from './Screen.js';

const BUTTONS_DELAY = 45;
/** the stars land one after the other */
const STAR = { start: 22, step: 18, fall: 12, from: 2.4, lift: 6 };
const WIDE_BUTTON = { w: 94, h: 22 };
const SMALL_BUTTON = { w: 44, h: 18 };
const GAP = 6;

/** The end of a level: the stars won and the way on. */
export class LevelResultsScreen extends MenuScreen {
    /** the level after this one, when it is open */
    #next = null;

    get #won() {
        return this.params.verdict === 'won';
    }

    enter() {
        // the fight stays behind the veil
        const { place } = this.params;
        const next = this.app.career.next(place);
        if (this.#won || (next && this.app.career.isOpen(next))) this.#next = next;
    }

    tick() {
        super.tick();
        const landed = (this.age - STAR.start - STAR.fall) / STAR.step;
        if (Number.isInteger(landed) && landed >= 0 && landed < this.params.stars) this.app.audio.play('star', landed + 1);
    }

    /** The ways on, the most likely first. */
    get #choices() {
        const retry = { id: 'retry', label: 'RETRY' };
        const map = { id: 'map', label: 'MAP' };
        if (!this.#won) return [retry, map];
        return this.#next ? [{ id: 'next', label: 'NEXT' }, retry, map] : [map, retry];
    }

    layout() {
        if (this.age <= BUTTONS_DELAY) return [];
        const { centerX, bottom } = this.app.layout;
        const y = bottom - 66;
        const row = y + WIDE_BUTTON.h + GAP;
        const [main, ...others] = this.#choices;
        const left = centerX - (others.length * (SMALL_BUTTON.w + GAP) - GAP) / 2;
        return [
            { ...main, kind: 'primary', x: centerX - WIDE_BUTTON.w / 2, y, ...WIDE_BUTTON },
            ...others.map((button, i) => ({ ...button, x: Math.round(left + i * (SMALL_BUTTON.w + GAP)), y: row, ...SMALL_BUTTON })),
        ];
    }

    scene(ctx) {
        const { ui, layout } = this.app;
        const { place, verdict } = this.params;
        const { text, colors: [color] } = VERDICTS[verdict];
        const { centerX, top } = layout;
        ui.veil(ctx, Math.min(0.86, this.age / 25));
        const y = top + 26;
        ui.text(ctx, `LEVEL ${levelName(place)}`, centerX, y, { color: WORLDS[place.world].accent });
        ui.text(ctx, text, centerX, y + 14, { scale: 2, color });
        this.#stars(ctx, centerX, y + 60);
        this.#spent(ctx, centerX, y + 86);
    }

    /** What the level took, and how little would win one star more. */
    #spent(ctx, x, y) {
        const { ui } = this.app;
        const { unit, amount, next } = this.params.spent;
        if (this.#won) ui.text(ctx, WORDS[unit](amount), x, y);
        else ui.text(ctx, 'TRY AGAIN!', x, y, { color: C.grey });
        if (next !== null) ui.text(ctx, `ONE MORE STAR: ${WORDS[unit](next)}`, x, y + 13, { color: C.gold });
        else if (this.#won && !this.#next) ui.text(ctx, 'YOU BEAT THEM ALL!', x, y + 13, { color: C.cyan });
    }

    /** Three places; the stars won fall into them, the one in the middle higher. */
    #stars(ctx, x, y) {
        const { bigStar, emptyBigStar } = this.app.ui.icons;
        for (let i = 0; i < MAX_STARS; i++) {
            const spot = { x: x + (i - 1) * (bigStar.width + 3), y: y - (i === 1 ? STAR.lift : 0) };
            stamp(ctx, emptyBigStar, spot, 1);
            const fallen = progress(this.age, STAR.start + i * STAR.step, STAR.fall);
            if (i < this.params.stars && fallen > 0) stamp(ctx, bigStar, spot, STAR.from + (1 - STAR.from) * fallen);
        }
    }

    action(id) {
        const { show } = this.app;
        const { place } = this.params;
        if (id === 'retry') show('fight', { place });
        else if (id === 'map') this.back();
        else if (this.#next.world === place.world) show('fight', { place: this.#next });
        else show('worlds', { world: this.#next.world, from: place.world });
    }

    /** On the map the ship flies to the level just opened. */
    back() {
        const { place } = this.params;
        const onward = this.#won && this.#next?.world === place.world ? this.#next.level : place.level;
        this.app.show('map', { world: place.world, level: onward, from: place.level });
    }
}

const WORDS = {
    // rounded up, as the bar of the fight does with what is left
    seconds: (amount) => `${Math.ceil(amount)}S`,
    shots: (amount) => `${amount} SHOTS`,
};


/** A picture centred on a point, larger than it is. */
function stamp(ctx, picture, { x, y }, scale) {
    const [w, h] = [picture.width * scale, picture.height * scale].map(Math.round);
    ctx.drawImage(picture, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
}
