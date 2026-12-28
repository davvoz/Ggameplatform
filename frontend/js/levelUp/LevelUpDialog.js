/**
 * The window that tells the player a level went up (after a quest claim; in
 * a game the game shows its own). What it says is worked out in
 * levelUpView.js.
 */

import AuthManager from '../auth.js';
import { escapeHtml, formatNumber } from '../leaderboard/rankList.js';
import { dialogHtml, openDialog } from '../shell/dialog.js';
import { ICON_COIN } from '../shell/lineIcons.js';
import { levelUpView, coinsLine } from './levelUpView.js';

let open = null;

function renderTitleLine(view) {
    if (!view.title && !view.milestone) return '';
    const title = view.title ? `<span>${escapeHtml(view.title)}</span>` : '';
    const chip = view.milestone ? '<span class="lu-chip">Milestone</span>' : '';
    return `<p class="lu-name">${title}${chip}</p>`;
}

function renderBody(view) {
    const step = view.step ? `<p class="lu-step">${escapeHtml(view.step)}</p>` : '';
    const description = view.description ? `<p class="lu-desc">${escapeHtml(view.description)}</p>` : '';
    const coins = view.coins > 0
        ? `<p class="lu-coins">${ICON_COIN}${escapeHtml(coinsLine(formatNumber(view.coins)))}</p>`
        : '';
    return `
            <div class="lu-level">
                <span class="lu-number" aria-hidden="true">${escapeHtml(String(view.level))}</span>
                <div class="lu-level-text">
                    <p class="lu-heading">${escapeHtml(view.heading)}</p>
                    ${renderTitleLine(view)}
                    ${step}
                </div>
            </div>
            ${description}
            ${coins}
            <button type="button" class="dlg-btn" data-action="close">Continue</button>`;
}

/** Show the level-up window; a second one replaces the first. */
export function showLevelUpModal(levelUpData) {
    open?.close();
    const isGuest = AuthManager?.currentUser?.is_anonymous === true;
    const body = renderBody(levelUpView(levelUpData, isGuest));
    open = openDialog({ html: dialogHtml({ title: 'Level up', body }), focus: '.dlg-btn' });
}
