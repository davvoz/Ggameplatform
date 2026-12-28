/**
 * What the daily reward window shows, from /users/daily-login-status: the seven
 * days of the week with their coins, the streak and what to do now. Pure.
 *
 * The status: current_day is the day to claim when can_claim_today is true,
 * otherwise the day that opens tomorrow (after day 7 it starts again at 1).
 */

import { formatNumber } from '../leaderboard/rankList.js';

export const WEEK_DAYS = 7;

/** The day's place in the week: claimed, today (to claim), next (tomorrow) or locked. */
function stateOf(day, status) {
    const current = Number(status.current_day) || 1;
    if (day < current) return 'claimed';
    if (day === current) return status.can_claim_today ? 'today' : 'next';
    return 'locked';
}

/**
 * The seven days with their coins.
 * @returns {Array<{day: number, coins: number, state: string}>} [] when the rewards are not known
 */
export function weekDays(status) {
    const rewards = Array.isArray(status?.rewards) ? status.rewards : [];
    return rewards
        .map((reward) => ({ day: Number(reward.day), coins: Number(reward.coins) || 0 }))
        .filter((reward) => reward.day >= 1 && reward.day <= WEEK_DAYS)
        .sort((a, b) => a.day - b.day)
        .map((reward) => ({ ...reward, state: stateOf(reward.day, status) }));
}

function coinsOfDay(status, day) {
    return weekDays(status).find((entry) => entry.day === day)?.coins ?? 0;
}

/** Days claimed in a row, today's included. */
export function streakDays(status) {
    const current = Number(status?.current_day) || 1;
    // Day 7 claimed today: the week starts again at 1 tomorrow
    if (!status?.can_claim_today && current === 1 && Number(status?.total_cycles_completed) > 0) return WEEK_DAYS;
    return current - 1;
}

/** "3-day streak · 2 full weeks" ('' when there is nothing yet). */
export function streakLine(status) {
    const parts = [];
    const streak = streakDays(status);
    if (streak > 0) parts.push(`${streak}-day streak`);
    const weeks = Number(status?.total_cycles_completed) || 0;
    if (weeks > 0) parts.push(`${weeks} full ${weeks === 1 ? 'week' : 'weeks'}`);
    return parts.join(' · ');
}

/** The claim button's text. */
export function claimLabel(status) {
    return `Claim ${formatNumber(coinsOfDay(status, Number(status?.current_day) || 1))} coins`;
}

/** What waits tomorrow, once today is claimed. */
export function tomorrowLine(status) {
    const day = Number(status?.current_day) || 1;
    return `Claimed today. Tomorrow: day ${day}, ${formatNumber(coinsOfDay(status, day))} coins.`;
}

/** The line after a claim, from /users/daily-login-claim. */
export function claimedLine(result) {
    return `+${formatNumber(result?.coins_awarded)} coins added to your wallet.`;
}
