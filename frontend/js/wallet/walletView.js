/**
 * What the wallet page shows, worked out from the coin API data: the kind of
 * every transaction, its title, casino rounds merged into one line per sitting,
 * the activity grouped by day, the last two weeks in numbers and where the
 * coins came from. Pure functions: no DOM, no network.
 */

export const PAGE_SIZE = 50;

/** Kinds of transaction, each with its icon and the name of its source. */
export const KINDS = {
    quest: 'Quests',
    leaderboard: 'Leaderboard prizes',
    login: 'Daily login',
    level: 'Level ups',
    play: 'Games',
    steem: 'Steem posts',
    shop: 'Shop',
    other: 'Other',
};

const KIND_BY_TYPE = {
    quest_reward: 'quest',
    leaderboard_reward: 'leaderboard',
    daily_login: 'login',
    daily_login_reward: 'login',
    streak_bonus: 'login',
    level_up: 'level',
    steem_post_publish: 'steem',
    steem_post_refund: 'steem',
    shop_purchase: 'shop',
};

// Bets, payouts and side bets of the coin games (slot_machine, blackjack, roulette...)
const PLAY_TYPE = /^game_|_(bet|win|double|split|insurance|payout)$/;

/** Ways to earn, in the order they are shown. */
export const WAYS_TO_EARN = [
    { kind: 'quest', title: 'Quests', text: 'Daily and weekly challenges in every game', href: '#/quests' },
    { kind: 'leaderboard', title: 'Weekly prizes', text: 'The top players of each ranked game win coins', href: '#/leaderboard' },
    { kind: 'level', title: 'Level ups', text: 'Every new level pays out', href: '#/profile' },
    { kind: 'login', title: 'Daily login', text: 'Come back every day: the reward grows with the streak', href: '' },
];

/**
 * @param {string} type - transaction_type
 * @returns {keyof KINDS}
 */
export function kindOf(type) {
    const known = KIND_BY_TYPE[type];
    if (known) return known;
    return PLAY_TYPE.test(type ?? '') ? 'play' : 'other';
}

/** quest_reward → Quest reward */
export function typeLabel(type) {
    const words = String(type || 'coins').replaceAll('_', ' ');
    return words.charAt(0).toUpperCase() + words.slice(1);
}

function questTitle(tx) {
    return tx.metadata?.quest_title || String(tx.description || '').replace(/^Completed quest:\s*/i, '') || 'Quest';
}

/** "Weekly Leaderboard Reward - Rank #1 - Nonna Commando" → Nonna Commando, rank 1 */
function prizeParts(description) {
    const parts = String(description || '').split(' - ');
    const at = parts.findIndex((part) => part.startsWith('Rank #'));
    const rank = Number(parts[at]?.slice('Rank #'.length));
    const game = parts.slice(at + 1).join(' - ').trim();
    return at >= 0 && rank > 0 && game ? { rank, game } : null;
}

function prizeLine(tx) {
    const prize = prizeParts(tx.description);
    if (!prize) return { title: tx.description || 'Leaderboard prize', sub: 'Weekly prize' };
    return { title: prize.game, sub: `Weekly prize · #${prize.rank}` };
}

function loginLine(tx) {
    const day = /^day_(\d+)$/.exec(String(tx.source_id || ''));
    return { title: 'Daily login', sub: day ? `Day ${day[1]} of the streak` : 'Login reward' };
}

function levelLine(tx) {
    const level = tx.metadata?.level ?? tx.source_id;
    return { title: level ? `Level ${level}` : 'Level up', sub: 'Level up reward' };
}

const LINE_BY_KIND = {
    quest: (tx) => ({ title: questTitle(tx), sub: 'Quest reward' }),
    leaderboard: prizeLine,
    login: loginLine,
    level: levelLine,
    steem: (tx) => ({ title: tx.description || 'Steem post', sub: typeLabel(tx.transaction_type) }),
};

/**
 * Title and the line under it for one transaction (casino rounds are merged elsewhere).
 * @returns {{title: string, sub: string}}
 */
export function describe(tx) {
    const line = LINE_BY_KIND[kindOf(tx.transaction_type)];
    if (line) return line(tx);
    return { title: typeLabel(tx.transaction_type), sub: tx.description || '' };
}

