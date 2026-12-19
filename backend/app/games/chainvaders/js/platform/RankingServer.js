const URL = '/api/chainvaders/ranking';

/**
 * @typedef {Object} Place
 * @property {number} rank
 * @property {string} name
 * @property {string | null} steem the Steem name, for the avatar
 * @property {number} score
 * @property {boolean} me
 *
 * @typedef {Object} Ranking the platform's weekly leaderboard of this game
 * @property {Place[]} entries the first places
 * @property {Place | null} me the player's own, also when it is beyond them
 * @property {number} players
 * @property {number} paid how many places win
 * @property {boolean} ranked false for a guest, whose scores are not in the ranking
 */

/** The ranking of the week, from the game's own server (backend chainvaders_be). */
export class RankingServer {
    #fetch;

    /** @param {typeof fetch} [fetchImpl] */
    constructor(fetchImpl = globalThis.fetch?.bind(globalThis)) {
        this.#fetch = fetchImpl;
    }

    /** Never throws: null when there is nobody to ask. @returns {Promise<Ranking | null>} */
    async load() {
        try {
            const response = await this.#fetch(URL, { credentials: 'same-origin' });
            return response.ok ? await response.json() : null;
        } catch {
            return null;
        }
    }
}
