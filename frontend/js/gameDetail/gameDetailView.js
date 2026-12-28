/**
 * What the game page shows, as pure functions (no DOM, no network): the chips and
 * the line under the title, the three weekly numbers, the rows of the weekly
 * ranking with the signed-in player, the prize pool, the game's quests and the
 * facts of the About section.
 */

import { formatEndsIn, timeUntilReset } from '../home/weeklyClock.js';

/** Rows of the weekly ranking shown before the signed-in player's own row. */
export const BOARD_VISIBLE = 10;

const SECTION_LABELS = { leaderboard: 'Leaderboard', quests: 'Quests', about: 'About' };

/** @param {{status?: {status_code?: string}}} game */
export function isRanked(game) {
    return game?.status?.status_code === 'ranked';
}

/**
 * Small chips over the title: status, orientation, category. Empty values are left out.
 * @returns {string[]} e.g. ["Ranked", "Landscape", "Arcade"]
 */
export function gameChips(game) {
    const chips = [];
    for (const word of [game?.status?.status_name, screenOf(game), game?.category]) {
        const chip = capitalize(String(word ?? '').trim());
        const known = chips.some((other) => other.toLowerCase() === chip.toLowerCase());
        if (chip && !known) chips.push(chip);
    }
    return chips;
}

/**
 * The line under the title: the tags that the chips do not already say.
 * @returns {string} "shooter · pixel-art · one-finger · bosses"
 */
export function gameSubtitle(game, max = 4) {
    const said = new Set(gameChips(game).map((chip) => chip.toLowerCase()));
    return (game?.tags ?? [])
        .map((tag) => String(tag).trim())
        .filter((tag) => tag && !said.has(tag.toLowerCase()))
        .slice(0, max)
        .join(' · ');
}

/**
 * The three numbers under the title of a ranked game.
 * @param {{score?: number, rank?: number}|null} standing - the player's row this week, if any
 * @param {number} [now]
 * @returns {{label: string, value: string}[]}
 */
export function weekStats(standing, now = Date.now()) {
    const played = Boolean(standing?.rank);
    return [
        { label: 'Week best', value: played ? formatScore(standing.score) : '—' },
        { label: 'Week rank', value: played ? `#${standing.rank}` : '—' },
        { label: 'Ends in', value: formatEndsIn(timeUntilReset(now)) },
    ];
}

/**
 * Rows of the weekly ranking: the first `visible` entries, then, when the player
 * ranks lower, a gap and their own row.
 * @param {Object[]} entries - weekly leaderboard, best first
 * @param {{userId?: string, standing?: {score?: number, rank?: number}|null}} me
 * @returns {({kind: 'entry', entry: Object, isMe: boolean}|{kind: 'gap'}|{kind: 'me', rank: number, score: number})[]}
 */
export function boardRows(entries, { userId = '', standing = null } = {}, visible = BOARD_VISIBLE) {
    const shown = entries.slice(0, visible);
    const rows = shown.map((entry) => ({ kind: 'entry', entry, isMe: Boolean(userId) && entry.user_id === userId }));
    const listed = rows.some((row) => row.isMe);
    if (listed || !standing?.rank || standing.rank <= shown.length) return rows;
    if (standing.rank > shown.length + 1) rows.push({ kind: 'gap' });
    rows.push({ kind: 'me', rank: standing.rank, score: Number(standing.score) || 0 });
    return rows;
}

/**
 * Prize of one rank, from the reward bands of the game.
 * @returns {{coins: number, steem: number}|null}
 */
export function rewardForRank(rewards, rank, steemEnabled) {
    const band = (rewards ?? []).find((r) => rank >= r.rank_start && rank <= r.rank_end);
    if (!band) return null;
    return { coins: Number(band.coin_reward) || 0, steem: steemEnabled ? Number(band.steem_reward) || 0 : 0 };
}

/**
 * Everything the week pays out, summed over every rank of every band.
 * @returns {{coins: number, steem: number}}
 */
