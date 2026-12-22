import { C } from '../config/Palette.js';
import { VIEW_H } from '../config/Tuning.js';

const FROM = 3;
/** seconds each number stays */
const STEP = 0.45;

/**
 * Back from the pause: 3, 2, 1 over the still run, so the player has the
 * ship in hand again before anything moves.
 */
export class Countdown {
    #app;
    #onDone;
    #age = 0;
    #shown = 0;

    /** @param {() => void} onDone */
    constructor(app, onDone) {
        this.#app = app;
        this.#onDone = onDone;
    }

    get #number() {
        return FROM - Math.floor(this.#age / STEP);
    }

    tick(dt) {
        if (this.#shown !== this.#number) {
            this.#shown = this.#number;
            this.#app.sfx.play('tick');
        }
        this.#age += dt;
        if (this.#age >= FROM * STEP) this.#onDone();
    }

    draw(ctx) {
        const { font, view } = this.#app;
        const number = Math.max(1, this.#number);
        const pop = 1 - (this.#age % STEP) / STEP;
        const scale = pop > 0.8 ? 5 : 4;
        font.draw(ctx, String(number), view.w / 2, VIEW_H / 2 - (scale * 7) / 2, { color: C.gold, align: 'center', scale });
        font.draw(ctx, 'GET READY', view.w / 2, VIEW_H / 2 + 22, { color: C.white, align: 'center', face: 'thin', outline: true });
    }

    down() {}

    key() {}
}
