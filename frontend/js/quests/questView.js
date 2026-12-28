/**
 * What the quests page shows, as pure functions (no DOM, no network):
 * which quests a filter keeps, what is waiting to be claimed, game group titles,
 * prize chips and the texts of each card.
 */

const EMPTY_TEXTS = {
    platform: 'No platform quests available',
    games: 'No game quests available',
    ready: 'No rewards to claim',
    claimed: 'No claimed quests yet'
};

/**
 * @param {unknown} value
 * @returns {string} 12,345 (whole numbers, thousands commas)
 */
function formatCount(value) {
    return Math.floor(Number(value) || 0).toLocaleString('en-US');
}

/**
 * A quest belongs to a game when its config names one; the DOM keeps the id as
 * text, so "null" and "undefined" mean no game too.
 * @param {unknown} gameId
 */
export function hasGame(gameId) {
    return Boolean(gameId) && gameId !== 'null' && gameId !== 'undefined';
}

/**
 * Whether a card stays visible under a filter. Claimed quests show only under "claimed".
 * @param {'platform'|'games'|'ready'|'claimed'} filter
 * @param {{status: 'active'|'ready'|'claimed', gameId: unknown}} card
 */
export function matchesFilter(filter, { status, gameId }) {
    if (status === 'claimed') return filter === 'claimed';
    switch (filter) {
        case 'games': return hasGame(gameId);
        case 'platform': return !hasGame(gameId);
        case 'ready': return status === 'ready';
        default: return false;
    }
}

/**
 * Completed and not claimed yet (the backend sends is_claimed as a boolean or 0/1)
 * @param {{progress?: {is_completed?: boolean, is_claimed?: boolean|number}}} quest
 */
export function isReadyToClaim(quest) {
    const progress = quest.progress || {};
    return progress.is_completed === true && progress.is_claimed !== true && progress.is_claimed !== 1;
}

/**
 * XP waiting in the quests ready to claim
 * @param {Object[]} quests
 * @returns {number}
 */
export function xpToClaim(quests) {
    return quests.filter(isReadyToClaim).reduce((sum, quest) => sum + (Number(quest.xp_reward) || 0), 0);
}

/**
 * Title of a game group: the catalog title, or the id made readable ("apex_drive" → "Apex Drive")
 * @param {string} gameId
 * @param {Map<string, string>} titles - game_id → title
 */
export function gameTitle(gameId, titles) {
    const known = titles.get(gameId);
    if (known) return known;
    return String(gameId ?? '')
        .split(/[_-]+/)
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

/**
 * @param {number} current
 * @param {number} target
 * @returns {string} "40 / 1,000"
 */
export function progressText(current, target) {
    return `${formatCount(current)} / ${formatCount(target)}`;
}

/**
 * Prize chips of a quest: XP, then coins when it pays any
 * @param {number} xp
 * @param {number} coins
 * @returns {string} HTML
 */
export function questPrizeChips(xp, coins) {
    const chips = [`<span class="lx-prize lx-prize--xp">${formatCount(xp)} XP</span>`];
    if (coins > 0) chips.push(`<span class="lx-prize lx-prize--coins">${formatCount(coins)} coins</span>`);
    return chips.join('');
}

/**
 * @param {string} filter
 * @returns {string} what an empty filter says
 */
export function emptyFilterText(filter) {
    return EMPTY_TEXTS[filter] || 'No quests available';
}
