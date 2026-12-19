import { COLS, MATCH, MAX_ROWS } from '../config/Tuning.js';
import { Kind } from '../sim/Alien.js';
import { isRocket } from '../sim/Grid.js';

const DANGER_WEIGHT = 0.06;
/** shortening a long column is worth something even without an explosion */
const RELIEF_WEIGHT = 0.06;
/** a pair next to an armour is half of the work */
const SETUP_WEIGHT = 0.06;
/** moving again what it has just fired leads nowhere, unless it explodes */
const AGAIN = 2;

/**
 * Plays by itself: tries every pair of columns and picks the best explosion.
 * Used to measure the difficulty and to take screenshots, never in a real run.
 */
export class Bot {
    #pace;
    #wait = 0;
    #target = null;
    #last = -1;

    /** what it gives for each armour it breaks, besides the explosion */
    #iron;
    /** and for each rocket that takes off */
    #rockets;

    /** @param {number} pace ticks between two taps @param {{iron?: number, rockets?: number}} [taste] */
    constructor(pace, { iron = 0, rockets = 0 } = {}) {
        this.#pace = pace;
        this.#iron = iron;
        this.#rockets = rockets;
        this.#wait = pace;
    }

    /** @param {import('../sim/Simulation.js').Simulation} sim */
    play(sim) {
        // the board is about to change during an explosion: wait and see
        if (--this.#wait > 0 || sim.busy) return;
        this.#wait = this.#pace;
        if (sim.held.length > 0) {
            sim.moveTo(this.#target ?? bestLanding(sim.grid, sim.held, { iron: this.#iron, rockets: this.#rockets }).col);
            sim.act();
            this.#target = null;
            return;
        }
        const move = bestMove(sim.grid, { iron: this.#iron, rockets: this.#rockets, last: this.#last });
        if (!move) return;
        this.#target = move.to;
        this.#last = move.to;
        sim.moveTo(move.from);
        sim.act();
    }
}

function bestMove(grid, { iron, rockets, last }) {
    let best = null;
    for (let from = 0; from < COLS; from++) {
        const lowest = grid.bottom(from);
        if (!lowest || lowest.kind === Kind.ARMOR || lowest.pop > 0) continue;
        const trial = grid.clone();
        const held = trial.takeRun(from);
        const landing = bestLanding(trial, held, { iron, rockets, except: from });
        const again = iron + rockets > 0 && from === last ? AGAIN : 0;
        const value = landing.value + grid.cols[from].length ** 2 * RELIEF_WEIGHT - again;
        if (!best || value > best.value) best = { from, to: landing.col, value };
    }
    return best;
}

/** @param {{iron: number, rockets: number, except?: number}} taste except: a column to skip, putting the prey back is a wasted move */
function bestLanding(grid, held, { iron, rockets, except = -1 }) {
    let best = { col: 0, value: -Infinity };
    for (let col = 0; col < COLS; col++) {
        if (col === except) continue;
        const value = landingValue(grid, held, col, { iron, rockets });
        if (value > best.value) best = { col, value };
    }
    return best;
}

function landingValue(grid, held, col, { iron, rockets }) {
    const trial = grid.clone();
    trial.append(col, held.map((alien) => ({ ...alien })));
    const length = trial.cols[col].length;
    if (length > MAX_ROWS + 1) return -Infinity;
    const spot = trial.spot(col, length - 1);
    const first = spot.alien.kind === Kind.BOMB ? trial.square(spot) : trial.group(spot);
    const explodes = first.length >= MATCH;
    const burning = explodes ? withLanes(trial, first) : first;
    const size = burning.length;
    const work = explodes ? 1 : SETUP_WEIGHT * size;
    const prize = iron > 0 ? iron * work * ironNear(trial, burning) : 0;
    const bounty = rockets * work * burning.filter(({ alien }) => isRocket(alien)).length;
    return (explodes ? size * 2 : size * 0.5) + prize + bounty - length ** 2 * DANGER_WEIGHT;
}

/** With what their rockets sweep away. */
function withLanes(grid, burning) {
    const found = new Map(burning.map((spot) => [spot.alien.id, spot]));
    for (const spot of found.values()) {
        if (isRocket(spot.alien)) for (const each of grid.lane(spot)) found.set(each.alien.id, found.get(each.alien.id) ?? each);
    }
    return [...found.values()];
}

/** The armours some aliens touch; one that blocks a long column counts more. */
function ironNear(grid, burning) {
    const reached = new Set(grid.armorsBy(burning));
    return grid.spots.reduce((sum, { alien, col }) => sum + (reached.has(alien) ? (grid.cols[col].length / MAX_ROWS) * 2 : 0), 0);
}
