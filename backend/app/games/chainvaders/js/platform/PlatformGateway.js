/**
 * What the game needs from the outside world. The game depends only on this
 * contract: it runs the same on the platform and alone, and another platform
 * touches a single class.
 *
 * @typedef {Object} RunReport
 * @property {number} score
 * @property {number} wave the last wave reached
 * @property {number} kills
 * @property {number} bestCombo
 * @property {number} bestChain
 * @property {number} ticks
 * @property {number} seed
 *
 * @typedef {Object} Leader the first of this week's leaderboard
 * @property {string} name
 * @property {number} score
 *
 * @typedef {Object} PlatformGateway
 * @property {(callbacks: {onPause: Function, onResume: Function}) => void} onLifecycle
 * @property {(callback: (lines: string[]) => void) => void} onReward XP and levels won
 * @property {() => Promise<void>} connect
 * @property {() => Promise<number>} loadBest
 * @property {(score: number) => void} saveBest
 * @property {() => void} startRun
 * @property {(report: RunReport) => void} finishRun
 * @property {() => Promise<Leader | null>} loadLeader
 * @property {() => void} toggleFullscreen
 */

/** Hits of a combo that count as a feat for the daily quest (the COSMIC! tier). */
const FEAT_HITS = 15;

/** What the server keeps of a run: the quests add these numbers up. */
export function runDetails({ wave, kills, bestCombo, bestChain, ticks, seed }) {
    return {
        wave,
        waves_cleared: wave - 1,
        enemies_defeated: kills,
        best_combo: bestCombo,
        best_chain: bestChain,
        cosmic_runs: bestCombo >= FEAT_HITS ? 1 : 0,
        ticks,
        seed,
    };
}

/** The words for a new level. */
export function levelUpLines({ new_level: level, coins_awarded: coins = 0, user_data: user } = {}) {
    const won = user?.is_anonymous ? 0 : Number(coins) || 0;
    return won > 0 ? [`LEVEL ${level}!`, `+${won} COINS`] : [`LEVEL ${level}!`];
}

/** Small XP keep their decimals, or they would read as zero. */
export function xpLines({ xp_earned: earned } = {}) {
    const xp = Number(earned) || 0;
    return xp > 0 ? [`+${xp.toFixed(1)} XP`] : [];
}
