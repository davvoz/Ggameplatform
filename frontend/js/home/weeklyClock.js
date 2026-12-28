/**
 * The weekly tournament clock and the daily quest reset. The week runs Monday 00:00 UTC to the next
 * Monday 00:00 UTC, as on the backend (leaderboard_repository.get_current_week)
 * and on the leaderboard page. Pure: no DOM, no network.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

/** Monday 00:00 UTC of the week that holds `now`. */
export function weekStart(now = Date.now()) {
    const date = new Date(now);
    const sinceMonday = (date.getUTCDay() + 6) % 7;
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - sinceMonday);
}

/** Time left until the weekly reset, split into days, hours, minutes and seconds. */
export function timeUntilReset(now = Date.now()) {
    const left = Math.max(0, weekStart(now) + 7 * DAY_MS - now);
    return {
        totalMs: left,
        days: Math.floor(left / DAY_MS),
        hours: Math.floor((left % DAY_MS) / HOUR_MS),
        minutes: Math.floor((left % HOUR_MS) / MINUTE_MS),
        seconds: Math.floor((left % MINUTE_MS) / 1000),
    };
}

/** Time left until the daily quests reset at 00:00 UTC (quest_reset_service.get_today_date). */
export function timeUntilDailyReset(now = Date.now()) {
    const date = new Date(now);
    const left = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1) - now;
    return {
        totalMs: left,
        days: 0,
        hours: Math.floor(left / HOUR_MS),
        minutes: Math.floor((left % HOUR_MS) / MINUTE_MS),
        seconds: Math.floor((left % MINUTE_MS) / 1000),
    };
}

/** Daily quests: "resets in 9h", "resets in 42m" in the last hour. */
export function formatResetsIn({ hours, minutes }) {
    return hours > 0 ? `resets in ${hours}h` : `resets in ${Math.max(1, minutes)}m`;
}

/** Short countdown: "2d 14h", "14h 6m" on the last day, "6m" in the last hour. */
export function formatEndsIn({ days, hours, minutes }) {
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
}

/**
 * "Dec 28 – Jan 3" (or "Dec 28 – Jan 3, 2027" with the year), days read in UTC
 * like the backend's weeks.
 * @param {string|number|Date} start
 * @param {string|number|Date} end
 * @param {{withYear?: boolean, locale?: string}} [options]
 */
export function formatWeekSpan(start, end, { withYear = false, locale = 'en-US' } = {}) {
    const day = { month: 'short', day: 'numeric', timeZone: 'UTC' };
    const from = new Date(start).toLocaleDateString(locale, day);
    const to = new Date(end).toLocaleDateString(locale, withYear ? { ...day, year: 'numeric' } : day);
    return `${from} – ${to}`;
}

/** "Dec 28 – Jan 3": Monday to Sunday of the current week, in UTC. */
export function weekRangeLabel(now = Date.now(), locale = 'en-US') {
    const start = weekStart(now);
    return formatWeekSpan(start, start + 6 * DAY_MS, { locale });
}

/** What the tournament pays, from the backend's STEEM switch. */
export function prizeLabel(steemEnabled) {
    return steemEnabled ? 'STEEM prizes' : 'coin prizes';
}
