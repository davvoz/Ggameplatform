import { CHECKPOINT } from '../config/Survivor.js';

/**
 * What the game needs from the outside world. The game depends only on this
 * contract: it runs the same on the platform and alone, and another platform
 * touches a single class.
 *
 * @typedef {Object} RunReport a SURVIVOR run, for the weekly ranking
 * @property {number} score
 * @property {number} stages the stages reached
 * @property {number} kills
 * @property {number} bestChain
 * @property {number} bestCombo
 * @property {number} time seconds flown
 *
 * @typedef {Object} PlatformGateway
 * @property {(callbacks: {onPause: Function, onResume: Function}) => void} onLifecycle
 * @property {() => Promise<void>} connect
 * @property {() => Promise<number>} loadBest
 * @property {(score: number) => void} saveBest
 * @property {() => void} startRun
 * @property {(report: RunReport) => void} finishRun
 * @property {() => void} toggleFullscreen
 */

/** What the server keeps of a run: the quests add these numbers up. */
export function runDetails({ stages, kills, bestChain, bestCombo, time }) {
    const cleared = Math.max(0, stages - 1);
    return {
        stages,
        stages_cleared: cleared,
        checkpoints: Math.floor(cleared / CHECKPOINT.every),
        enemies_defeated: kills,
        best_chain: bestChain,
        best_combo: bestCombo,
        seconds: Math.round(time),
    };
}
