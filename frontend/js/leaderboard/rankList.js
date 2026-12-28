/**
 * Ranking rows of the leaderboards: a rank chip (gold, silver and bronze for the
 * first three), the avatar, the name with a line of details under it, the score.
 * Pure string building: the caller passes the avatar HTML and the details.
 */

const MEDALS = ['gold', 'silver', 'bronze'];
const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/**
 * @param {unknown} text
 * @returns {string} the text, safe inside HTML and attribute values
 */
export function escapeHtml(text) {
    return String(text ?? '').replaceAll(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}

/**
 * @param {number} rank
 * @returns {'gold'|'silver'|'bronze'|null}
 */
export function medalFor(rank) {
    return MEDALS[rank - 1] ?? null;
}

/**
 * @param {unknown} value
 * @returns {string} 12,345
 */
export function formatNumber(value) {
    return (Number(value) || 0).toLocaleString('en-US');
}

/**
 * Prize chips: coins first, then STEEM.
 * @param {{coins?: number, steem?: number}} reward
 * @returns {string} HTML, empty without a prize
 */
export function rewardChips({ coins = 0, steem = 0 } = {}) {
    const chips = [];
    if (coins > 0) chips.push(`<span class="lx-prize lx-prize--coins">${formatNumber(coins)} coins</span>`);
    if (steem > 0) chips.push(`<span class="lx-prize lx-prize--steem">${steem} STEEM</span>`);
    return chips.join('');
}

/**
 * One ranking row: a link to the player's profile (plain when the player has none).
 * @param {Object} row
 * @param {number} row.rank
 * @param {string} row.name
 * @param {string} row.avatarHTML - trusted HTML from SteemAvatarService
 * @param {number} row.score
 * @param {string} [row.userId]
 * @param {boolean} [row.isMe] - the signed-in player: highlighted, marked "You"
 * @param {string} [row.details] - trusted HTML under the name (games, prizes)
 * @returns {string} HTML
 */
export function renderRankRow({ rank, name, avatarHTML, score, userId = '', isMe = false, details = '' }) {
    const medal = medalFor(rank);
    const classes = ['lx-rank-row', medal && `lx-rank-row--${medal}`, isMe && 'is-me'].filter(Boolean).join(' ');
    const you = isMe ? ' <span class="lx-rank-you">You</span>' : '';
    const detailLine = details ? `<span class="lx-rank-details">${details}</span>` : '';
    const open = userId ? `a href="#/user/${encodeURIComponent(userId)}"` : 'div';
    return `
        <${open} class="${classes}">
            <span class="lx-rank-num">${rank}</span>
            <span class="lx-rank-avatar">${avatarHTML}</span>
            <span class="lx-rank-who">
                <span class="lx-rank-name"><span class="lx-rank-name-text">${escapeHtml(name || 'Anonymous')}</span>${you}</span>
                ${detailLine}
            </span>
            <span class="lx-rank-score">${formatNumber(score)}</span>
        </${userId ? 'a' : 'div'}>`;
}

/**
 * @param {string[]} rows - HTML of each row
 * @returns {string} HTML
 */
export function renderRankList(rows) {
    return `<div class="lx-rank-list">${rows.join('')}</div>`;
}
