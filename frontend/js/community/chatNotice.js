/**
 * A short line of feedback above the typing box ("Copied", "Not connected,
 * message not sent"). It appears and goes away without any motion.
 */

const SHOW_MS = 2500;
const timers = new WeakMap();

/**
 * @param {HTMLElement} host - the chat card; the notice sits at its bottom
 * @param {string} text
 * @param {'info'|'error'} [tone]
 */
export function showChatNotice(host, text, tone = 'info') {
    if (!host) return;
    let notice = host.querySelector(':scope > .chat-notice');
    if (!notice) {
        notice = document.createElement('div');
        notice.className = 'chat-notice';
        notice.setAttribute('role', 'status');
        host.appendChild(notice);
    }
    notice.textContent = text;
    notice.dataset.tone = tone;
    notice.hidden = false;
    clearTimeout(timers.get(host));
    timers.set(host, setTimeout(() => { notice.hidden = true; }, SHOW_MS));
}
