/**
 * Support to CUR8 on the Steem chain, through Steem Keychain: the cur8.witness
 * vote and the SP delegation to @cur8, then the new multiplier saved on the
 * backend and in the signed-in user.
 */

import AuthManager from '../auth.js';
import { config } from '../config.js';
import { SteemProfileService } from '../SteemProfileService.js';

export const steemProfileService = new SteemProfileService();

const WITNESS = 'cur8.witness';
const DELEGATEE = 'cur8';

export function apiUrl() {
    return globalThis.ENV?.API_URL || config.API_URL || globalThis.location.origin;
}

/** @returns {Promise<Object>} the breakdown of /users/multiplier-breakdown/:id */
export async function fetchMultiplierBreakdown(userId) {
    const response = await fetch(`${apiUrl()}/users/multiplier-breakdown/${encodeURIComponent(userId)}`);
    if (!response.ok) throw new Error('Failed to load the multiplier breakdown');
    const json = await response.json();
    return json.breakdown;
}

function keychain() {
    if (!globalThis.steem_keychain) throw new Error('Steem Keychain not found');
    return globalThis.steem_keychain;
}

function errorText(response, fallback) {
    if (response?.error) return response.error.message || JSON.stringify(response.error);
    if (response?.message) return response.message;
    if (response) return JSON.stringify(response);
    return fallback;
}

/** Keychain callback → promise: success flag, a result or a transaction id mean done. */
function settle(resolve, reject, fallback) {
    return (response) => {
        if (response?.success === true || response?.success === 'true' || response?.result) {
            resolve(response);
        } else if (typeof response === 'string' && response.length > 0) {
            resolve({ tx: response });
        } else {
            reject(new Error(errorText(response, fallback)));
        }
    };
}

/** Vote cur8.witness from the player's Steem account. */
export function voteCur8Witness(steemName) {
    if (!steemName) return Promise.reject(new Error('No Steem username available'));
    let kc;
    try {
        kc = keychain();
    } catch (error) {
        return Promise.reject(error);
    }
    return new Promise((resolve, reject) => {
        if (typeof kc.requestWitnessVote === 'function') {
            try {
                kc.requestWitnessVote(steemName, WITNESS, true, settle(resolve, reject, 'No response from Keychain'));
                return;
            } catch (error) {
                console.warn('requestWitnessVote failed, falling back to broadcast', error);
            }
        }
        const ops = [['account_witness_vote', { voter: steemName, witness: WITNESS, approve: true }]];
        kc.requestBroadcast(steemName, ops, 'active', settle(resolve, reject, 'No response from Keychain'));
    });
}

/** Delegate this much SP to @cur8 (it replaces the previous delegation). */
export async function delegateToCur8(steemName, amountSp) {
    if (!steemName) throw new Error('No Steem username available');
    const kc = keychain();
    const amount = Number(amountSp) || 0;
    if (amount <= 0) throw new Error('Invalid delegation amount');

    const vestsPerSteem = await steemProfileService._getVestsToSpRatio();
    const vestingShares = `${(amount * Number(vestsPerSteem)).toFixed(6)} VESTS`;

    return new Promise((resolve, reject) => {
        if (typeof kc.requestDelegateVestingShares === 'function') {
            kc.requestDelegateVestingShares(steemName, DELEGATEE, vestingShares, settle(resolve, reject, 'Delegation failed'));
            return;
        }
        const ops = [['delegate_vesting_shares', { delegator: steemName, delegatee: DELEGATEE, vesting_shares: vestingShares }]];
        kc.requestBroadcast(steemName, ops, 'active', settle(resolve, reject, 'Delegation broadcast failed'));
    });
}

/** Save the new support on the backend and in the signed-in user. */
export async function saveCur8Support(votesWitness, delegationAmount) {
    const user = AuthManager.getUser();
    if (!user?.user_id) throw new Error('No user logged in');

    const url = `${apiUrl()}/users/update-steem-data/${encodeURIComponent(user.user_id)}?votes_witness=${votesWitness}&delegation_amount=${delegationAmount}`;
    const response = await fetch(url, { method: 'POST' });
    if (!response.ok) throw new Error('Backend update failed');
    const result = await response.json();

    const updatedUser = {
        ...user,
        cur8_multiplier: result.cur8_multiplier,
        votes_cur8_witness: result.votes_cur8_witness,
        delegation_amount: result.delegation_amount,
    };
    AuthManager.setUser(updatedUser);
    globalThis.dispatchEvent(new CustomEvent('multiplierUpdated', { detail: updatedUser }));
    return result;
}

/** Read the support from the chain and save it (when the direct save failed). */
export async function refreshCur8Support(steemName) {
    if (!steemName) throw new Error('No Steem username available');
    const profile = await steemProfileService.fetchProfile(steemName, { includeCur8Support: true });
    return saveCur8Support(profile.votesCur8Witness, profile.delegationAmount || 0);
}

/** SP the account can delegate to @cur8: its own SP less what it lends to others. */
export async function delegableSp(steemName) {
    const profile = await steemProfileService.fetchProfile(steemName);
    if (!profile?.account) return null;
    const vests = (text) => Number.parseFloat(String(text || '0 VESTS').split(' ')[0]) || 0;

    const vestsPerSteem = await steemProfileService._getVestsToSpRatio();
    const toCur8 = await delegatedToCur8Vests(profile.account.name);
    const toOthers = Math.max(0, vests(profile.account.delegated_vesting_shares) - toCur8);
    const free = Math.max(0, vests(profile.account.vesting_shares) - toOthers);
    return Math.floor(free / (vestsPerSteem || 1));

    async function delegatedToCur8Vests(name) {
        try {
            const outgoing = await steemProfileService.getOutgoingVestingDelegations(name);
            if (!Array.isArray(outgoing)) return 0;
            return outgoing
                .filter((d) => d.delegatee === DELEGATEE)
                .reduce((sum, d) => sum + vests(d.vesting_shares), 0);
        } catch (error) {
            console.error('Error fetching delegations to cur8:', error);
            return 0;
        }
    }
}
