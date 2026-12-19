const URL = '/api/chainvaders/me/stars';

/**
 * The stars of the player, kept on the server (backend chainvaders_be).
 * Every call answers and never throws: null when there is nobody to ask.
 */
export class LevelsServer {
    #fetch;

    /** @param {typeof fetch} [fetchImpl] */
    constructor(fetchImpl = globalThis.fetch?.bind(globalThis)) {
        this.#fetch = fetchImpl;
    }

    /** @returns {Promise<Record<string, number> | null>} best stars of each level won */
    load() {
        return this.#ask({});
    }

    /** The server keeps the best of what it has and of these. @returns {Promise<Record<string, number> | null>} */
    save(stars) {
        return this.#ask({ method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stars }) });
    }

    async #ask(options) {
        try {
            const response = await this.#fetch(URL, { credentials: 'same-origin', ...options });
            return response.ok ? (await response.json()).stars : null;
        } catch {
            return null;
        }
    }
}
