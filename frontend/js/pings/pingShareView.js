/**
 * What the "Post on Pings" window says and allows, worked out from the
 * server's preview (no DOM, no requests).
 */

export const SIGN_KEYCHAIN = 'keychain';
export const SIGN_POSTING_KEY = 'posting_key';

/**
 * How the ping is signed: the way the player logged in; when that is not
 * known, with Keychain if it is installed. `keepKey` is true when the posting
 * key may stay in this browser (the player logged in with it).
 */
export function signingFor(authMethod, hasKeychain) {
    if (authMethod === 'steem_posting_key') return { signing: SIGN_POSTING_KEY, keepKey: true };
    const withKeychain = authMethod === 'steem_keychain' || hasKeychain;
    return { signing: withKeychain ? SIGN_KEYCHAIN : SIGN_POSTING_KEY, keepKey: false };
}

/** Why the ping cannot be posted now ('' when it can). */
export function blockedReason({ already_shared: shared, cost_coins: cost, remaining_today: remaining, daily_limit: limit, balance }) {
    if (shared) return 'You already shared this game on Pings.';
    if (remaining <= 0) return `You posted ${limit} pings today. Come back tomorrow.`;
    if (balance < cost) return 'Not enough coins for a ping.';
    return '';
}

/** The cost line; `format` turns a number into its display text. */
export function quotaLine({ cost_coins: cost, remaining_today: remaining, daily_limit: limit, balance }, format) {
    return `Costs ${format(cost)} coins · You have ${format(balance)} · ${remaining} of ${limit} pings left today`;
}

export function keyHint(keepKey) {
    return keepKey
        ? 'Kept encrypted in this browser for your next pings, until you log out.'
        : 'Used only for this ping, never stored.';
}

/** Whether the error says the key kept in this browser no longer signs for the account. */
export function isRefusedKey(error) {
    return error?.status === 401 && /posting key/i.test(error.message);
}
