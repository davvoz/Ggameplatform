import { THEMES } from '../config/Palette.js';
import { growCircuits } from './circuits.js';
import { NeonFloor } from './NeonFloor.js';
import { Raster } from './Raster.js';

const HORIZON = 46;
const FLOOR_SPEED = 0.012;
const PULSE_SPEED = 0.35;
const PULSE_LENGTH = 9;
/** one trace out of so many carries a light */
const TRACES_PER_PULSE = 4;
/** pixels of darkness between two lights on the same trace */
const PULSE_REST = 90;
/** a hot combo makes everything run */
const RUSH_FLOOR = 7;
const RUSH_PULSE = 6;
const RUSH_CHANGE = 0.05;

/** A digital world, almost black: it must be felt and never compete with the aliens. */
export class Backdrop {
    #picture = null;
    #floor = null;
    #theme = THEMES[0];
    #traces = [];
    #pulses = [];
    #size = '';
    #rush = 0;

    /** @param {number} rush how hot the combo is, 0 to 1 */
    tick(rush) {
        this.#rush += (rush - this.#rush) * RUSH_CHANGE;
        this.#floor?.tick(FLOOR_SPEED * (1 + this.#rush * RUSH_FLOOR));
        for (const pulse of this.#pulses) {
            pulse.at += PULSE_SPEED * pulse.pace * (1 + this.#rush * RUSH_PULSE);
            if (pulse.at > pulse.trace.length + PULSE_REST) this.#restart(pulse);
        }
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {import('./Layout.js').Layout} layout
     * @param {(typeof THEMES)[number]} [theme]
     */
    draw(ctx, layout, theme = THEMES[0]) {
        this.#prepare(layout, theme);
        ctx.drawImage(this.#picture, 0, 0);
        this.#floor.draw(ctx);
        for (const pulse of this.#pulses) this.#drawPulse(ctx, pulse);
    }

    /** Paints again only for a new size or a new theme. */
    #prepare({ w, h, bottom, centerX }, theme) {
        const size = `${w}x${h}`;
        if (size === this.#size && theme === this.#theme) return;
        const horizon = bottom - HORIZON;
        if (size !== this.#size) this.#grow(w, horizon);
        this.#size = size;
        this.#theme = theme;
        this.#floor = new NeonFloor({ w, h, horizon, centerX }, theme);
        const raster = new Raster(w, h);
        raster.rect(0, 0, w, h, theme.sky);
        this.#floor.paint(raster, theme);
        for (const trace of this.#traces) paintTrace(raster, trace, theme.circuit);
        this.#picture = raster.toCanvas();
    }

    #grow(w, horizon) {
        this.#traces = growCircuits({ w, bottom: horizon }, Math.random);
        this.#pulses = Array.from({ length: Math.ceil(this.#traces.length / TRACES_PER_PULSE) }, () => {
            const pulse = {};
            this.#restart(pulse);
            pulse.at = Math.random() * pulse.trace.length;
            return pulse;
        });
    }

    #restart(pulse) {
        pulse.trace = this.#traces[Math.floor(Math.random() * this.#traces.length)];
        pulse.at = 0;
        pulse.pace = 0.6 + Math.random() * 0.8;
    }

    #drawPulse(ctx, { trace, at }) {
        const head = Math.floor(at);
        for (let i = 0; i < PULSE_LENGTH; i++) {
            const spot = trace[head - i];
            if (!spot) continue;
            ctx.fillStyle = i < 2 ? this.#theme.glow : this.#theme.line;
            ctx.fillRect(spot.x, spot.y, 1, 1);
        }
    }
}

/** A trace ends in a small square pad. */
function paintTrace(raster, trace, color) {
    for (const { x, y } of trace) raster.rect(x, y, 1, 1, color);
    const { x, y } = trace.at(-1);
    raster.rect(x - 1, y - 2, 3, 3, color);
}
