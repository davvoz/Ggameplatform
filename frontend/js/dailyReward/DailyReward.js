/**
 * The daily reward: the round button that appears while today's coins wait
 * (#daily-login-trigger in index.html) and the window with the week. A claim
 * fires "dailyRewardClaimed" so the coins shown elsewhere catch up.
 * What to show is worked out in dailyRewardView.js; the requests are in
 * dailyRewardAPI.js.
 */

import { escapeHtml, formatNumber } from '../leaderboard/rankList.js';
import { dialogHtml, openDialog } from '../shell/dialog.js';
import { lineIcon, ICON_COIN } from '../shell/lineIcons.js';
import { fetchDailyStatus, claimDailyReward } from './dailyRewardAPI.js';
import { WEEK_DAYS, weekDays, streakLine, claimLabel, tomorrowLine, claimedLine } from './dailyRewardView.js';

const STATE_TEXT = { claimed: 'Claimed', today: 'Today', next: 'Tomorrow', locked: '' };

function trigger() {
    return document.getElementById('daily-login-trigger');
}

// ---------------------------------------------------------------------------
// Markup
// ---------------------------------------------------------------------------

function renderDay({ day, coins, state }) {
    const mark = state === 'claimed' ? `<span class="dr-check">${lineIcon('check', 14)}</span>` : '';
    const last = day === WEEK_DAYS ? ' dr-day--last' : '';
    return `
        <li class="dr-day is-${state}${last}">
            <span class="dr-day-name">Day ${day}</span>
            <span class="dr-day-coins">${ICON_COIN}${formatNumber(coins)}</span>
            <span class="dr-day-state">${mark}${STATE_TEXT[state]}</span>
        </li>`;
}

function renderAction(status, busy) {
    if (!status.can_claim_today) return `<p class="dr-done">${escapeHtml(tomorrowLine(status))}</p>`;
    const label = busy ? 'Claiming…' : claimLabel(status);
    return `<button type="button" class="dlg-btn" data-action="claim"${busy ? ' disabled' : ''}>${escapeHtml(label)}</button>`;
}

function renderDialog({ status, busy, note }) {
    const streak = streakLine(status);
    const noteLine = note ? `<p class="dr-note is-${note.tone}" role="status">${escapeHtml(note.text)}</p>` : '';
    const body = `
            <p class="dr-intro">Come back every day for coins. Miss a day and the week starts again from day 1.</p>
            <ol class="dr-days">${weekDays(status).map(renderDay).join('')}</ol>
            ${streak ? `<p class="dr-streak">${escapeHtml(streak)}</p>` : ''}
            ${renderAction(status, busy)}
            ${noteLine}`;
    return dialogHtml({ title: 'Daily reward', body });
}

// ---------------------------------------------------------------------------
// Behaviour
// ---------------------------------------------------------------------------

class DailyReward {
    currentUser = null;
    status = null;
    dialog = null;
    busy = false;
    note = null;

    /** Follow a signed-in player (guests get no daily reward). */
    async init(user) {
        if (!user?.user_id || user.is_anonymous) {
            this.reset();
            return;
        }
        this.currentUser = user;
        await this.refresh();
    }

    /** Signed out: no button, no window. */
    reset() {
        this.currentUser = null;
        this.status = null;
        this.hide();
    }

    async refresh() {
        if (!this.currentUser) return;
        this.status = await fetchDailyStatus(this.currentUser.user_id);
        this.updateTrigger();
        this.paint();
    }

    /** The round button shows only while today's coins wait. */
    updateTrigger() {
        const button = trigger();
        if (button) button.hidden = !(this.currentUser && this.status?.can_claim_today);
    }

    show() {
        if (!this.status || this.dialog) return;
        this.note = null;
        this.dialog = openDialog({
            html: this.html(),
            onClose: () => {
                this.dialog = null;
                this.updateTrigger();
            },
        });
        this.dialog.overlay.addEventListener('click', (event) => {
            if (event.target.closest('[data-action="claim"]')) this.claim().catch((error) => console.error('[DailyReward]', error));
        });
    }

    hide() {
        this.dialog?.close();
        this.updateTrigger();
    }

    html() {
        return renderDialog({ status: this.status, busy: this.busy, note: this.note });
    }

    paint() {
        if (this.dialog && this.status) this.dialog.overlay.innerHTML = this.html();
    }

    async claim() {
        if (this.busy || !this.currentUser) return;
        this.busy = true;
        this.note = null;
        this.paint();
        let result;
        try {
            result = await claimDailyReward(this.currentUser.user_id);
        } catch (error) {
            this.busy = false;
            this.note = { tone: 'error', text: error.message };
            this.paint();
            return;
        }
        this.busy = false;
        this.note = { tone: 'success', text: claimedLine(result) };
        globalThis.dispatchEvent(new CustomEvent('dailyRewardClaimed', { detail: result }));
        try {
            await this.refresh();
        } catch {
            // The claim went through: show it from the claim's own answer
            this.status = { ...this.status, can_claim_today: false, current_day: result.next_day };
            this.updateTrigger();
            this.paint();
        }
    }
}

export default DailyReward;
