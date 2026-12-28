/**
 * The sign-in requests of auth.html: Keychain signature, posting key, guest.
 * Each one resolves with the server's answer ({message, user}) or throws with
 * the server's reason.
 */

function usersUrl(path) {
    return `${globalThis.ENV?.API_URL || 'http://localhost:8000'}/users${path}`;
}

async function post(path, body, fallback) {
    const response = await fetch(usersUrl(path), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : fallback);
    return data;
}

/** A message signed by Keychain with the posting key. */
export function signInWithSignature(username, message, signature) {
    return post('/steem-auth', { username, signature, message, cur8_multiplier: 1 }, 'Authentication failed');
}

/** The posting key itself, checked by the server on the Steem blockchain. */
export function signInWithPostingKey(username, postingKey) {
    return post('/steem-posting-key-auth', { username, posting_key: postingKey, cur8_multiplier: 1 }, 'Authentication failed');
}

/** A new guest account. */
export function createGuest() {
    return post('/anonymous', { cur8_multiplier: 1 }, 'The guest account could not be created');
}