function localDayKey(date) {
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function sameSitting(group, tx, date) {
    return group?.kind === 'play'
        && group.gameId === (tx.source_id || '')
        && group.dayKey === localDayKey(date);
}

function newRow(tx, date, gameTitle) {
    const kind = kindOf(tx.transaction_type);
    const amount = Number(tx.amount) || 0;
    if (kind !== 'play') {
        return { kind, ...describe(tx), amount, at: date, key: tx.transaction_id, items: [] };
    }
    const gameId = tx.source_id || '';
    return {
        kind,
        gameId,
        title: gameTitle(gameId),
        sub: '',
        amount: 0,
        bets: 0,
        wins: 0,
        at: date,
        dayKey: localDayKey(date),
        key: tx.transaction_id,
        items: [],
    };
}

function addPlay(row, tx) {
    const amount = Number(tx.amount) || 0;
    row.amount += amount;
    if (amount < 0) row.bets += 1;
    else row.wins += 1;
    row.items.push(tx);
}

/** "12 bets · 3 wins" */
export function playLine(row) {
    const parts = [];
    if (row.bets) parts.push(`${row.bets} ${row.bets === 1 ? 'bet' : 'bets'}`);
    if (row.wins) parts.push(`${row.wins} ${row.wins === 1 ? 'win' : 'wins'}`);
    return parts.join(' · ');
}

/**
 * One row per transaction, except the coin games: back-to-back bets and payouts
 * of one game on one day become one row with the net amount and the rounds inside.
 * @param {Object[]} transactions - newest first
 * @param {(gameId: string) => string} gameTitle
 * @returns {Object[]} rows, newest first
 */
export function activityRows(transactions, gameTitle) {
    const rows = [];
    for (const tx of transactions) {
        const date = new Date(tx.created_at);
        const last = rows.at(-1);
        if (sameSitting(last, tx, date)) {
            addPlay(last, tx);
            continue;
        }
        const row = newRow(tx, date, gameTitle);
        if (row.kind === 'play') addPlay(row, tx);
        rows.push(row);
    }
    for (const row of rows) {
        if (row.kind === 'play') row.sub = playLine(row);
    }
    return rows;
}

const MONTH_DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
const MONTH_DAY_YEAR = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const TIME = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });

/** Today, Yesterday, Dec 8, or Dec 8, 2025 in another year */
export function dayLabel(date, now = new Date()) {
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (localDayKey(date) === localDayKey(now)) return 'Today';
    if (localDayKey(date) === localDayKey(yesterday)) return 'Yesterday';
    return date.getFullYear() === now.getFullYear() ? MONTH_DAY.format(date) : MONTH_DAY_YEAR.format(date);
}

/** 10:29 AM */
export function timeLabel(date) {
    return TIME.format(date);
}

/**
 * @param {Object[]} rows - from activityRows, newest first
 * @returns {{label: string, rows: Object[]}[]}
 */
export function groupByDay(rows, now = new Date()) {
    const days = [];
    for (const row of rows) {
        const label = dayLabel(row.at, now);
        if (days.at(-1)?.label === label) days.at(-1).rows.push(row);
        else days.push({ label, rows: [row] });
    }
    return days;
}

/** +5, −10 (a real minus sign), 0 */
export function signedAmount(amount) {
    const value = Math.abs(Number(amount) || 0).toLocaleString('en-US');
    if (amount > 0) return `+${value}`;
    if (amount < 0) return `\u2212${value}`;
    return value;
}

function shareOf(value, max) {
    return max > 0 ? value / max : 0;
}

/**
 * The daily coin flow of the last days, for the chart and its totals.
 * Earned rises above the baseline and spent hangs below it, on one scale.
 * @param {Object[]} dailyFlow - [{date, earned, spent}], oldest first
 * @returns {{days: number, earned: number, spent: number, net: number, up: number, bars: Object[]}}
 *   up: the share of the chart's height above the baseline (0–1)
 */
export function flowSummary(dailyFlow) {
    const flow = Array.isArray(dailyFlow) ? dailyFlow : [];
    const earned = flow.reduce((sum, day) => sum + (Number(day.earned) || 0), 0);
    const spent = flow.reduce((sum, day) => sum + (Number(day.spent) || 0), 0);
    const maxEarned = Math.max(0, ...flow.map((day) => Number(day.earned) || 0));
    const maxSpent = Math.max(0, ...flow.map((day) => Number(day.spent) || 0));
    const bars = flow.map((day) => {
        const dayEarned = Number(day.earned) || 0;
        const daySpent = Number(day.spent) || 0;
        return {
            date: day.date,
            earned: dayEarned,
            spent: daySpent,
            earnedShare: shareOf(dayEarned, maxEarned),
            spentShare: shareOf(daySpent, maxSpent),
        };
    });
    const scale = maxEarned + maxSpent;
    return { days: flow.length, earned, spent, net: earned - spent, up: scale ? maxEarned / scale : 1, bars };
}

/** "2026-12-14" (a UTC day of the stats API) → Dec 14 */
export function flowDayLabel(isoDay) {
    const [year, month, day] = String(isoDay).split('-').map(Number);
    if (!year || !month || !day) return '';
    return MONTH_DAY.format(new Date(year, month - 1, day));
}

/**
 * Where the coins of the period came from, one row per kind, biggest first.
 * @param {Object[]} topTypes - [{type, total, count}]
 * @returns {{kind: string, label: string, total: number, share: number}[]} share of the biggest (0–1)
 */
export function earningSources(topTypes) {
    const totals = new Map();
    for (const item of Array.isArray(topTypes) ? topTypes : []) {
        const total = Number(item.total) || 0;
        if (total <= 0) continue;
        const kind = kindOf(item.type);
        totals.set(kind, (totals.get(kind) ?? 0) + total);
    }
    const rows = [...totals].map(([kind, total]) => ({ kind, label: KINDS[kind], total }));
    rows.sort((a, b) => b.total - a.total);
    const top = rows[0]?.total || 1;
    return rows.map((row) => ({ ...row, share: row.total / top }));
}
