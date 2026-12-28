/**
 * A yes/no question before something that cannot be undone.
 *
 *   const confirmed = await confirmDialog({
 *       title: 'Remove connection', message: 'Your conversation will be deleted.', confirmText: 'Remove',
 *   });
 */

import { escapeHtml } from '../leaderboard/rankList.js';
import { dialogHtml, openDialog } from './dialog.js';

function renderBody(message, confirmText, cancelText) {
    return `
        <p class="cf-message">${escapeHtml(message)}</p>
        <div class="dlg-actions">
            <button type="button" class="dlg-btn dlg-btn--quiet" data-action="close">${escapeHtml(cancelText)}</button>
            <button type="button" class="dlg-btn dlg-btn--danger" data-action="confirm">${escapeHtml(confirmText)}</button>
        </div>`;
}

/** @returns {Promise<boolean>} true when confirmed, false when closed any other way */
export function confirmDialog({ title, message, confirmText = 'Confirm', cancelText = 'Cancel' }) {
    return new Promise((resolve) => {
        let confirmed = false;
        const { overlay, close } = openDialog({
            html: dialogHtml({ title, body: renderBody(message, confirmText, cancelText), role: 'alertdialog' }),
            focus: '.dlg-btn--quiet',
            onClose: () => resolve(confirmed),
        });
        overlay.querySelector('[data-action="confirm"]').addEventListener('click', () => {
            confirmed = true;
            close();
        });
    });
}
