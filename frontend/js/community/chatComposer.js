/**
 * The typing box shared by the public chat and private messages.
 * A textarea that grows with its text up to a few lines. On a computer
 * Enter sends and Shift+Enter starts a new line; on a phone Enter is a new
 * line and the send button sends, as in chat apps. Characters left show up
 * near the limit.
 */

const MAX_HEIGHT = 132;
const COUNTER_FROM = 50;

/** Phones and tablets: no hover, coarse pointer. */
export function isTouchUi() {
    return globalThis.matchMedia?.('(hover: none) and (pointer: coarse)').matches ?? false;
}

function resize(textarea) {
    textarea.style.height = 'auto';
    const height = Math.min(textarea.scrollHeight, MAX_HEIGHT);
    textarea.style.height = `${height}px`;
    textarea.style.overflowY = textarea.scrollHeight > MAX_HEIGHT ? 'auto' : 'hidden';
}

function updateCounter(textarea, counter, maxLength) {
    if (!counter) return;
    const left = maxLength - textarea.value.length;
    counter.hidden = left > COUNTER_FROM;
    counter.textContent = String(left);
}

/** Put text where the caret is, as if typed. */
export function insertAtCursor(textarea, text) {
    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? start;
    textarea.setRangeText(text, start, end, 'end');
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
    textarea.focus();
}

/**
 * @param {HTMLTextAreaElement} textarea
 * @param {{ onSend: Function, counter?: HTMLElement, maxLength?: number }} options
 * @returns {{ refresh: Function, reset: Function }}
 */
export function attachComposer(textarea, { onSend, counter = null, maxLength = 500 }) {
    const refresh = () => {
        resize(textarea);
        updateCounter(textarea, counter, maxLength);
    };
    textarea.enterKeyHint = isTouchUi() ? 'enter' : 'send';
    textarea.addEventListener('input', refresh);
    textarea.addEventListener('keydown', (e) => {
        // isComposing / 229: the Enter that confirms an IME word, not a send
        if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
        if (isTouchUi()) return;
        e.preventDefault();
        onSend();
    });
    refresh();
    return {
        refresh,
        reset() {
            textarea.value = '';
            refresh();
        },
    };
}
