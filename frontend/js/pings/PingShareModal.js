/**
 * The "Post on Pings" window: the picture and text of a finished game, what
 * the ping costs, then it goes under today's cur8.fun Pings wall, signed the
 * way the player logged in: with Keychain, or with the posting key kept at
 * login (asked for only when it is not there). A published ping fires
 * "pingPublished" so the coins shown elsewhere catch up.
 * What to show is worked out in pingShareView.js; the requests are in PingsAPI.js.
 */

import { escapeHtml, formatNumber } from '../leaderboard/rankList.js';
import { paintPingCard } from '../PingShareCard.js';
import postingKeyVault from '../PostingKeyVault.js';
import { dialogHtml, openDialog } from '../shell/dialog.js';
import { lineIcon } from '../shell/lineIcons.js';
import { SIGN_KEYCHAIN, signingFor, blockedReason, quotaLine, keyHint, isRefusedKey } from './pingShareView.js';

const POST_LABEL = 'Post ping';

// ---------------------------------------------------------------------------
// Markup
// ---------------------------------------------------------------------------

function renderSigning(signing, savedKey, keepKey) {
    if (signing === SIGN_KEYCHAIN) {
        return `<p class="dlg-sign">${lineIcon('key', 18)}<span>You'll confirm the ping in Steem Keychain.</span></p>`;
    }
    if (savedKey) {
        return `<p class="dlg-sign">${lineIcon('key', 18)}<span>Signed with the posting key you logged in with.</span></p>`;
    }
    return `
        <label class="dlg-label" for="pingKey">Posting key</label>
        <input type="password" id="pingKey" class="dlg-input" data-ping="key" autocomplete="off" spellcheck="false" placeholder="Starts with 5">
        <p class="dlg-hint">${keyHint(keepKey)}</p>`;
}

function renderPreview(preview, picture) {
    return `
        <img class="pg-card" src="${escapeHtml(picture.dataUrl)}" alt="Picture of your result" width="1200" height="630">
        <p class="pg-text">${escapeHtml(preview.text)}</p>
        <div data-ping="action"></div>`;
}

function renderAction(preview, signingHtml) {
    const blocked = blockedReason(preview);
    if (preview.already_shared) return `<p class="dlg-sign">${lineIcon('check', 18)}<span>${escapeHtml(blocked)}</span></p>`;
    return `
        ${blocked ? '' : signingHtml}
        <p class="dlg-cost">${escapeHtml(quotaLine(preview, formatNumber))}</p>
        <p class="dlg-note" data-ping="note" role="alert"${blocked ? '' : ' hidden'}>${escapeHtml(blocked)}</p>
        <button type="button" class="dlg-btn" data-action="post"${blocked ? ' disabled' : ''}>${POST_LABEL}</button>`;
}

function renderPosted(postUrl) {
    return `
        <div class="dlg-done" role="status">
            <span class="dlg-done-icon">${lineIcon('check', 28)}</span>
            <h3 class="dlg-done-title">Ping posted</h3>
            <p class="dlg-done-text">Your result is on cur8.fun Pings.</p>
            <a class="dlg-btn dlg-btn--link" href="${escapeHtml(postUrl)}" target="_blank" rel="noopener noreferrer">View the ping</a>
            <button type="button" class="dlg-btn dlg-btn--quiet" data-action="close">Close</button>
        </div>`;
}

// ---------------------------------------------------------------------------
// Behaviour
// ---------------------------------------------------------------------------

function loginMethod() {
    try {
        return localStorage.getItem('authMethod');
    } catch {
        return null; // storage unavailable
    }
}

/** The window lives on the page: leave the game's fullscreen to show it (and Keychain's popup) */
function exitFullscreen() {
    if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => { });
    } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
    }
}

class PingShareModal {
    dialog = null;
    sessionId = null;
    preview = null;
    picture = null;
    uploadedImageUrl = null;
    signing = null;
    keepKey = false;
    savedKey = null;
    busy = false;

    constructor(pingsAPI, { onShared = null, onClose = null } = {}) {
        this.pingsAPI = pingsAPI;
        this.onShared = onShared;
        this.onClose = onClose;
    }

    find(name) {
        return this.dialog?.overlay.querySelector(`[data-ping="${name}"]`) ?? null;
    }

    postButton() {
        return this.dialog?.overlay.querySelector('[data-action="post"]') ?? null;
    }

