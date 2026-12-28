/**
 * The daily reward requests: the week's status and today's claim.
 */

function url(path, userId) {
    const base = globalThis.ENV?.API_URL || globalThis.location.origin;
    return `${base}/users/${path}/${encodeURIComponent(userId)}`;
}

/** The status of the week; throws when it cannot be read. */
export async function fetchDailyStatus(userId) {
    const response = await fetch(url('daily-login-status', userId));
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) throw new Error('The daily reward could not be loaded.');
    return data;
}

/** Claim today's coins; throws with the server's reason. */
export async function claimDailyReward(userId) {
    const response = await fetch(url('daily-login-claim', userId), { method: 'POST', credentials: 'include' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.success) {
        throw new Error(typeof data.detail === 'string' ? data.detail : 'The reward could not be claimed. Try again.');
    }
    return data;
}
