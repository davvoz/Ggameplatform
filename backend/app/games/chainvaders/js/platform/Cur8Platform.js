import { levelUpLines, runDetails, xpLines } from './PlatformGateway.js';

const GAME_ID = 'chainvaders';
const LEADER_URL = `/api/leaderboard/weekly?game_id=${GAME_ID}&limit=1`;
/** alone, with no platform around it, the game must not wait for long */
const CONNECT_TIMEOUT = 2500;

/**
 * The platform through its SDK and public endpoints. Every call fails soft:
 * without a server the game works, it only misses the leaderboard.
 *
 * @implements {import('./PlatformGateway.js').PlatformGateway}
 */
export class Cur8Platform {
    #sdk = globalThis.PlatformSDK ?? null;
    #lifecycle = { onPause: () => {}, onResume: () => {} };
    #onReward = () => {};

    onLifecycle(callbacks) {
        this.#lifecycle = callbacks;
    }

    onReward(callback) {
        this.#onReward = callback;
    }

    async connect() {
        if (!this.#sdk) return;
        try {
            this.#sdk.on('showXPBanner', once((payload) => this.#reward(xpLines(payload))));
            this.#sdk.on('showLevelUpModal', once((payload) => this.#reward(levelUpLines(payload))));
            await this.#sdk.init({
                onPause: () => this.#lifecycle.onPause(),
                onResume: () => this.#lifecycle.onResume(),
                timeout: CONNECT_TIMEOUT,
            });
        } catch (error) {
            console.error('[Chainvaders] SDK init failed', error);
        }
    }

    async loadBest() {
        try {
            const progress = await this.#sdk?.loadProgress();
            return Number(progress?.best) || 0;
        } catch {
            return 0;
        }
    }

    saveBest(score) {
        this.#sdk?.saveProgress({ best: score });
    }

    /** Opens a session on the server: without it the score of the run is lost. */
    startRun() {
        this.#sdk?.resetSession().catch((error) => console.error('[Chainvaders] session reset failed', error));
    }

    /** @param {import('./PlatformGateway.js').RunReport} report */
    finishRun(report) {
        this.#sdk?.gameOver(report.score, { extra_data: runDetails(report) });
    }

    async loadLeader() {
        try {
            const response = await fetch(LEADER_URL);
            if (!response.ok) return null;
            const { leaderboard } = await response.json();
            const [first] = leaderboard ?? [];
            return first ? { name: first.username, score: first.score } : null;
        } catch {
            return null;
        }
    }

    toggleFullscreen() {
        if (this.#sdk) this.#sdk.toggleFullscreen();
        else if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen?.().catch(() => {});
    }

    #reward(lines) {
        if (lines.length > 0) this.#onReward(lines);
    }
}

/** The SDK fires these events twice with the same object. */
function once(handler) {
    const seen = new WeakSet();
    return (payload) => {
        if (!payload || seen.has(payload)) return;
        seen.add(payload);
        handler(payload);
    };
}