    /**
     * Open the window for an ended game session
     * @param {string} sessionId - Ended game session ID
     * @param {Object} [options]
     * @param {{dataUrl: string, base64: string}|null} [options.picture] - the game's own picture of its result,
     *   used instead of the platform's card (Hexforge sends its battle report)
     */
    async show(sessionId, { picture = null } = {}) {
        this.sessionId = sessionId;
        this.uploadedImageUrl = null;
        exitFullscreen();
        this.open();
        try {
            this.preview = await this.pingsAPI.preview(sessionId);
            [this.picture] = await Promise.all([picture ?? paintPingCard(this.preview.card), this.resolveSigning()]);
        } catch (error) {
            this.paintBody(`<p class="dlg-note" role="alert">${escapeHtml(error.message)}</p>`);
            return;
        }
        this.paintBody(renderPreview(this.preview, this.picture));
        this.paintAction();
    }

    open() {
        this.dialog?.close();
        this.dialog = openDialog({
            className: 'pg-overlay',
            html: dialogHtml({
                title: 'Post on Pings',
                className: 'pg-dialog',
                body: '<div data-ping="body"><p class="pg-loading" role="status">Preparing your ping…</p></div>',
            }),
            canClose: () => !this.busy,
            onClose: () => {
                this.dialog = null;
                this.onClose?.();
            },
        });
        this.dialog.overlay.addEventListener('click', (event) => {
            if (event.target.closest('[data-action="post"]')) this.post().catch((error) => console.error('[Pings]', error));
        });
    }

    async resolveSigning() {
        const { signing, keepKey } = signingFor(loginMethod(), this.pingsAPI.isKeychainAvailable());
        this.signing = signing;
        this.keepKey = keepKey;
        this.savedKey = keepKey ? await postingKeyVault.load(this.preview.card.username) : null;
    }

    paintBody(html) {
        const body = this.find('body');
        if (body) body.innerHTML = html;
    }

    paintAction() {
        const action = this.find('action');
        if (action) action.innerHTML = renderAction(this.preview, renderSigning(this.signing, this.savedKey, this.keepKey));
    }

    say(text) {
        const note = this.find('note');
        if (!note) return;
        note.textContent = text;
        note.hidden = !text;
    }

    setButton(label) {
        const button = this.postButton();
        if (button) button.textContent = label;
    }

    setBusy(busy) {
        this.busy = busy;
        const closeButton = this.dialog?.overlay.querySelector('.dlg-close');
        if (closeButton) closeButton.disabled = busy;
        const button = this.postButton();
        if (button) button.disabled = busy;
    }

    async post() {
        if (this.busy) return;
        const keyInput = this.find('key');
        const postingKey = this.savedKey || keyInput?.value.trim();
        if (this.signing !== SIGN_KEYCHAIN && !postingKey) {
            this.say('Enter your posting key to publish.');
            keyInput?.focus();
            return;
        }
        this.setBusy(true);
        this.say('');
        let postUrl;
        try {
            postUrl = await this.publish(postingKey);
        } catch (error) {
            await this.onFailure(error);
            return;
        }
        this.setBusy(false);
        this.paintBody(renderPosted(postUrl));
        this.dialog?.overlay.querySelector('.dlg-done .dlg-btn')?.focus();
        globalThis.dispatchEvent(new CustomEvent('pingPublished', { detail: { sessionId: this.sessionId, postUrl } }));
        this.onShared?.(this.sessionId);
    }

    /** @returns {Promise<string>} the ping's address */
    async publish(postingKey) {
        this.setButton('Uploading the picture…');
        this.uploadedImageUrl ??= await this.pingsAPI.uploadImage(this.picture.base64);
        if (this.signing === SIGN_KEYCHAIN) return this.publishWithKeychain();

        this.setButton('Publishing…');
        const result = await this.pingsAPI.publishWithKey(this.sessionId, postingKey, this.uploadedImageUrl);
        if (this.keepKey && !this.savedKey) await postingKeyVault.save(this.preview.card.username, postingKey);
        return result.post_url;
    }

    async publishWithKeychain() {
        this.setButton('Waiting for Keychain…');
        const prepared = await this.pingsAPI.prepare(this.sessionId, this.uploadedImageUrl);
        await this.pingsAPI.broadcastWithKeychain(prepared.author, prepared.keychain_operations);
        // The ping is on the chain: a failed confirmation must not tell the player it was not posted
        await this.pingsAPI.confirm(this.sessionId, prepared.permlink)
            .catch((error) => console.error('Ping confirmation failed:', error));
        return prepared.post_url;
    }

    async onFailure(error) {
        const refused = Boolean(this.savedKey) && isRefusedKey(error);
        if (refused) {
            // The kept key no longer signs for the account (changed on the chain): ask for it
            await postingKeyVault.clear();
            this.savedKey = null;
            this.paintAction();
        }
        this.setBusy(false);
        this.setButton(POST_LABEL);
        this.say(refused ? 'Your saved posting key was refused. Enter it again.' : error.message || 'The ping could not be posted.');
    }
}

export default PingShareModal;
