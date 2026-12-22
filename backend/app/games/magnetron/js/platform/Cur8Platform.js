import { runDetails } from './PlatformGateway.js';

/** alone, with no platform around it, the game must not wait for long */
const CONNECT_TIMEOUT = 2500;

/**
 * The platform through its SDK. Every call fails soft: without a server the
 * game works, it only misses the leaderboard.
 *
 * @implements {import('./PlatformGateway.js').PlatformGateway}
 */
export class Cur8Platform {
    #sdk = globalThis.PlatformSDK ?? null;
    #lifecycle = { onPause: () => {}, onResume: () => {} };

    onLifecycle(callbacks) {
        this.#lifecycle = callbacks;
    }

    async connect() {
        if (!this.#sdk) return;
        try {
            await this.#sdk.init({
                onPause: () => this.#lifecycle.onPause(),
                onResume: () => this.#lifecycle.onResume(),
                timeout: CONNECT_TIMEOUT,
            });
        } catch (error) {
            console.error('[Magnetron] SDK init failed', error);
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
        this.#sdk?.resetSession().catch((error) => console.error('[Magnetron] session reset failed', error));
    }

    /**
     * The whole screen and back: the SDK asks the platform (its frame, and the
     * iOS fallback); alone, the page asks the browser.
     */
    toggleFullscreen() {
        if (this.#sdk?.toggleFullscreen) this.#sdk.toggleFullscreen();
        else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else document.documentElement.requestFullscreen?.().catch(() => {});
    }

    /** @param {import('./PlatformGateway.js').RunReport} report */
    finishRun(report) {
        this.#sdk?.gameOver(report.score, { extra_data: runDetails(report) });
    }
}
