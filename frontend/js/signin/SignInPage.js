/**
 * The sign-in page (auth.html): Steem Keychain, posting key or guest. The
 * signed-in user goes to localStorage (currentUser, authMethod) and the site
 * opens; a posting key is kept encrypted (PostingKeyVault) to sign pings, any
 * other way in forgets it. What to check and say is in signInView.js, the
 * requests are in signInAPI.js.
 */

import { METHODS, normalizeUsername, postingKeyProblem, reasonText, keychainMessage, userLabel, welcomeText } from './signInView.js';
import { signInWithSignature, signInWithPostingKey, createGuest } from './signInAPI.js';

const KEYCHAIN_STORE_URL = 'https://chrome.google.com/webstore/detail/steem-keychain/lkcjlnjfpbikmcmbachjpdbijejflpcm';
// Long enough to read the welcome line
const OPEN_SITE_DELAY_MS = 1200;

const page = document.querySelector('.si-page');

function part(name, root = page) {
    return root.querySelector(`[data-si="${name}"]`);
}

// ---------------------------------------------------------------------------
// Status lines and buttons
// ---------------------------------------------------------------------------

function setStatus(form, tone, text, link = null) {
    const status = part('status', form);
    status.dataset.tone = tone;
    status.textContent = text;
    if (link) {
        const anchor = document.createElement('a');
        anchor.href = link.href;
        anchor.target = '_blank';
        anchor.rel = 'noopener';
        anchor.textContent = link.text;
        status.append(' ', anchor);
    }
}

function setBusy(form, busy) {
    form.querySelector('button[type="submit"]').disabled = busy;
}

function fail(form, input, text) {
    setStatus(form, 'error', text);
    input?.focus();
}

// ---------------------------------------------------------------------------
// Signing in
// ---------------------------------------------------------------------------

/** Keep the posting key so pings are signed without asking again; null forgets it. */
async function keepPostingKey(account, postingKey = null) {
    try {
        const { default: vault } = await import('../PostingKeyVault.js');
        await (account && postingKey ? vault.save(account, postingKey) : vault.clear());
    } catch (error) {
        console.warn('Posting key vault unavailable:', error);
    }
}

/** Store the user and open the site; key is {account, postingKey} for a posting key sign-in. */
async function finish(form, data, method, key = null) {
    localStorage.setItem('currentUser', JSON.stringify(data.user));
    localStorage.setItem('authMethod', method);
    await keepPostingKey(key?.account ?? null, key?.postingKey ?? null);
    setStatus(form, 'success', welcomeText(data.user));
    setTimeout(() => { globalThis.location.href = '/'; }, OPEN_SITE_DELAY_MS);
}

async function attempt(form, request, onSuccess) {
    setBusy(form, true);
    try {
        await onSuccess(await request());
    } catch (error) {
        setStatus(form, 'error', error.message || 'Something went wrong. Try again.');
        setBusy(form, false);
    }
}

function keychainSignature(username, message) {
    return new Promise((resolve, reject) => {
        globalThis.steem_keychain.requestSignBuffer(username, message, 'Posting', (response) => {
            if (response?.success) resolve(response.result);
            else reject(new Error('The signature was cancelled or failed.'));
        });
    });
}

function onKeychain(form) {
    const input = form.elements.username;
    if (!globalThis.steem_keychain) {
        setStatus(form, 'error', 'Steem Keychain is not installed in this browser.', { href: KEYCHAIN_STORE_URL, text: 'Get it from the Chrome Web Store' });
        return;
    }
    const username = normalizeUsername(input.value);
    if (!username) {
        fail(form, input, 'Enter your Steem username.');
        return;
    }
    setStatus(form, 'info', 'Confirm the signature in Keychain…');
    const message = keychainMessage(username, Date.now());
    attempt(form, async () => {
        const signature = await keychainSignature(username, message);
        setStatus(form, 'info', 'Checking the signature…');
        return signInWithSignature(username, message, signature);
    }, (data) => finish(form, data, 'steem_keychain'));
}

function onPostingKey(form) {
    const nameInput = form.elements.username;
    const keyInput = form.elements.password;
    const username = normalizeUsername(nameInput.value);
    const postingKey = keyInput.value.trim();
    if (!username) {
        fail(form, nameInput, 'Enter your Steem username.');
        return;
    }
    const problem = postingKeyProblem(postingKey);
    if (problem) {
        fail(form, keyInput, problem);
        return;
    }
    setStatus(form, 'info', 'Checking the posting key…');
    attempt(form, () => signInWithPostingKey(username, postingKey), (data) => {
        keyInput.value = '';
        return finish(form, data, 'steem_posting_key', { account: username, postingKey });
    });
}

function onGuest(form) {
    setStatus(form, 'info', 'Creating a guest account…');
    attempt(form, createGuest, (data) => finish(form, data, 'anonymous'));
}

const SUBMIT = { keychain: onKeychain, postingkey: onPostingKey, guest: onGuest };

// ---------------------------------------------------------------------------
// Tabs and notices
// ---------------------------------------------------------------------------

function showMethod(method) {
    for (const tab of page.querySelectorAll('.si-tab')) {
        const on = tab.dataset.method === method;
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
    }
    for (const panel of page.querySelectorAll('.si-panel')) {
        panel.hidden = panel.dataset.method !== method;
    }
}

function onTabKey(event) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const index = METHODS.indexOf(event.target.dataset.method);
    const next = METHODS[(index + step + METHODS.length) % METHODS.length];
    showMethod(next);
    page.querySelector(`.si-tab[data-method="${next}"]`).focus();
}

function showNotice(text, actions = []) {
    const notice = part('notice');
    const line = document.createElement('p');
    line.className = 'si-notice-text';
    line.textContent = text;
    notice.replaceChildren(line);
    if (actions.length > 0) {
        const row = document.createElement('div');
        row.className = 'si-notice-actions';
        row.append(...actions);
        notice.append(row);
    }
    notice.hidden = false;
}

function noticeButton(text, primary, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = primary ? 'si-btn si-btn--small' : 'si-btn si-btn--small si-btn--quiet';
    button.textContent = text;
    button.addEventListener('click', onClick);
    return button;
}

function storedUser() {
    try {
        return JSON.parse(localStorage.getItem('currentUser') || 'null');
    } catch {
        return null;
    }
}

/** Already signed in: go on, or forget that account and pick another way in. */
function offerStoredUser(user) {
    showNotice(`You are signed in as ${userLabel(user)}.`, [
        noticeButton('Continue', true, () => { globalThis.location.href = '/'; }),
        noticeButton('Use another account', false, () => {
            localStorage.removeItem('currentUser');
            localStorage.removeItem('authMethod');
            keepPostingKey(null);
            part('notice').hidden = true;
        }),
    ]);
}

function init() {
    const tabs = part('tabs');
    tabs.addEventListener('click', (event) => {
        const tab = event.target.closest('.si-tab');
        if (tab) showMethod(tab.dataset.method);
    });
    tabs.addEventListener('keydown', onTabKey);

    for (const form of page.querySelectorAll('.si-panel')) {
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            SUBMIT[form.dataset.method](form);
        });
    }

    const reason = reasonText(globalThis.location.search);
    if (reason) {
        showNotice(reason);
        globalThis.history.replaceState({}, document.title, globalThis.location.pathname);
    }
    const user = storedUser();
    if (user) offerStoredUser(user);
}

init();
