/**
 * The site's windows: one frame (title, X, body) and what they all do. The X
 * (any [data-action="close"]), Esc and a click outside close a window, and the
 * focus goes back to where it was. The look is .dlg in lounge.css.
 */

import { escapeHtml } from '../leaderboard/rankList.js';
import { ICON_CLOSE } from './lineIcons.js';

let lastTitleId = 0;

/**
 * The frame's HTML.
 * @param {{ title: string, body: string, className?: string, logo?: string, role?: string }} parts
 *   `body` and `logo` are HTML; `className` is added to the frame.
 */
export function dialogHtml({ title, body, className = '', logo = '', role = 'dialog' }) {
    const titleId = `dlgTitle${++lastTitleId}`;
    const heading = `<h2 class="dlg-title" id="${titleId}">${escapeHtml(title)}</h2>`;
    return `
        <div class="dlg ${className}" role="${role}" aria-modal="true" aria-labelledby="${titleId}">
            <header class="dlg-head">
                ${logo ? `<div class="dlg-head-title">${logo}${heading}</div>` : heading}
                <button type="button" class="dlg-close" data-action="close" aria-label="Close">${ICON_CLOSE}</button>
            </header>
            ${body}
        </div>`;
}

/**
 * Open a window.
 * @param {{ html: string, className?: string, focus?: string, canClose?: () => boolean, onClose?: () => void }} options
 *   `className` is added to the overlay; `focus` is the selector of the element
 *   focused first; `canClose` can refuse the player's X, Esc and outside click.
 * @returns {{ overlay: HTMLElement, close: () => void }} `close` closes it whatever `canClose` says
 */
export function openDialog({ html, className = '', focus = '.dlg-close', canClose = () => true, onClose }) {
    const returnFocus = document.activeElement;
    const overlay = document.createElement('div');
    overlay.className = `dlg-overlay ${className}`.trim();
    overlay.innerHTML = html;

    const close = () => {
        if (!overlay.isConnected) return;
        overlay.remove();
        document.removeEventListener('keydown', onKey);
        returnFocus?.focus?.();
        onClose?.();
    };
    const dismiss = () => {
        if (canClose()) close();
    };
    function onKey(event) {
        if (event.key === 'Escape') dismiss();
    }
    overlay.addEventListener('click', (event) => {
        if (event.target === overlay || event.target.closest('[data-action="close"]')) dismiss();
    });

    document.body.appendChild(overlay);
    document.addEventListener('keydown', onKey);
    overlay.querySelector(focus)?.focus();
    return { overlay, close };
}
