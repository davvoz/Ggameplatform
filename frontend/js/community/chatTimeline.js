/**
 * How a chat reads top to bottom: a divider where the day changes, and runs
 * of messages from the same person close together (name on the first,
 * avatar on the last), as chat apps do. Pure: entries in, layout out.
 *
 * An entry is { sender, time } where time is ms or a date string.
 */

import { formatDayDivider } from './communityFormat.js';

/** Messages from one person within this gap form one run. */
export const GROUP_GAP_MS = 5 * 60 * 1000;

function toMs(time) {
    const ms = typeof time === 'number' ? time : new Date(time).getTime();
    return Number.isFinite(ms) ? ms : 0;
}

function dayKey(ms) {
    const d = new Date(ms);
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/** True when cur is the first message of its day. */
export function startsNewDay(prev, cur) {
    return !prev || dayKey(toMs(prev.time)) !== dayKey(toMs(cur.time));
}

/** True when cur belongs to the same run as prev. */
export function continuesGroup(prev, cur) {
    if (!prev || !cur || startsNewDay(prev, cur)) return false;
    const gap = toMs(cur.time) - toMs(prev.time);
    return prev.sender === cur.sender && gap >= 0 && gap <= GROUP_GAP_MS;
}

/** The divider text for an entry's day. */
export function dayLabel(entry, now = new Date()) {
    return formatDayDivider(toMs(entry.time), now);
}

/**
 * The whole layout: [{ kind: 'day', label } | { kind: 'message', index, first, last }].
 * first: shows the sender's name; last: shows the avatar and the rounded tail.
 */
export function buildTimeline(entries, now = new Date()) {
    const items = [];
    entries.forEach((cur, index) => {
        const prev = entries[index - 1];
        const next = entries[index + 1];
        if (startsNewDay(prev, cur)) items.push({ kind: 'day', label: dayLabel(cur, now) });
        items.push({
            kind: 'message',
            index,
            first: !continuesGroup(prev, cur),
            last: !continuesGroup(cur, next),
        });
    });
    return items;
}
