import { steadyInvasion } from '../config/Tuning.js';
import { columnsOf } from './board.js';
import { Goal } from './Goal.js';
import { Simulation } from './Simulation.js';
import { Stars } from './Stars.js';

/**
 * A level, written as data.
 * @typedef {Object} Level
 * @property {import('./Goal.js').Task[]} goal
 * @property {{seconds?: number[], shots?: number[]}} stars see Stars
 * @property {string[]} hint words of advice, one or two lines
 * @property {number} [seed] the same invasion at every attempt
 * @property {Object} [rows] how they come: see steadyInvasion; none with a board
 * @property {string[]} [board] a still formation: see board.js
 * @property {number} [shots] the shots there are
 * @property {import('./Boss.js').BossData} [boss]
 */

/** One attempt at a level: the fight, what it asks and how it is going. */
export class LevelRun {
    sim;
    goal;
    stars;

    /** @param {Level} level */
    constructor({ goal, stars, seed, rows, board, shots, boss }) {
        this.goal = new Goal(goal);
        this.stars = new Stars(stars);
        this.sim = new Simulation({
            seed, boss, shotLimit: shots, board: board && columnsOf(board), invasion: rows && steadyInvasion(rows),
        });
    }

    /** Follow what has happened in the fight. @param {Object[]} events */
    observe(events) {
        this.goal.observe(events);
    }

    /** @returns {'won' | 'invaded' | 'shots' | null} null while it goes on; 'shots': none is left */
    get verdict() {
        const { sim } = this;
        if (sim.over) return 'invaded';
        if (this.goal.isReached(sim)) return 'won';
        return sim.still && sim.shotsLeft <= 0 ? 'shots' : null;
    }
}
