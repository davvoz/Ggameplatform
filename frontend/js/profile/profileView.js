/**
 * What the profile page shows, decided from the API data: names, the level,
 * the number tiles, best scores, the week and the recent games.
 * Pure functions: no DOM, no network.
 */

const DAY_MS = 86_400_000;
const LOCALE = 'en-US';

export const BEST_VISIBLE = 5;
export const ACTIVITY_GROUPS = 8;

/**
 * @param {Object} user
 * @returns {string|null} the Steem account name, when the player has one
 */
export function steemNameOf(user) {
    if (!user) return null;
    const direct = user.steemUsername || user.steem_username;
    if (direct) return direct;
    if (user.email?.endsWith('@steem.local')) return user.email.replace('@steem.local', '');
    if (user.username && !user.is_anonymous) return user.username;
    return null;
}

/** "Guest #a1b2c3" for guests, else the Steem or site name. */
export function displayName(user) {
    if (user?.is_anonymous) return `Guest #${String(user.user_id ?? '').slice(-6)}`;
    return steemNameOf(user) || user?.username || 'Player';
}

/** "Guest", "Steem" or "Standard". */
export function accountTypeLabel(user) {
    if (user?.is_anonymous) return 'Guest';
    return steemNameOf(user) ? 'Steem' : 'Standard';
}

/** The letter shown when there is no photo. */
export function initialOf(name) {
    const match = /[\p{L}\p{N}]/u.exec(String(name ?? ''));
    return match ? match[0].toUpperCase() : '?';
}

/** Whole days since the account was made (0 when unknown). */
export function daysSince(createdAt, now = Date.now()) {
    const time = new Date(createdAt ?? Number.NaN).getTime();
    if (Number.isNaN(time)) return 0;
    return Math.max(0, Math.floor((now - time) / DAY_MS));
}

/** "Feb 2026", or '' when unknown. */
export function memberSinceLabel(createdAt) {
    const date = new Date(createdAt ?? Number.NaN);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(LOCALE, { month: 'short', year: 'numeric' });
}

/** "February 1, 2026", or '' when unknown. */
export function memberSinceLong(createdAt) {
    const date = new Date(createdAt ?? Number.NaN);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(LOCALE, { month: 'long', day: 'numeric', year: 'numeric' });
}

/**
 * XP inside the current level, read from old and new backend field names.
 * @param {Object} levelInfo - /api/levels/:id
 * @returns {{xpInLevel: number, xpRequiredForNext: number, xpToNext: number}}
 */
export function calculateXpData(levelInfo) {
    const xpInLevel = levelInfo?.xp_in_level ?? (levelInfo?.current_xp - levelInfo?.xp_current_level || 0);
    const xpRequiredForNext = levelInfo?.xp_required_for_next_level ?? levelInfo?.xp_needed_for_next ?? (levelInfo?.xp_next_level - levelInfo?.xp_current_level);
    const xpToNext = levelInfo?.xp_to_next_level ?? Math.max(0, (xpRequiredForNext || 0) - xpInLevel);
    return { xpInLevel, xpRequiredForNext, xpToNext };
}

/**
 * The level line and its bar.
 * @param {Object|null} levelInfo
 * @returns {{level: number, title: string, percent: number, inLevel: number, needed: number, toNext: number}|null}
 */
export function levelProgress(levelInfo) {
    if (!levelInfo || !Number.isFinite(Number(levelInfo.current_level))) return null;
    const { xpInLevel, xpRequiredForNext, xpToNext } = calculateXpData(levelInfo);
    const needed = Math.max(0, Number(xpRequiredForNext) || 0);
    const inLevel = Math.max(0, Number(xpInLevel) || 0);
    const percent = needed > 0 ? Math.min(100, (inLevel / needed) * 100) : 100;
    return {
        level: Number(levelInfo.current_level),
        title: levelInfo.title || '',
        percent: Math.round(percent * 10) / 10,
        inLevel: Math.floor(inLevel),
        needed: Math.round(needed),
        toNext: Math.ceil(Math.max(0, Number(xpToNext) || 0)),
    };
}

/** "1.53×" */
export function formatMultiplier(value) {
    return `${(Number(value) || 1).toFixed(2)}×`;
}

/**
 * The number tiles under the name. The player's own page links Coins to the
 * wallet and Multiplier to its breakdown, and counts claimed quests; another
 * player's page shows the login streak instead.
 * @param {Object} data
 * @param {boolean} data.own
 * @param {number|null} data.coins - null while unknown
 * @param {number} data.multiplier
 * @param {number} data.sessions
 * @param {number} data.games
 * @param {number|null} [data.quests] - own page, null while loading
 * @param {number} [data.streak]
 * @param {number} data.days
 * @returns {{key: string, label: string, value: number|string|null, action?: string}[]}
 */
export function statTiles({ own, coins, multiplier, sessions, games, quests = null, streak = 0, days }) {
    const tiles = [
        { key: 'coins', label: 'Coins', value: coins, action: own ? 'wallet' : undefined },
        { key: 'multiplier', label: 'CUR8 multiplier', value: formatMultiplier(multiplier), action: own ? 'multiplier' : undefined },
        { key: 'sessions', label: 'Sessions', value: sessions },
        { key: 'games', label: 'Games played', value: games },
    ];
    tiles.push(own
        ? { key: 'quests', label: 'Quests done', value: quests }
        : { key: 'streak', label: 'Day streak', value: Number(streak) || 0 });
    tiles.push({ key: 'days', label: 'Days here', value: days });
    return tiles;
}

