/**
 * What the sign-in page (auth.html) checks and says, from plain values.
 * Pure functions.
 */

export const METHODS = ['keychain', 'postingkey', 'guest'];

// Steem private keys are WIF: they start with 5 and are about 51 characters
const POSTING_KEY_MIN_LENGTH = 50;

const REASONS = {
    platform_reset: 'The platform has been reset. Sign in again to keep playing.',
    session_expired: 'Your session has expired. Sign in again to keep playing.',
};

/** "@Name " → "name" */
export function normalizeUsername(raw) {
    const name = String(raw ?? '').trim().toLowerCase();
    return name.startsWith('@') ? name.slice(1) : name;
}

/** What is wrong with a posting key as typed ('' when it looks right). */
export function postingKeyProblem(key) {
    const value = String(key ?? '').trim();
    if (!value) return 'Enter your posting key.';
    if (value.length < POSTING_KEY_MIN_LENGTH || !value.startsWith('5')) {
        return 'That is not a posting key: Steem keys start with 5 and are about 51 characters long.';
    }
    return '';
}

/** Why the player was sent here, from the page's query string ('' for none). */
export function reasonText(search) {
    const reason = new URLSearchParams(search ?? '').get('reason');
    return Object.hasOwn(REASONS, reason ?? '') ? REASONS[reason] : '';
}

/** The message Keychain signs: the name and the time in seconds. */
export function keychainMessage(username, nowMs) {
    return `${username}|${Math.floor(nowMs / 1000)}`;
}

/** The name shown for a stored user. */
export function userLabel(user) {
    return user?.username || user?.user_id || 'this account';
}

/** The welcome line after signing in. */
export function welcomeText(user) {
    return user?.is_anonymous ? 'Guest account ready. Opening the games…' : `Welcome, ${userLabel(user)}. Opening the games…`;
}
