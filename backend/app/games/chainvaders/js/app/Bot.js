import { COLS, MATCH, MAX_ROWS } from '../config/Tuning.js';
import { Kind } from '../sim/Alien.js';

const DANGER_WEIGHT = 0.06;
/** shortening a long column is worth something even without an explosion */
const RELIEF_WEIGHT = 0.06;

/**
 * Plays by itself: tries every pair of columns and picks the best explosion.
 * Used to measure the difficulty and to take screenshots, never in a real run.
 */
export class Bot {
    #pace;
    #wait = 0;
    #target = null;

    /** @param {number} pace ticks between two taps */
    constructor(pace) {
        this.#pace = pace;
        this.#wait = pace;
    }

    /** @param {import('../sim/Simulation.js').Simulation} sim */
    play(sim) {
        // the board is about to change during an explosion: wait and see
        if (--this.#wait > 0 || sim.busy) return;
        this.#wait = this.#pace;
        if (sim.held.length > 0) {
            sim.moveTo(this.#target ?? bestLanding(sim.grid, sim.held).col);
            sim.act();
            this.#target = null;
            return;
        }
        const move = bestMove(sim.grid);
        if (!move) return;
        this.#target = move.to;
        sim.moveTo(move.from);
        sim.act();
    }
}

function bestMove(grid) {
    let best = null;
    for (let from = 0; from < COLS; from++) {
        const lowest = grid.bottom(from);
        if (!lowest || lowest.kind === Kind.ARMOR || lowest.pop > 0) continue;
        const trial = grid.clone();
        const held = trial.takeRun(from);
        const landing = bestLanding(trial, held, from);
        const value = landing.value + grid.cols[from].length ** 2 * RELIEF_WEIGHT;
        if (!best || value > best.value) best = { from, to: landing.col, value };
    }
    return best;
}

/** @param {number} [except] a column to skip: putting the prey back is a wasted move */
function bestLanding(grid, held, except = -1) {
    let best = { col: 0, value: -Infinity };
    for (let col = 0; col < COLS; col++) {
        if (col === except) continue;
        const value = landingValue(grid, held, col);
        if (value > best.value) best = { col, value };
    }
    return best;
}

function landingValue(grid, held, col) {
    const trial = grid.clone();
    trial.append(col, held.map((alien) => ({ ...alien })));
    const length = trial.cols[col].length;
    if (length > MAX_ROWS + 1) return -Infinity;
    const spot = trial.spot(col, length - 1);
    const size = spot.alien.kind === Kind.BOMB ? trial.square(spot).length : trial.group(spot).length;
    const blast = size >= MATCH ? size * 2 : size * 0.5;
    return blast - length ** 2 * DANGER_WEIGHT;
}
