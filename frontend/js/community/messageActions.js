/**
 * Reply / Edit / Copy on a message, shared by both chats.
 * With a mouse the bar shows when the pointer is over the message (CSS);
 * on a phone a tap on the bubble opens it and a tap anywhere else closes it,
 * since there is no hover there.
 */

import { isTouchUi } from './chatComposer.js';

const OPEN = 'is-actions-open';

const ICONS = {
    reply: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
    edit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    copy: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>',
};

const LABELS = { reply: 'Reply', edit: 'Edit', copy: 'Copy text' };

/** The bar of buttons for one message. */
export function buildActionBar({ canEdit = false, canCopy = true } = {}) {
    const bar = document.createElement('div');
    bar.className = 'msg-actions';
    const actions = ['reply', canEdit && 'edit', canCopy && 'copy'].filter(Boolean);
    for (const action of actions) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'msg-action';
        btn.dataset.action = action;
        btn.title = LABELS[action];
        btn.setAttribute('aria-label', LABELS[action]);
        btn.innerHTML = ICONS[action];
        bar.appendChild(btn);
    }
    return bar;
}

/** Taps on these do their own thing and never open the bar. */
const OWN_TAP = 'a, button, img, textarea, .reply-quote, .pm-reply-quote';

/**
 * One listener for a whole message list.
 * @param {HTMLElement} list
 * @param {{ itemSelector: string, bubbleSelector: string, onAction: Function }} options
 *   onAction(action, itemEl) runs for reply / edit / copy.
 * @returns {{ closeAll: Function, destroy: Function }}
 */
export function bindMessageActions(list, { itemSelector, bubbleSelector, onAction }) {
    const closeAll = () => list.querySelectorAll(`.${OPEN}`).forEach((el) => el.classList.remove(OPEN));

    const onClick = (e) => {
        const button = e.target.closest('.msg-action');
        if (button && list.contains(button)) {
            const item = button.closest(itemSelector);
            closeAll();
            if (item) onAction(button.dataset.action, item);
            return;
        }
        if (!isTouchUi() || e.target.closest(OWN_TAP)) return;
        const bubble = e.target.closest(bubbleSelector);
        const item = bubble?.closest(itemSelector);
        const wasOpen = item?.classList.contains(OPEN);
        closeAll();
        if (item && !wasOpen) {
            item.classList.add(OPEN);
            // The bar opens under the bubble: keep it on screen for the last message
            item.scrollIntoView({ block: 'nearest' });
        }
    };
    const onOutside = (e) => {
        if (!list.contains(e.target)) closeAll();
    };
    const onKey = (e) => {
        if (e.key === 'Escape') closeAll();
    };

    list.addEventListener('click', onClick);
    document.addEventListener('pointerdown', onOutside, true);
    document.addEventListener('keydown', onKey);
    return {
        closeAll,
        destroy() {
            list.removeEventListener('click', onClick);
            document.removeEventListener('pointerdown', onOutside, true);
            document.removeEventListener('keydown', onKey);
        },
    };
}

/** Copy a message's own text (the markdown as typed). */
export async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        return false;
    }
}
