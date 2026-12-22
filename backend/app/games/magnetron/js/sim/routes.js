import { MISSIONS } from '../config/Mission.js';
import { CHECKPOINT, ESCORT } from '../config/Survivor.js';
import { bandById, rowOf, sectorStop, ways } from './Sectors.js';
import { missionThreat, survivorThreat } from './threat.js';

/**
 * Where a run goes, one stage after another. A route knows the stop a run
 * starts at and the two stops past the fork of any stop; the journey (see
 * Journey) flies them. Routes keep no state: a stop says all there is.
 *
 * @typedef {Object} Stop one stage of a run
 * @property {string} id a sector of a mission's map, or 'S' and the number of a survivor's stage
 * @property {number} [number] a survivor's stage: how many there have been, this one too
 * @property {number} [lap] a survivor's stage: how many times every world was flown before it
 * @property {Object} mission the mission it lies in, an entry of MISSIONS: its world
 * @property {number} row its altitude in its mission's bands, 0 the highest
 * @property {Object} band its altitude, an entry of BANDS
 * @property {boolean} goal whether the run is won when its bosses fall
 * @property {string[]} bosses keys of BOSSES, coming together, the main one first
 * @property {string} title 'SECTOR B', 'THE CORE', 'STAGE 7'
 * @property {string} label 'B', 'THE CORE', '7'
 * @property {string} short 'B', 'CORE', '7': where there is little room
 * @property {{name: string, left: number}} aim what the run flies toward and how many stages
 *   there are still to fly after this one before it: the goal, or the checkpoint
 * @property {boolean} talents whether the talents open when its bosses fall
 * @property {boolean} checkpoint whether a checkpoint comes when its bosses fall
 */

/** The bosses of a survivor's stage: a lone flying one brings an escort from ESCORT.fromLap on. */
function escorted(bosses, lap) {
    const alone = bosses.length === 1 && ESCORT.joins.includes(bosses[0]);
    return alone && lap >= ESCORT.fromLap ? [...bosses, ESCORT.boss] : bosses;
}

/** A mission: the sectors of its map, from its start to its goal. */
export class MapRoute {
    kind = 'mission';

    /** @param {Object} mission an entry of MISSIONS */
    constructor(mission = MISSIONS[0]) {
        this.mission = mission;
        /** how deep in the game its first stage counts, for the pace and the bosses */
        this.depth = mission.depth;
    }

    /** @returns {Stop} */
    get start() {
        return sectorStop(this.mission.start);
    }

    /** @returns {{up: Stop, down: Stop} | null} null at the goal */
    ways(stop) {
        const both = ways(stop.id);
        return both && { up: sectorStop(both.up), down: sectorStop(both.down) };
    }

    /** How hard a stage this deep is: the curve the missions were balanced on. */
    threat(depth) {
        return missionThreat(depth);
    }
}

/**
 * SURVIVOR: no end and no map. The worlds of the missions come in turn,
 * CHECKPOINT.every stages each, the last of which ends at a checkpoint; the
 * fork moves the ship one altitude up or down, kept from world to world.
 * It gets harder with no end (see THREAT); from the second lap of the
 * worlds a lone flying boss brings an escort (see ESCORT).
 */
export class SurvivorRoute {
    kind = 'survivor';
    depth = 0;
    #worlds;
    #every;

    /** @param {Object[]} [worlds] the missions whose worlds it flies, in turn */
    constructor(worlds = MISSIONS, { every = CHECKPOINT.every } = {}) {
        this.#worlds = worlds;
        this.#every = every;
    }

    /** The first world, at the altitude of its mission's start. @returns {Stop} */
    get start() {
        const [first] = this.#worlds;
        return this.#stop(1, first, rowOf(first.start));
    }

    /** One row up and one down; past a checkpoint, in the next world. @returns {{up: Stop, down: Stop}} */
    ways(stop) {
        const index = this.#worlds.indexOf(stop.mission);
        const world = stop.checkpoint ? this.#worlds[(index + 1) % this.#worlds.length] : stop.mission;
        const last = world.bands.length - 1;
        const row = Math.min(stop.row, last);
        const number = stop.number + 1;
        return { up: this.#stop(number, world, Math.max(0, row - 1)), down: this.#stop(number, world, Math.min(last, row + 1)) };
    }

    /** How hard a stage this deep is, on the stop's lap: SURVIVOR's own curve. */
    threat(depth, stop) {
        return survivorThreat(depth, stop.lap);
    }

    /** @returns {Stop} */
    #stop(number, mission, row) {
        const band = bandById(mission.bands[row]);
        const left = (this.#every - (number % this.#every)) % this.#every;
        const lap = Math.floor((number - 1) / (this.#every * this.#worlds.length));
        return {
            id: `S${number}`,
            number,
            lap,
            mission,
            row,
            band,
            goal: false,
            bosses: escorted([band.boss].flat(), lap),
            title: `STAGE ${number}`,
            label: String(number),
            short: String(number),
            aim: { name: 'CHECKPOINT', left },
            talents: left === 0,
            checkpoint: left === 0,
        };
    }
}