/**
 * Best score per game, highest first.
 * @param {Object[]} gameScores - game_scores_enriched
 * @returns {{game_id: string, game_title: string, high_score: number, thumbnail: string}[]}
 */
export function bestScores(gameScores) {
    return (Array.isArray(gameScores) ? gameScores : [])
        .filter((g) => g?.game_id && Number(g.high_score) > 0)
        .toSorted((a, b) => Number(b.high_score) - Number(a.high_score));
}

/** "nonna_commando" → "Nonna Commando" when the game has no title on file. */
export function titleFromId(gameId) {
    return String(gameId ?? '')
        .split(/[_-]+/)
        .filter(Boolean)
        .map((word) => word[0].toUpperCase() + word.slice(1))
        .join(' ') || 'Unknown game';
}

/**
 * @param {string} gameId
 * @param {Map<string, {title: string}>} games
 */
export function gameTitleFor(gameId, games) {
    return games?.get(gameId)?.title || titleFromId(gameId);
}

function sessionScore(session) {
    return Number(session.final_score || session.score) || 0;
}

/**
 * Recent sessions, newest first, with back-to-back runs of one game merged:
 * "Nonna Commando · 4 runs · best 298,895 · +99.5 XP".
 * @param {Object[]} sessions - newest first, as /users/:id/sessions returns them
 * @param {number} [limit]
 * @returns {{gameId: string, runs: number, best: number, xp: number, at: string}[]}
 */
export function groupActivity(sessions, limit = ACTIVITY_GROUPS) {
    const groups = [];
    for (const session of Array.isArray(sessions) ? sessions : []) {
        if (!session?.game_id) continue;
        const last = groups.at(-1);
        if (last?.gameId === session.game_id) {
            last.runs += 1;
            last.best = Math.max(last.best, sessionScore(session));
            last.xp += Number(session.xp_earned) || 0;
            continue;
        }
        if (groups.length === limit) break;
        groups.push({
            gameId: session.game_id,
            runs: 1,
            best: sessionScore(session),
            xp: Number(session.xp_earned) || 0,
            at: session.ended_at || session.started_at || '',
        });
    }
    return groups;
}

/** "4 runs · best 298,895", or "Score 5" for one run. */
export function activityLine(group) {
    const score = group.best.toLocaleString(LOCALE);
    return group.runs === 1 ? `Score ${score}` : `${group.runs} runs · best ${score}`;
}

/** "+99.5 XP", '' when nothing was earned. */
export function xpLabel(xp) {
    const value = Math.round((Number(xp) || 0) * 10) / 10;
    return value > 0 ? `+${value.toLocaleString(LOCALE)} XP` : '';
}

/**
 * The ranked games of this week, best place first, and what they would pay now.
 * @param {Object|null} data - /api/leaderboard/user-weekly-standings/:id
 * @returns {{rows: Object[], coins: number, steem: number}}
 */
export function weekSummary(data) {
    const rows = (data?.standings ?? [])
        .filter((s) => s?.game_id && Number(s.rank) > 0)
        .toSorted((a, b) => a.rank - b.rank)
        .map((s) => ({
            gameId: s.game_id,
            title: s.game_title || titleFromId(s.game_id),
            rank: Number(s.rank),
            score: Number(s.score) || 0,
            coins: Number(s.coin_reward) || 0,
            steem: s.steem_rewards_enabled === false ? 0 : Number(s.steem_reward) || 0,
        }));
    return {
        rows,
        coins: rows.reduce((sum, r) => sum + r.coins, 0),
        steem: Math.round(rows.reduce((sum, r) => sum + r.steem, 0) * 1000) / 1000,
    };
}

/**
 * The button on another player's page.
 * @param {{status?: string}|null} connection - /api/private-messages/connections/status
 * @returns {{label: string, action: string, disabled: boolean, variant: string}}
 */
export function connectButton(connection) {
    if (connection?.status === 'accepted') {
        return { label: 'Connected', action: 'disconnect', disabled: false, variant: 'connected' };
    }
    if (connection?.status === 'pending') {
        return { label: 'Request sent', action: '', disabled: true, variant: 'pending' };
    }
    return { label: 'Connect', action: 'connect', disabled: false, variant: 'connect' };
}

/**
 * The Share on Steem button while a post is not allowed yet.
 * @param {{can_post?: boolean, hours_remaining?: number, minutes_remaining?: number, seconds_remaining?: number}|null} availability
 * @returns {string} '' when the player can post
 */
export function shareCooldownText(availability) {
    if (!availability || availability.can_post !== false) return '';
    const hours = Number(availability.hours_remaining) || 0;
    const minutes = Number(availability.minutes_remaining) || 0;
    const seconds = Number(availability.seconds_remaining) || 0;
    if (hours >= 1) return `Available in ${Math.floor(hours)}h`;
    if (minutes >= 1) return `Available in ${Math.floor(minutes)}m`;
    return `Available in ${Math.max(1, Math.floor(seconds))}s`;
}

/** A website from the Steem profile, as a link label: "example.com/page". */
export function websiteLabel(url) {
    const text = String(url ?? '').trim();
    if (!/^https?:\/\//i.test(text)) return '';
    return text.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
}
