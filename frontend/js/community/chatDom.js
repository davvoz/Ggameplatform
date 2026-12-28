/**
 * Small pieces of chat DOM shared by the public chat and private messages.
 */

import { formatMessageTime, formatFullDateTime } from './communityFormat.js';

const HIGHLIGHT_MS = 1600;

/** "Today" / "Yesterday" / "Monday, May 12" between days. */
export function buildDayDivider(label) {
    const divider = document.createElement('div');
    divider.className = 'chat-day';
    divider.setAttribute('role', 'separator');
    const text = document.createElement('span');
    text.textContent = label;
    divider.appendChild(text);
    return divider;
}

/** The time under a message; the full date shows on hover. */
export function buildTimeLabel(className, timestamp) {
    const time = document.createElement('time');
    time.className = className;
    time.textContent = formatMessageTime(timestamp);
    const full = formatFullDateTime(timestamp);
    if (full) time.title = full;
    const date = new Date(timestamp);
    if (!Number.isNaN(date.getTime())) time.dateTime = date.toISOString();
    return time;
}

/** True when the reader is at (or near) the newest message. */
export function isNearBottom(area, slack = 120) {
    return area.scrollHeight - area.scrollTop - area.clientHeight < slack;
}

export function scrollToBottom(area) {
    area.scrollTop = area.scrollHeight;
}

/**
 * Keep a reader who is at the newest message there when a picture arrives late
 * and pushes it down. A reader who scrolled up is left where they are.
 */
export function followLatePictures(area) {
    let following = true;
    let lastTop = 0;
    const readPosition = () => {
        const movedUp = area.scrollTop < lastTop;
        lastTop = area.scrollTop;
        if (isNearBottom(area)) following = true;
        else if (movedUp) following = false;
    };
    area.addEventListener('scroll', readPosition, { passive: true });
    // Pictures' load events do not bubble: listen on the way down
    area.addEventListener('load', () => {
        readPosition(); // the last scroll event may still be on its way
        if (following) scrollToBottom(area);
    }, true);
}

/** Bring a quoted message into view and mark it for a moment. */
export function jumpToMessage(area, messageId) {
    if (!messageId) return;
    const target = area.querySelector(`[data-msg-id="${CSS.escape(String(messageId))}"]`);
    if (!target) return;
    target.scrollIntoView({ block: 'center' });
    target.classList.add('is-highlighted');
    setTimeout(() => target.classList.remove('is-highlighted'), HIGHLIGHT_MS);
}

/** Shorten a quoted text to fit one line of a reply quote. */
export function clip(text, max = 80) {
    return text.length > max ? `${text.slice(0, max)}…` : text;
}
