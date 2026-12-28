/**
 * Network side of the profile page. Every call resolves to a fallback value on
 * failure, so one broken request empties its own part of the page, not the page.
 */

import { fetchGames } from '../api.js';
import LeaderboardAPI from '../LeaderboardAPI.js';
import { apiUrl, steemProfileService, fetchMultiplierBreakdown } from './cur8Support.js';

const RECENT_SESSIONS = 60;
const TX_BATCH = 1000;

async function getJson(path, init) {
    const response = await fetch(`${apiUrl()}${path}`, init);
    if (!response.ok) {
        const error = new Error(`HTTP ${response.status}`);
        error.status = response.status;
        error.body = await response.json().catch(() => ({}));
        throw error;
    }
    return response.json();
}

const id = (value) => encodeURIComponent(value);

/** @returns {Promise<Object|null>} the user, null when there is none with this id */
export async function fetchUser(userId) {
    try {
        const data = await getJson(`/users/${id(userId)}`);
        return data.user ?? null;
    } catch (error) {
        if (error.status === 404) return null;
        throw error;
    }
}

/**
 * Everything under the name, loaded together.
 * @returns {Promise<{level, sessions, sessionCount, coins, standings, games}>}
 */
export async function fetchProfileExtras(userId) {
    const [level, sessionData, coins, standings, games] = await Promise.all([
        getJson(`/api/levels/${id(userId)}`).catch(() => null),
        getJson(`/users/${id(userId)}/sessions?limit=${RECENT_SESSIONS}`).catch(() => null),
        fetchCoins(userId),
        LeaderboardAPI.getUserWeeklyStandings(userId).catch(() => null),
        fetchGameIndex(),
    ]);
    return {
        level,
        sessions: sessionData?.sessions ?? [],
        sessionCount: Number(sessionData?.count) || 0,
        coins,
        standings: standings?.success ? standings : null,
        games,
    };
}

/** The coin balance, null on failure. */
export function fetchCoins(userId) {
    return getJson(`/api/coins/${id(userId)}/balance`).then((d) => Number(d.balance) || 0).catch(() => null);
}

/** game_id → {title, thumbnail}, for the names and pictures of the recent games. */
export async function fetchGameIndex() {
    try {
        const games = await fetchGames();
        return new Map((games ?? []).map((g) => [g.game_id, { title: g.title, thumbnail: g.thumbnail }]));
    } catch {
        return new Map();
    }
}

/** Avatar, cover and bio of a Steem account (null when it cannot be read). */
export function fetchSteemProfile(steemName) {
    if (!steemName) return Promise.resolve(null);
    return steemProfileService.fetchProfile(steemName).catch(() => null);
}

/** The multiplier breakdown, null on failure. */
export function fetchBreakdown(userId) {
    return fetchMultiplierBreakdown(userId).catch(() => null);
}

/** Quest rewards ever claimed, counted from the coin transactions (null on failure). */
export async function countQuestClaims(userId) {
    let total = 0;
    try {
        for (let offset = 0; ; offset += TX_BATCH) {
            const batch = await getJson(`/api/coins/${id(userId)}/transactions?limit=${TX_BATCH}&offset=${offset}`);
            total += batch.filter((tx) => tx.transaction_type === 'quest_reward').length;
            if (batch.length < TX_BATCH) return total;
        }
    } catch {
        return total > 0 ? total : null;
    }
}

/** Whether the share-on-Steem post is allowed now (null on failure). */
export function fetchPostAvailability(userId) {
    return getJson(`/api/steem/post-availability/${id(userId)}`).catch(() => null);
}

// Connections between players: the server knows who is asking from the session cookie

export function fetchConnection(otherId) {
    return getJson(`/api/private-messages/connections/status?other_id=${id(otherId)}`).catch(() => null);
}

/** @returns {Promise<string>} '' when sent, else the reason it was refused */
export async function requestConnection(otherId) {
    try {
        await getJson(`/api/private-messages/connections/request?receiver_id=${id(otherId)}`, { method: 'POST' });
        return '';
    } catch (error) {
        return error.body?.detail || 'Could not send the request';
    }
}

/** @returns {Promise<string>} '' when removed, else the reason */
export async function removeConnection(connectionId) {
    try {
        await getJson(`/api/private-messages/connections/${id(connectionId)}`, { method: 'DELETE' });
        return '';
    } catch (error) {
        return error.body?.detail || 'Could not remove the connection';
    }
}
