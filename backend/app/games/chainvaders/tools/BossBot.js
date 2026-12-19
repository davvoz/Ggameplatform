import { COLS, MATCH } from '../js/config/Tuning.js';
import { Kind } from '../js/sim/Alien.js';
import { isBomb, isRocket } from '../js/sim/Grid.js';

const HIT = 100;
const DIG = 5;
const KEEP = 0.8;
const BLAST = 2;
const LENGTH = 0.08;
/** a pair next to a rocket below the mothership */
const NEARLY = 0.04;
/** breaking an armour, while a shutter closes the core */
const CRACK = 12;
/** a pair next to an armour is half of the work */
const SETUP = 1.5;
/** moving again what it has just fired leads nowhere */
const AGAIN = 2;

/** Plays the last level of a world: digs under the mothership and fires at its core. */
export class BossBot {
    #pace;
    #wait;
    /** where its last shot went */
    #last = -1;

    /** @param {number} pace ticks between two taps */
    constructor(pace) {
        this.#pace = pace;
        this.#wait = pace;
    }

    /** @param {import('../js/sim/Simulation.js').Simulation} sim */
    play(sim) {
        if (--this.#wait > 0 || !sim.still) return;
        this.#wait = this.#pace;
        const loaded = sim.held.length > 0;
        const col = loaded ? bestLanding(sim, sim.grid, sim.held).col : bestPrey(sim, this.#last);
        if (col === null) return;
        if (loaded) this.#last = col;
        sim.moveTo(col);
        sim.act();
    }
}

function bestPrey(sim, last) {
    let best = { col: null, value: -Infinity };
    for (let col = 0; col < COLS; col++) {
        if (sim.grid.cols[col].length === 0 || sim.grid.bottom(col).kind === Kind.ARMOR) continue;
        const trial = sim.grid.clone();
        const held = trial.takeRun(col);
        const value = bestLanding(sim, trial, held, col).value - (sim.boss.isShut && col === last ? AGAIN : 0);
        if (value > best.value) best = { col, value };
    }
    return best.col;
}

function bestLanding(sim, grid, held, except = -1) {
    let best = { col: except === 0 ? 1 : 0, value: -Infinity };
    for (let col = 0; col < COLS; col++) {
        if (col === except) continue;
        const value = worth(sim, grid, held, col);
        if (value > best.value) best = { col, value };
    }
    return best;
}

function worth({ boss, maxRows }, grid, held, col) {
    if (isBomb(held[0])) return worthOfBomb(boss, grid, col);
    if (boss.isOpen(col, grid) && boss.fears(held)) return HIT * held.length;
    const trial = grid.clone();
    trial.append(col, held.map((alien) => ({ ...alien })));
    const { length } = trial.cols[col];
    if (length > maxRows) return -HIT;
    const group = trial.group(trial.spot(col, length - 1));
    const iron = boss.isShut ? worthOfIron(trial, group) : 0;
    const rockets = group.filter(({ alien }) => isRocket(alien));
    const gone = [...group, ...rockets.flatMap((spot) => trial.lane(spot))];
    const flight = rockets.filter((spot) => spot.alien.upright && boss.covers(spot.col)).length * HIT;
    if (group.length >= MATCH) trial.remove(new Set(gone.map(({ alien }) => alien.id)));
    const under = trial.cols.filter((_, each) => boss.covers(each)).map((list) => list.length);
    const ready = trial.cols.filter((list) => list.at(-1)?.species === boss.core).length;
    const crowd = trial.cols.reduce((sum, list) => sum + list.length ** 2, 0) * LENGTH;
    return (group.length >= MATCH ? gone.length * BLAST + flight : flight * NEARLY * group.length) + iron - Math.min(...under) * DIG + Math.min(2, ready) * KEEP - crowd;
}

function worthOfIron(grid, group) {
    return grid.armorsBy(group).length * (group.length >= MATCH ? CRACK : SETUP * group.length);
}

/** A bomb is for the mothership; while it is already dizzy, or out of reach, it digs. */
function worthOfBomb(boss, grid, col) {
    const row = grid.cols[col].length;
    if (!boss.isDizzy && boss.isNear(col, row)) return HIT;
    return grid.square({ col, row }).length * BLAST;
}
