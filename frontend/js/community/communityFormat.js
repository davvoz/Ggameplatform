/**
 * Number, duration, label and time formatting for the community page
 * (chat, private messages, stats). Pure: no DOM, no network.
 * Everything is in English with en-US separators, like the rest of the site.
 */

const LOCALE = 'en-US';

/** Whole number with thousands separators: 10451 → "10,451". */
export function formatInt(n) {
    const num = Number(n) || 0;
    return Math.round(num).toLocaleString(LOCALE);
}

function shorten(num, divisor, suffix) {
    const value = num / divisor;
    const digits = Math.abs(value) >= 10 ? 0 : 1;
    return value.toFixed(digits).replace(/\.0$/, '') + suffix;
}

/** Short form for axes and tight spots: 950, 1.2K, 15K, 1.3M. */
export function formatCompact(n) {
    const num = Number(n) || 0;
    const abs = Math.abs(num);
    if (abs >= 1_000_000) return shorten(num, 1_000_000, 'M');
    if (abs >= 1_000) return shorten(num, 1_000, 'K');
    return formatInt(num);
}

/** Totals on cards and in tables: full below 10,000, then 12.5K and 1.3M. */
export function formatStat(n) {
    const num = Number(n) || 0;
    const abs = Math.abs(num);
    if (abs >= 1_000_000) return (num / 1_000_000).toFixed(1) + 'M';
    if (abs >= 10_000) return (num / 1_000).toFixed(1) + 'K';
    return formatInt(num);
}

/** Averages: one decimal under 100, whole numbers above. */
export function formatAverage(n) {
    const num = Number(n) || 0;
    if (Math.abs(num) >= 100) return formatInt(num);
    return Number(num.toFixed(1)).toLocaleString(LOCALE);
}

/** Play time: 35m, 38h 6m, then whole hours past 100h (28,352h). */
export function formatPlayTime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    if (hours === 0) return `${minutes}m`;
    if (hours < 100) return `${hours}h ${minutes}m`;
    return `${formatInt(hours)}h`;
}

const SOURCE_LABELS = {
    quest_reward: 'Quests',
    level_up: 'Level ups',
    daily_login_reward: 'Daily login',
    leaderboard_reward: 'Leaderboard prizes',
    game_win: 'Game wins',
    blackjack_win: 'Blackjack wins',
    city_income: 'City income',
    admin_refund: 'Refunds',
};

/** A coin source key from the database as a readable name: quest_reward → "Quests". */
export function sourceLabel(key) {
    if (!key) return 'Other';
    if (SOURCE_LABELS[key]) return SOURCE_LABELS[key];
    const words = String(key).replaceAll('_', ' ').trim();
    return words.charAt(0).toUpperCase() + words.slice(1);
}

function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear()
        && a.getMonth() === b.getMonth()
        && a.getDate() === b.getDate();
}

/**
 * Message time, the same in the public chat and in private messages:
 * today "2:44 PM", yesterday "Yesterday 2:44 PM", this year "May 12, 2:44 PM",
 * older "May 12, 2025".
 */
export function formatMessageTime(timestamp, now = new Date()) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return '';

    const time = date.toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });
    if (sameDay(date, now)) return time;

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (sameDay(date, yesterday)) return `Yesterday ${time}`;

    if (date.getFullYear() === now.getFullYear()) {
        return `${date.toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' })}, ${time}`;
    }
    return date.toLocaleDateString(LOCALE, { month: 'short', day: 'numeric', year: 'numeric' });
}

function validDate(timestamp) {
    if (!timestamp) return null;
    const date = new Date(timestamp);
    return Number.isNaN(date.getTime()) ? null : date;
}

/** Whole days from date to now, by calendar day: today 0, yesterday 1. */
function daysAgo(date, now) {
    const start = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return Math.round((start(now) - start(date)) / 86_400_000);
}

/**
 * Time beside a conversation in the list: today "2:44 PM", "Yesterday",
 * this week "Mon", this year "May 12", older "May 12, 2025".
 */
export function formatListTime(timestamp, now = new Date()) {
    const date = validDate(timestamp);
    if (!date) return '';
    const days = daysAgo(date, now);
    if (days <= 0) return date.toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' });
    if (days === 1) return 'Yesterday';
    if (days < 7) return date.toLocaleDateString(LOCALE, { weekday: 'short' });
    if (date.getFullYear() === now.getFullYear()) {
        return date.toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' });
    }
    return date.toLocaleDateString(LOCALE, { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Divider between days in a chat: "Today", "Yesterday", "Monday, May 12", "May 12, 2025". */
export function formatDayDivider(timestamp, now = new Date()) {
    const date = validDate(timestamp);
    if (!date) return '';
    const days = daysAgo(date, now);
    if (days <= 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (date.getFullYear() === now.getFullYear()) {
        return date.toLocaleDateString(LOCALE, { weekday: 'long', month: 'long', day: 'numeric' });
    }
    return date.toLocaleDateString(LOCALE, { month: 'long', day: 'numeric', year: 'numeric' });
}

/** Full date and time for a tooltip: "Tuesday, May 12, 2026, 2:44 PM". */
export function formatFullDateTime(timestamp) {
    const date = validDate(timestamp);
    if (!date) return '';
    return date.toLocaleString(LOCALE, {
        weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
    });
}

/** "2026-11-30" → "Nov 30" (calendar date, no time zone shift). */
export function formatDayLabel(isoDate) {
    const [year, month, day] = String(isoDate).split('-').map(Number);
    if (!year || !month || !day) return String(isoDate ?? '');
    return new Date(year, month - 1, day).toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' });
}

const NBSP = '\u00A0';
const NB_HYPHEN = '\u2011';

/**
 * Activity of one ranked player in a few words, for the phone layout of Top players:
 * "1,204 sessions · 5-day streak", or only the sessions when there is no streak.
 * Each part is kept on one line, so a narrow cell breaks only after the dot.
 */
export function formatPlayerActivity(sessions, streak) {
    const count = Number(sessions) || 0;
    const parts = [`${formatInt(count)}${NBSP}${count === 1 ? 'session' : 'sessions'}`];
    const days = Number(streak) || 0;
    if (days > 0) parts.push(`${formatInt(days)}${NB_HYPHEN}day${NBSP}streak`);
    return parts.join(' · ');
}
