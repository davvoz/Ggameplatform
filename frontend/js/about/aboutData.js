/**
 * What the About page reads: version.json (version, build, changelog) and the
 * game list. Each one is optional: a failure gives null and the page goes on.
 */

import { fetchGames } from '../api.js';

async function fetchVersion() {
    const response = await fetch('/version.json');
    if (!response.ok) throw new Error(`version.json: HTTP ${response.status}`);
    return response.json();
}

function orNull(promise, what) {
    return promise.catch((error) => {
        console.error(`[About] ${what} not available`, error);
        return null;
    });
}

/** @returns {Promise<{version: Object|null, games: Array|null}>} */
export async function fetchAbout() {
    const [version, games] = await Promise.all([
        orNull(fetchVersion(), 'version'),
        orNull(fetchGames(), 'games'),
    ]);
    return { version, games };
}
