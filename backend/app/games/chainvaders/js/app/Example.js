import { Simulation } from '../sim/Simulation.js';

const [R, B, G, Y] = [0, 1, 2, 3];
/** one grab and one shot: the reds explode, the yellows close up and follow */
const BOARD = [[B, G], [G, R], [Y, B], [R, Y], [R, Y], [], [G]];
const FROM = 1;
const TO = 5;

const STEPS = [
    { at: 0, caption: 'TAP TO GRAB', col: FROM },
    { at: 50, caption: 'TAP TO GRAB', col: FROM, tap: true },
    { at: 85, caption: 'TAP TO FIRE', col: TO },
    { at: 125, caption: 'TAP TO FIRE', col: TO, tap: true },
    { at: 140, caption: '3 ALIKE EXPLODE!', col: TO },
];
const LENGTH = 280;
const PRESS_TICKS = 10;

/** The rules shown on the title: a tiny fight that plays itself, over and over. */
export class Example {
    sim = new Simulation({ board: BOARD });
    #tick = 0;
    #step = STEPS[0];

    get done() {
        return this.#tick >= LENGTH;
    }

    get caption() {
        return this.#step.caption;
    }

    get finger() {
        const down = Boolean(this.#step.tap) && this.#tick - this.#step.at < PRESS_TICKS;
        return { col: this.#step.col, down };
    }

    tick() {
        const step = STEPS.find(({ at }) => at === this.#tick);
        if (step) {
            this.#step = step;
            this.sim.moveTo(step.col);
            if (step.tap) this.sim.act();
        }
        this.sim.step();
        this.#tick++;
    }
}
