import { MISSIONS } from '../config/Mission.js';
import { MapRoute, SurvivorRoute } from '../sim/routes.js';

/**
 * What a run is for. The play screen is the same for both: it asks its mode
 * where the run goes, what the pause menu offers and what to do at the end.
 *
 * @typedef {Object} Mode
 * @property {'survivor' | 'mission'} kind
 * @property {Object} params what starts the same run again: the play screen's params
 * @property {boolean} hasMap whether the run is on a mission's map, shown at the start and between stages
 * @property {{id: string, label: string, sure: string}[]} exits what the pause menu offers, besides going on
 * @property {() => Object} route where the run goes (see routes.js)
 * @property {() => void} start the run begins
 * @property {(id: string, world: import('../sim/World.js').World) => void} leave one of the exits was chosen
 * @property {(world: import('../sim/World.js').World) => void} finish the run is over
 */

/** The numbers of a run, for the result screen. */
function stats(world) {
    return {
        score: world.score,
        time: world.time,
        stages: world.stageNumber,
        kills: world.kills,
        chain: world.bestChain,
        combo: world.combo.best,
        won: world.state === 'won',
        path: world.journey.path.map(({ short, band, goal, checkpoint }) => ({ short, band: band.id, sky: band.sky, goal, checkpoint })),
    };
}

/** The endless run of the weekly ranking. @implements {Mode} */
export class SurvivorMode {
    kind = 'survivor';
    params = { mode: 'survivor' };
    hasMap = false;
    /** a ranked run is never thrown away: leaving it keeps its score */
    exits = [{ id: 'end', label: 'END RUN', sure: 'SURE? END RUN' }];
    #app;

    constructor(app) {
        this.#app = app;
    }

    route() {
        return new SurvivorRoute();
    }

    start() {
        this.#app.platform.startRun();
    }

    leave(_, world) {
        this.finish(world);
    }

    finish(world) {
        const { best, platform, go } = this.#app;
        const result = stats(world);
        const record = best.record(result.score);
        platform.finishRun({ score: result.score, stages: result.stages, kills: result.kills, bestChain: result.chain, bestCombo: result.combo, time: result.time });
        if (record.isNew) platform.saveBest(result.score);
        go('result', { ...result, ...record, mode: 'survivor', again: this.params });
    }
}

/** A mission: its map from the start to the goal; never in the ranking. @implements {Mode} */
export class MissionMode {
    kind = 'mission';
    hasMap = true;
    exits = [{ id: 'restart', label: 'RESTART', sure: 'SURE? RESTART' }, { id: 'quit', label: 'QUIT', sure: 'SURE? QUIT' }];
    #app;

    /** @param {number} number the mission's, from 1 */
    constructor(app, number) {
        this.#app = app;
        this.mission = MISSIONS[number - 1] ?? MISSIONS[0];
        this.params = { mission: this.mission.number };
    }

    route() {
        return new MapRoute(this.mission);
    }

    start() {
        // nothing to open: a mission's result stays in the career
    }

    leave(id) {
        if (id === 'restart') this.#app.go('play', this.params);
        else this.#app.go('missions', { mission: this.mission.number });
    }

    finish(world) {
        const { career, careerSync, go } = this.#app;
        const result = stats(world);
        const { number } = this.mission;
        const record = career.record(number, { won: result.won, score: result.score });
        void careerSync.save();
        go('result', { ...result, ...record, mode: 'mission', mission: number, again: this.params });
    }
}

/** The mode of the play screen's params: a mission's number, or SURVIVOR. */
export function modeFor(app, { mission } = {}) {
    return mission ? new MissionMode(app, mission) : new SurvivorMode(app);
}
