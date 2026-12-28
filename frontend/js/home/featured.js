/**
 * Which games the home hero carousel shows: the ones paying STEEM this week,
 * or the newest ranked games in a week that pays none.
 * Pure: no DOM, no network, so it can be tested on its own.
 */
import { prizePool, prizePoolText } from '../gameDetail/gameDetailView.js';

export const NEW_FOR_DAYS = 21;
export const FALLBACK_COUNT = 2;

const DAY_MS = 24 * 60 * 60 * 1000;

function createdAt(game) {
    const time = Date.parse(game?.created_at ?? '');
    return Number.isNaN(time) ? 0 : time;
}

/** True while the game is younger than NEW_FOR_DAYS. */
export function isNewGame(game, now = Date.now()) {
    const time = createdAt(game);
    return time > 0 && now - time < NEW_FOR_DAYS * DAY_MS;
}

/**
 * The ranked games whose weekly winners are paid in STEEM.
 * @param {Array<object>} games - games as /games/list returns them
 */
export function steemPaidGames(games) {
    return (games ?? []).filter((game) => game?.status?.status_code === 'ranked' && game.steem_rewards_enabled);
}

/** The STEEM a game pays this week: its own reward bands, or the global ones if it has none. */
function steemPool(gameId, rewards) {
    const own = rewards.filter((band) => band.game_id === gameId);
    const bands = own.length > 0 ? own : rewards.filter((band) => !band.game_id);
    return prizePool(bands, true).steem;
}

function toSlide(game, steem, now) {
    return {
        id: game.game_id,
        title: game.title,
        description: game.description ?? '',
        thumbnail: game.thumbnail ?? '',
        isNew: isNewGame(game, now),
        paysSteem: Boolean(game.steem_rewards_enabled),
        prize: prizePoolText({ coins: 0, steem }),
    };
}

/**
 * The richest prize first, then the newest game.
 * @param {Array<object>} games - games as /games/list returns them
 * @param {Array<object>} [rewards] - reward bands of every game, from /api/leaderboard/rewards-config
 * @returns {Array<{id: string, title: string, description: string, thumbnail: string,
 *   isNew: boolean, paysSteem: boolean, prize: string}>} `prize` is "7 STEEM", or empty when unknown
 */
export function pickFeatured(games, rewards = [], now = Date.now()) {
    const paid = steemPaidGames(games);
    if (paid.length > 0) {
        return paid
            .map((game) => ({ game, steem: steemPool(game.game_id, rewards) }))
            .sort((a, b) => b.steem - a.steem || createdAt(b.game) - createdAt(a.game))
            .map(({ game, steem }) => toSlide(game, steem, now));
    }
    return (games ?? [])
        .filter((game) => game?.status?.status_code === 'ranked')
        .sort((a, b) => createdAt(b) - createdAt(a))
        .slice(0, FALLBACK_COUNT)
        .map((game) => toSlide(game, 0, now));
}
