/**
 * The CUR8 multiplier window: what makes up the multiplier, and the two ways to
 * raise it (cur8.witness vote, SP delegation to @cur8) through Steem Keychain.
 * Opened from the profile and from the navbar multiplier card.
 */

import AuthManager from '../auth.js';
import { escapeHtml, formatNumber } from '../leaderboard/rankList.js';
import { steemNameOf } from './profileView.js';
import {
    MAX_MULTIPLIER, delegationPreview, sliderTicks, initialSliderMax, votesWitness, boostTips, formatBonus,
} from './multiplierMath.js';
import {
    fetchMultiplierBreakdown, voteCur8Witness, delegateToCur8, saveCur8Support, refreshCur8Support, delegableSp,
} from './cur8Support.js';
import { dialogHtml, openDialog } from '../shell/dialog.js';

const RESET_MS = 3000;

let open = null;

/**
 * Open the window.
 * @param {Object} breakdown - /users/multiplier-breakdown/:id
 */
export function showCur8MultiplierModal(breakdown) {
    open?.close();
    const user = AuthManager.getUser?.();
    const dialog = openDialog({ html: renderDialog(breakdown) });
    open = dialog;
    const { overlay } = dialog;

    const reopen = async () => {
        const fresh = await fetchMultiplierBreakdown(user.user_id);
        showCur8MultiplierModal(fresh);
    };
    bindVote(overlay, breakdown, user, reopen);
    bindDelegation(overlay, breakdown, user, reopen);
}

// ---------------------------------------------------------------------------
// HTML
// ---------------------------------------------------------------------------

function renderDialog(breakdown) {
    const total = Number(breakdown.final_multiplier) || 1;
    const fill = Math.min(100, (total / MAX_MULTIPLIER) * 100);
    const body = `
            <p class="mx-intro">It multiplies the XP you earn in every game.</p>
            <div class="mx-total">
                <span class="mx-total-value" data-mx="total">${total.toFixed(2)}×</span>
                <span class="mx-total-note">out of ${MAX_MULTIPLIER}× max</span>
            </div>
            <div class="mx-bar" aria-hidden="true"><span style="width:${fill.toFixed(1)}%"></span></div>
            <ul class="mx-parts">
                <li class="mx-part">
                    <span class="mx-part-name">Base</span>
                    <span class="mx-part-value">${formatBonus(breakdown.base, 1)}</span>
                </li>
                ${renderWitness(breakdown)}
                ${renderDelegation(breakdown)}
            </ul>
            ${renderTips(breakdown)}
            <p class="mx-status" data-mx="status" aria-live="polite"></p>`;
    return dialogHtml({ title: 'CUR8 multiplier', body });
}

function renderWitness(breakdown) {
    const voting = Number(breakdown.witness_bonus) > 0;
    const action = voting ? '' : '<button type="button" class="mx-btn" data-mx="vote">Vote</button>';
    return `
        <li class="mx-part${voting ? ' is-on' : ''}">
            <span class="mx-part-text">
                <span class="mx-part-name">Witness vote</span>
                <span class="mx-part-note">${voting ? 'You vote for cur8.witness' : 'Not voting yet'}</span>
            </span>
            ${action}
            <span class="mx-part-value">${formatBonus(breakdown.witness_bonus, 1)}</span>
        </li>`;
}

function renderDelegation(breakdown) {
    const delegated = Number(breakdown.delegation_amount) || 0;
    const on = Number(breakdown.delegation_bonus) > 0;
    return `
        <li class="mx-part mx-part--delegation${on ? ' is-on' : ''}">
            <span class="mx-part-text">
                <span class="mx-part-name">SP delegation</span>
                <span class="mx-part-note">${formatNumber(Math.round(delegated))} SP delegated to @cur8</span>
            </span>
            <span class="mx-part-value" data-mx="delegation">${formatBonus(breakdown.delegation_bonus)}</span>
            <div class="mx-slider-row">
                <input type="range" class="mx-slider" data-mx="slider" min="0" max="10000" step="1"
                    value="${Math.round(delegated)}" list="mxTicks" aria-label="SP to delegate">
                <datalist id="mxTicks"></datalist>
                <button type="button" class="mx-btn" data-mx="delegate">Delegate</button>
            </div>
            <p class="mx-slider-note" data-mx="selected"></p>
        </li>`;
}

