import { BOSS } from '../config/Bosses.js';
import { SPAWN } from '../config/Enemies.js';
import { DEPTH } from '../config/Stages.js';
import { THREAT } from '../config/Survivor.js';
import { HEART } from '../config/Tuning.js';

/**
 * How hard a stage is, this deep in a run. A route says which curve it
 * flies (see routes.js): the missions keep the one they were balanced on,
 * SURVIVOR has its own, made to end a run.
 *
 * @typedef {Object} Threat
 * @property {number} pace how much faster than listed the enemies are
 * @property {number} waveCut seconds taken off the gap between two waves
 * @property {number} waveFloor the shortest gap between two waves
 * @property {number} twin the chance that a wave brings a second group with it
 * @property {number} armor hit points added to every enemy that is not a boss
 * @property {number} fire how many times quicker the enemies' guns reload
 * @property {number} guns added to the chance of a gun on a free pad
 * @property {boolean} hangars whether hangars may stand on the pads
 * @property {number} heartEvery seconds of flight with a missing heart before one comes
 * @property {number} checkpointHeal hearts mended at a checkpoint
 * @property {boolean} bandHeal whether the stages that mend a heart still do
 * @property {BossPower} boss
 *
 * @typedef {{hp: number, pace: number}} BossPower how many times its listed
 *   hit points a boss has, and how many times sooner its attacks come
 */

/** The bosses of the missions: deeper, a little tougher and a little quicker. */
export function bossPower(level) {
    return { hp: 1 + level * BOSS.hpPerLevel, pace: 1 + level * BOSS.pacePerLevel };
}

/** @returns {Threat} the curve the missions were balanced on */
export function missionThreat(depth) {
    return {
        pace: 1 + depth * DEPTH.pace,
        waveCut: depth * DEPTH.waves,
        waveFloor: SPAWN.waveEveryMin,
        twin: 0,
        armor: 0,
        fire: 1,
        guns: depth * DEPTH.guns,
        hangars: depth > 0,
        heartEvery: HEART.every,
        checkpointHeal: 0,
        bandHeal: true,
        boss: bossPower(depth),
    };
}

/** Grows by `per` each stage from stage `from` (0 the first), up to `max`. */
function ramp({ per, from = 0, max = Infinity }, depth) {
    return Math.min(max, Math.max(0, depth - from) * per);
}

/**
 * SURVIVOR never stops getting harder. The waves thicken first; once they
 * come as often as the missions' fastest, their gap goes on shrinking, they
 * come two by two more and more often, the guns fire quicker and the
 * enemies grow armour. The bosses hit harder rather than last longer, and
 * the mending dries up.
 * @param {number} depth stages flown before this one
 * @param {number} lap times every world has been flown before this stage
 * @returns {Threat}
 */
export function survivorThreat(depth, lap) {
    const { pace, waves, crowd, twin, armor, fire, guns, boss, heart, heal } = THREAT;
    return {
        pace: 1 + ramp(pace, depth),
        waveCut: ramp(waves, depth),
        waveFloor: SPAWN.waveEveryMin - ramp(crowd, depth),
        twin: ramp(twin, depth),
        armor: Math.floor(ramp(armor, depth)),
        fire: 1 + ramp(fire, depth),
        guns: ramp(guns, depth),
        hangars: depth > 0,
        heartEvery: HEART.every * (1 + ramp(heart, depth)),
        checkpointHeal: lap < heal.checkpointLaps ? heal.checkpoint : 0,
        bandHeal: lap < heal.bandLaps,
        boss: { hp: 1 + ramp(boss.hp, depth), pace: 1 + ramp(boss.pace, depth) },
    };
}
