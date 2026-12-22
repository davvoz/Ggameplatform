const URL = '/api/magnetron/me/missions';

/**
 * The missions of the player, kept on the server (backend magnetron_be).
 * Every call answers and never throws: null when there is nobody to ask.
 */
export class MissionsServer {
    #fetch;

    /** @param {typeof fetch} [fetchImpl] */
    constructor(fetchImpl = globalThis.fetch?.bind(globalThis)) {
        this.#fetch = fetchImpl;
    }

    /** @returns {Promise<Record<string, {won: boolean, best: number}> | null>} by mission number */
    load() {
        return this.#ask({});
    }

    /** The server keeps the best of what it has and of these. @returns {Promise<Record<string, {won: boolean, best: number}> | null>} */
    save(missions) {
        return this.#ask({ method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ missions }) });
    }

    async #ask(options) {
        try {
            const response = await this.#fetch(URL, { credentials: 'same-origin', ...options });
            return response.ok ? (await response.json()).missions : null;
        } catch {
            return null;
        }
    }
}
