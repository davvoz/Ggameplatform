const BALANCE_TIMEOUT_MS = 3000;
const BALANCE_RETRY_MS = [400, 1200];

/**
 * PlatformCoinService — Thin adapter for platform coin operations.
 *
 * Responsibilities:
 *   • Fetch user balance
 *   • Spend coins (with server-side validation)
 *   • Cache balance locally to minimise round-trips
 *
 * Follows the same pattern used by the "seven" game's PlatformSDKAdapter
 * but scoped to the coin features only, keeping it lightweight & reusable.
 */
class PlatformCoinService {
    /** @type {number|null} */
    _balance = null;
    /** @type {string|null} */
    _userId = null;

    // ──────────────────────── Init ────────────────────────

    /** Resolve the userId from the platform config chain. */
    _ensureUserId() {
        if (this._userId) return this._userId;

        // 1. globalThis.platformConfig (set by PlatformSDK on config event)
        if (globalThis.platformConfig?.userId) {
            this._userId = globalThis.platformConfig.userId;
            return this._userId;
        }

        // 2. PlatformSDK.getConfig()
        if (typeof PlatformSDK !== 'undefined' && PlatformSDK.getConfig) {
            const cfg = PlatformSDK.getConfig();
            if (cfg?.userId) {
                this._userId = cfg.userId;
                return this._userId;
            }
        }

        // 3. localStorage fallback
        const stored = localStorage.getItem('platformUserId');
        if (stored) {
            this._userId = stored;
            return this._userId;
        }

        return null;
    }

    /** True when the platform provides a userId (coins are available). */
    isAvailable() {
        return Boolean(this._ensureUserId());
    }

    // ──────────────────────── Balance ────────────────────────

    /**
     * Fetch the current coin balance from the server, trying again if it fails.
     * @returns {Promise<number|null>} Balance, else the last known one, or null when never read.
     */
    async fetchBalance() {
        for (const delay of [0, ...BALANCE_RETRY_MS]) {
            if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
            const balance = await this._readBalance();
            if (balance !== null) {
                this._balance = balance;
                break;
            }
        }
        return this._balance;
    }

    async _readBalance() {
        const userId = this._ensureUserId();
        if (!userId) return null;
        try {
            const res = await fetch(`/api/coins/${userId}/balance`, {
                credentials: 'include',
                signal: AbortSignal.timeout(BALANCE_TIMEOUT_MS)
            });
            if (!res.ok) return null;
            const data = await res.json();
            return Number.isFinite(data.balance) ? data.balance : null;
        } catch {
            return null;
        }
    }

    /** Cached balance, null when it was never read. */
    get balance() {
        return this._balance;
    }

    // ──────────────────────── Spend ────────────────────────

    /**
     * Attempt to spend `amount` coins.
     * @param {number} amount
     * @param {string} description  Human-readable reason.
     * @returns {Promise<boolean>} true if the transaction succeeded.
     */
    async spendCoins(amount, description = 'Perk reroll') {
        const userId = this._ensureUserId();
        if (!userId) return false;

        try {
            const res = await fetch(`/api/coins/${userId}/spend`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    amount,
                    transaction_type: 'game_bet',
                    source_id: 'space_shooter_2',
                    description
                })
            });

            if (!res.ok) return false;

            const transaction = await res.json().catch(() => null);
            if (Number.isFinite(transaction?.balance_after)) this._balance = transaction.balance_after;
            else if (this._balance !== null) this._balance -= amount;
            return true;
        } catch {
            return false;
        }
    }
}

export default PlatformCoinService;