export function prizePool(rewards, steemEnabled) {
    return (rewards ?? []).reduce((pool, band) => {
        const places = Math.max(0, (Number(band.rank_end) || 0) - (Number(band.rank_start) || 0) + 1);
        pool.coins += places * (Number(band.coin_reward) || 0);
        if (steemEnabled) pool.steem += places * (Number(band.steem_reward) || 0);
        return pool;
    }, { coins: 0, steem: 0 });
}

/**
 * "1,500 coins · 6 STEEM", or an empty string when the week pays nothing.
 * @param {{coins: number, steem: number}} pool
 */
export function prizePoolText({ coins, steem }) {
    const parts = [];
    if (coins > 0) parts.push(`${formatScore(coins)} coins`);
    if (steem > 0) parts.push(`${roundSteem(steem)} STEEM`);
    return parts.join(' · ');
}

/**
 * The quests of this game, those ready to claim first, then in progress, claimed last.
 * @param {Object[]} quests - user quests with config.game_id and progress
 */
export function questsForGame(quests, gameId) {
    return (quests ?? [])
        .filter((quest) => quest?.config?.game_id === gameId)
        .map((quest, order) => ({ quest, order, state: questState(quest) }))
        .sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state] || a.order - b.order)
        .map(({ quest, state }) => ({ quest, state }));
}

const STATE_ORDER = { ready: 0, active: 1, claimed: 2 };

/** @returns {'ready'|'active'|'claimed'} */
export function questState(quest) {
    const progress = quest?.progress ?? {};
    if (progress.is_claimed === true || progress.is_claimed === 1) return 'claimed';
    if (progress.is_completed === true || progress.is_completed === 1) return 'ready';
    return 'active';
}

/** Share of the target reached, 0–100. */
export function questPercent(quest) {
    const target = Number(quest?.target_value) || 0;
    if (target <= 0) return 0;
    const current = Number(quest?.progress?.current_progress) || 0;
    return Math.min(100, Math.max(0, Math.round((current / target) * 100)));
}

/**
 * Sections of the page, in order: the ranking only for ranked games, the quests
 * only when the game has some, About always.
 * @returns {{id: string, label: string}[]}
 */
export function pageSections(game, questCount) {
    const ids = [];
    if (isRanked(game)) ids.push('leaderboard');
    if (questCount > 0) ids.push('quests');
    ids.push('about');
    return ids.map((id) => ({ id, label: SECTION_LABELS[id] }));
}

/**
 * Lines of the About section that the game declares.
 * @returns {{label: string, value: string}[]}
 */
export function aboutFacts(game) {
    const facts = [
        ['Made by', game?.author],
        ['Version', game?.version],
        ['Category', capitalize(game?.category ?? '')],
        ['Screen', capitalize(screenOf(game))],
        ['Plays', Number(game?.metadata?.playCount) > 0 ? formatScore(game.metadata.playCount) : ''],
    ];
    return facts
        .filter(([, value]) => value)
        .map(([label, value]) => ({ label, value: String(value) }));
}

/**
 * Lists of the About section: game modes and features, when the game declares them.
 * @returns {{title: string, items: string[]}[]}
 */
export function aboutLists(game) {
    const lists = [
        ['Modes', game?.metadata?.modes],
        ['Features', game?.metadata?.features],
    ];
    return lists
        .map(([title, items]) => ({ title, items: (Array.isArray(items) ? items : []).map(String).filter(Boolean) }))
        .filter((list) => list.items.length > 0);
}

/** @returns {string} 12,345 */
export function formatScore(value) {
    return Math.round(Number(value) || 0).toLocaleString('en-US');
}

function roundSteem(value) {
    return Number(value.toFixed(3)).toString();
}

/** "landscape" or "portrait"; a game that runs either way ("any") says nothing. */
function screenOf(game) {
    const orientation = String(game?.metadata?.orientation ?? '').trim().toLowerCase();
    return orientation === 'any' ? '' : orientation;
}

function capitalize(word) {
    return word ? word.charAt(0).toUpperCase() + word.slice(1) : '';
}
