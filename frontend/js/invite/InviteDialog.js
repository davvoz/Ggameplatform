/**
 * The "Invite friends" window: the player's own link, to copy or to send with
 * the phone's share sheet. Its texts are in inviteView.js.
 */

import { copyText } from '../community/messageActions.js';
import { escapeHtml } from '../leaderboard/rankList.js';
import { dialogHtml, openDialog } from '../shell/dialog.js';
import { lineIcon } from '../shell/lineIcons.js';
import { BENEFITS, inviteLink } from './inviteView.js';

function renderBenefit({ icon, text }) {
    return `<li class="iv-benefit"><span class="iv-benefit-icon">${lineIcon(icon, 20)}</span>${escapeHtml(text)}</li>`;
}

function renderBody(link, canShare) {
    const share = canShare
        ? '<button type="button" class="dlg-btn dlg-btn--quiet" data-action="share">Share</button>'
        : '';
    return `
            <ul class="iv-benefits">${BENEFITS.map(renderBenefit).join('')}</ul>
            <label class="dlg-label" for="ivLink">Your invite link</label>
            <input type="text" id="ivLink" class="dlg-input iv-link" value="${escapeHtml(link)}" readonly>
            <div class="dlg-actions">
                ${share}
                <button type="button" class="dlg-btn" data-action="copy">Copy link</button>
            </div>
            <p class="iv-status" role="status"></p>`;
}

async function copyLink(overlay, link) {
    const copied = await copyText(link);
    const status = overlay.querySelector('.iv-status');
    status.textContent = copied ? 'Link copied' : 'The link could not be copied. Select it and copy it by hand.';
    status.classList.toggle('is-error', !copied);
    if (!copied) overlay.querySelector('.iv-link').select();
}

async function shareLink(link) {
    try {
        await navigator.share({ title: 'Join me on cur8', url: link });
    } catch (error) {
        // AbortError: the player closed the share sheet
        if (error?.name !== 'AbortError') console.warn('Share failed:', error);
    }
}

/** Open the window with `username`'s invite link. */
export function showInviteDialog(username) {
    const link = inviteLink(username);
    const body = renderBody(link, typeof navigator.share === 'function');
    const { overlay } = openDialog({ html: dialogHtml({ title: 'Invite friends', body }) });
    overlay.querySelector('.iv-link').addEventListener('focus', (event) => event.target.select());
    overlay.querySelector('[data-action="copy"]').addEventListener('click', () => copyLink(overlay, link));
    overlay.querySelector('[data-action="share"]')?.addEventListener('click', () => shareLink(link));
}
