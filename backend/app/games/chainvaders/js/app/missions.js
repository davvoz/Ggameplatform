import { MAX_STARS, WORLDS, levelAt, levelName } from '../config/Worlds.js';
import { WEEKLY } from '../render/ui/WeeklyCard.js';
import { LevelRun } from '../sim/LevelRun.js';
import { Simulation } from '../sim/Simulation.js';

/**
 * What a fight is for. The fight screen is the same for both modes: it asks
 * its mission what to show, when it is won and where to go afterwards.
 *
 * @typedef {Object} Mission
 * @property {string} name
 * @property {Object | null} theme the sky; null changes it with the waves
 * @property {string[]} brief lines shown during the countdown
 * @property {string[]} hint words of advice, below the brief
 * @property {number} countdown ticks before the fight begins: the time to read
 * @property {{id: string, label: string}[]} exits what the pause menu offers, besides going on
 * @property {() => import('../sim/Simulation.js').Simulation} start
 * @property {(events: Object[]) => void} observe
 * @property {(sim: import('../sim/Simulation.js').Simulation) => Verdict | null} verdict null while the fight goes on
 * @property {(sim: import('../sim/Simulation.js').Simulation) => import('../render/LevelHud.js').LevelStatus | null} status
 *     what a level shows at the top; null for the score and the wave
 * @property {(id: string, sim: import('../sim/Simulation.js').Simulation) => void} leave one of the exits was chosen
 * @property {(sim: import('../sim/Simulation.js').Simulation, verdict: Verdict) => void} finish
 *
 * @typedef {'won' | 'invaded' | 'shots'} Verdict 'shots': none is left
 */

/** The time to read what a level asks. */
const LEVEL_COUNTDOWN = 130;

/** The endless fight of the weekly ranking. @implements {Mission} */
export class SurvivorMission {
    name = 'SURVIVOR';
    theme = null;
    brief = [this.name, WEEKLY];
    hint = [];
    countdown = 78;
    /** a ranked run is never thrown away: leaving it keeps its score */
    exits = [{ id: 'end', label: 'END RUN' }];
    #app;
    #seed;

    /** @param {import('../screens/Screen.js').App} app */
    constructor(app) {
        this.#app = app;
        this.#seed = app.newSeed();
    }

    start() {
        if (!this.#app.bot) this.#app.platform.startRun();
        return new Simulation({ seed: this.#seed });
    }

    observe() {
        // the score is all that counts, and the simulation keeps it
    }

    verdict(sim) {
        return sim.over ? 'invaded' : null;
    }

    status() {
        return null;
    }

    leave(_, sim) {
        this.finish(sim);
    }

    finish({ score, wave, kills, bestChain, combo, tick }) {
        const { best, bot, replace } = this.#app;
        const isNewBest = best.submit(score);
        const result = { score, wave, kills, bestChain, bestCombo: combo.best };
        if (!bot) this.#report({ ...result, ticks: tick, seed: this.#seed }, isNewBest);
        replace('survivorResults', { result, best: best.value, isNewBest });
    }

    #report(report, isNewBest) {
        const { platform } = this.#app;
        platform.finishRun(report);
        if (isNewBest) platform.saveBest(report.score);
    }
}

/** A level: its result stays in the career and never reaches the ranking. @implements {Mission} */
export class LevelMission {
    exits = [{ id: 'retry', label: 'RETRY' }, { id: 'map', label: 'MAP' }];
    countdown = LEVEL_COUNTDOWN;
    #app;
    #place;
    #level;
    #run;

    /** @param {import('../screens/Screen.js').App} app @param {import('../config/Worlds.js').Place} place */
    constructor(app, place) {
        this.#app = app;
        this.#place = place;
        this.#level = levelAt(place);
        this.#run = new LevelRun(this.#level);
        this.name = `LEVEL ${levelName(place)}`;
        this.theme = WORLDS[place.world].theme;
        this.brief = [this.name, this.#run.goal.text];
        this.hint = this.#level.hint;
    }

    start() {
        return this.#run.sim;
    }

    observe(events) {
        this.#run.observe(events);
    }

    verdict() {
        return this.#run.verdict;
    }

    status(sim) {
        const { goal, stars } = this.#run;
        const { shots } = this.#level;
        return {
            parts: goal.parts(sim),
            stars: { count: stars.count(sim), margin: stars.margin(sim), unit: stars.unit },
            shots: shots ? { left: sim.shotsLeft, total: shots } : null,
            boss: sim.boss,
        };
    }

    leave(id) {
        const { show } = this.#app;
        if (id === 'retry') show('fight', { place: this.#place });
        else show('map', this.#place);
    }

    finish(sim, verdict) {
        const { career, careerSync, replace } = this.#app;
        const { stars: rule } = this.#run;
        const won = verdict === 'won';
        const stars = won ? rule.count(sim) : 0;
        if (won) {
            career.record(this.#place, stars);
            void careerSync.save();
        }
        // what was spent, and what wins one star more
        const spent = { unit: rule.unit, amount: rule.spent(sim), next: won && stars < MAX_STARS ? rule.limitFor(stars + 1) : null };
        // the game ends with the last mothership: there is something to see before the stars
        replace(won && this.#level.boss?.isLast ? 'finale' : 'levelResults', { place: this.#place, verdict, stars, spent });
    }
}