function renderTips(breakdown) {
    const tips = boostTips(breakdown);
    if (tips.length === 0) return '';
    const items = tips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join('');
    return `
        <div class="mx-tips">
            <h3 class="mx-tips-title">How to raise it</h3>
            <ul class="mx-tips-list">${items}</ul>
        </div>`;
}

// ---------------------------------------------------------------------------
// Behaviour
// ---------------------------------------------------------------------------

function setStatus(overlay, text) {
    const status = overlay.querySelector('[data-mx="status"]');
    if (status) status.textContent = text;
}

/** Busy label while it runs, then "done" or "failed" for a moment. */
async function runButton(button, busyText, doneText, task) {
    const idle = button.textContent;
    button.disabled = true;
    button.textContent = busyText;
    try {
        await task();
        button.textContent = doneText;
    } catch (error) {
        console.error(error);
        button.textContent = 'Failed';
    } finally {
        setTimeout(() => {
            button.disabled = false;
            if (button.isConnected) button.textContent = idle;
        }, RESET_MS);
    }
}

function bindVote(overlay, breakdown, user, reopen) {
    const button = overlay.querySelector('[data-mx="vote"]');
    if (!button) return;
    button.addEventListener('click', () => runButton(button, 'Voting…', 'Voted', async () => {
        await voteCur8Witness(steemNameOf(user));
        setStatus(overlay, 'Vote sent. Updating your multiplier…');
        const delegated = Number(breakdown?.delegation_amount ?? user?.delegation_amount) || 0;
        try {
            await saveCur8Support(true, delegated);
        } catch (error) {
            console.error('Saving the vote failed, reading it from the chain:', error);
            await refreshCur8Support(steemNameOf(user));
        }
        await reopen();
    }));
}

function bindDelegation(overlay, breakdown, user, reopen) {
    const slider = overlay.querySelector('[data-mx="slider"]');
    const button = overlay.querySelector('[data-mx="delegate"]');
    if (!slider || !button) return;

    const delegated = Number(breakdown.delegation_amount || 0);
    let available = initialSliderMax(breakdown, user?.steem_power);
    setSliderRange(overlay, slider, available, delegated);

    const update = () => updatePreview(overlay, slider, breakdown, available);
    slider.addEventListener('input', update);
    update();

    const steemName = steemNameOf(user);
    if (steemName) {
        delegableSp(steemName).then((sp) => {
            if (sp === null || !slider.isConnected) return;
            available = sp;
            setSliderRange(overlay, slider, sp, delegated);
            update();
        }).catch((error) => console.error('Error reading the SP balance:', error));
    }

    button.addEventListener('click', () => runButton(button, 'Delegating…', 'Delegated', async () => {
        const amount = Number(slider.value) || 0;
        await delegateToCur8(steemName, amount);
        setStatus(overlay, 'Delegation sent. Updating your multiplier…');
        try {
            await saveCur8Support(votesWitness(breakdown, user), amount);
        } catch (error) {
            console.error('Saving the delegation failed, reading it from the chain:', error);
            await refreshCur8Support(steemName).catch((refreshError) => console.error(refreshError));
        }
        await reopen();
    }));
}

function setSliderRange(overlay, slider, max, delegated) {
    slider.max = String(Math.max(1, max));
    slider.value = String(Math.min(Number(slider.value) || delegated, Number(slider.max)));
    const datalist = overlay.querySelector('#mxTicks');
    if (!datalist) return;
    datalist.innerHTML = sliderTicks(Math.max(1, max), delegated).map((n) => `<option value="${n}"></option>`).join('');
}

function updatePreview(overlay, slider, breakdown, available) {
    const sp = Math.max(0, Number(slider.value) || 0);
    const { bonus, total } = delegationPreview(breakdown, sp);
    overlay.querySelector('[data-mx="delegation"]').textContent = formatBonus(bonus);
    overlay.querySelector('[data-mx="total"]').textContent = `${total.toFixed(2)}×`;
    const button = overlay.querySelector('[data-mx="delegate"]');
    if (!button.disabled) button.textContent = `Delegate ${formatNumber(sp)} SP`;
    overlay.querySelector('[data-mx="selected"]').textContent =
        `${formatNumber(sp)} SP selected · ${formatNumber(Math.floor(available))} SP available`;
}
