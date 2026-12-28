/**
 * The "Share on Steem" window: an optional message and images, then the post
 * is signed with Steem Keychain or the posting key. A published post fires
 * "steemPostPublished" so the coins and the profile's share button catch up.
 * What to show is worked out in steemPostView.js; the requests are in
 * SteemPostAPI.js and ImageUploadService.js.
 */

import imageUploadService from '../ImageUploadService.js';
import { escapeHtml, formatNumber } from '../leaderboard/rankList.js';
import { dialogHtml, openDialog } from '../shell/dialog.js';
import { lineIcon, ICON_CLOSE } from '../shell/lineIcons.js';
import {
    POST_COST, MAX_IMAGES, sortPickedFiles, imagesStatus, imagesMarkdown,
    withImages, isCompletePost, canAfford, costLine, publishedLine,
} from './steemPostView.js';

const PUBLISH_LABEL = `Publish · ${formatNumber(POST_COST)} coins`;

// ---------------------------------------------------------------------------
// Markup
// ---------------------------------------------------------------------------

function renderSigning(hasKeychain) {
    if (hasKeychain) {
        return `<p class="dlg-sign">${lineIcon('key', 18)}<span>You'll confirm the post in Steem Keychain.</span></p>`;
    }
    return `
        <label class="dlg-label" for="spKey">Posting key</label>
        <input type="password" id="spKey" class="dlg-input" data-sp="key" autocomplete="off" spellcheck="false" placeholder="Starts with 5">
        <p class="dlg-hint">Used only for this post, never stored.</p>`;
}

function renderForm(hasKeychain) {
    return `
        <p class="sp-intro">Your stats go out as a Steem post. Add a few words of your own if you like.</p>
        <label class="dlg-label" for="spMessage">Your message <span class="sp-optional">optional</span></label>
        <textarea id="spMessage" class="dlg-input sp-message" data-sp="message" rows="5"
            placeholder="A good week, a new level, the game you can't stop playing…"></textarea>
        <div class="sp-row">
            <span class="dlg-label">Images <span class="sp-optional">up to ${MAX_IMAGES}</span></span>
            <button type="button" class="sp-ghost" data-action="pick">${lineIcon('plus', 16)}Add images</button>
        </div>
        <input type="file" accept="image/*" multiple hidden data-sp="file">
        <ul class="sp-thumbs" data-sp="thumbs" hidden></ul>
        <p class="sp-status" data-sp="images" role="status"></p>
        ${renderSigning(hasKeychain)}
        <p class="dlg-cost" data-sp="cost">${escapeHtml(costLine(null, formatNumber))}</p>
        <p class="dlg-note" data-sp="note" role="alert" hidden></p>
        <button type="button" class="dlg-btn" data-action="publish">${escapeHtml(PUBLISH_LABEL)}</button>`;
}

function renderDialog(body) {
    return dialogHtml({
        title: 'Share on Steem',
        className: 'sp-dialog',
        logo: '<img class="sp-logo" src="./icons/steem.png" alt="" width="28" height="28">',
        body: `<div data-sp="body">${body}</div>`,
    });
}

function renderPublished(postUrl, recorded) {
    const link = postUrl
        ? `<a class="dlg-btn dlg-btn--link" href="${escapeHtml(postUrl)}" target="_blank" rel="noopener noreferrer">View the post</a>`
        : '';
    return `
        <div class="dlg-done" role="status">
            <span class="dlg-done-icon">${lineIcon('check', 28)}</span>
            <h3 class="dlg-done-title">Posted on Steem</h3>
            <p class="dlg-done-text">${escapeHtml(publishedLine(recorded))}</p>
            ${link}
            <button type="button" class="dlg-btn dlg-btn--quiet" data-action="close">Close</button>
        </div>`;
}

function renderThumb(image) {
    const item = document.createElement('li');
    item.className = 'sp-thumb is-uploading';
    const img = document.createElement('img');
    img.src = image.previewUrl;
    img.alt = '';
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'sp-thumb-remove';
    remove.setAttribute('aria-label', 'Remove image');
    remove.innerHTML = ICON_CLOSE;
    remove.dataset.action = 'remove';
    remove.dataset.image = String(image.id);
    item.append(img, remove);
    return item;
}

// ---------------------------------------------------------------------------
// Behaviour
// ---------------------------------------------------------------------------

class SteemPostModal {
    dialog = null;
    /** Each: { id, previewUrl, url: string|null, status: 'uploading'|'done', element } */
    images = [];
    nextImageId = 0;
    balance = null;
    busy = false;

    constructor(steemPostAPI, coinAPI, authManager) {
        this.steemPostAPI = steemPostAPI;
        this.coinAPI = coinAPI;
        this.authManager = authManager;
    }

    user() {
        return this.authManager.getUser();
    }

    steemName() {
        const user = this.user();
        return user?.steem_username || user?.username || '';
    }

    get overlay() {
        return this.dialog?.overlay ?? null;
    }

    find(name) {
        return this.overlay?.querySelector(`[data-sp="${name}"]`) ?? null;
    }

    /** Open the window (signed-in Steem players only). */
    async show() {
        if (!this.user()?.user_id) return;
        this.dialog?.close();
        const form = this.steemName()
            ? renderForm(this.steemPostAPI.isKeychainAvailable())
            : '<p class="sp-intro">Only Steem accounts can post. Sign in with your Steem account to share your stats.</p>';
        this.open(renderDialog(form));
        if (this.steemName()) await this.loadBalance();
    }

    open(html) {
        this.dialog = openDialog({
            html,
            // Not while a post is on its way: its outcome must be seen
            canClose: () => !this.busy,
            onClose: () => {
                this.dialog = null;
                for (const image of this.images) URL.revokeObjectURL(image.previewUrl);
                this.images = [];
            },
        });
        this.overlay.addEventListener('click', (event) => this.onClick(event));
        this.overlay.addEventListener('change', (event) => this.onPick(event));
    }

    setBusy(busy) {
        this.busy = busy;
        const closeButton = this.overlay?.querySelector('.dlg-close');
        if (closeButton) closeButton.disabled = busy;
    }

    onClick(event) {
        const button = event.target.closest('[data-action]');
        const action = button?.dataset.action;
        if (action === 'pick') this.find('file')?.click();
        else if (action === 'remove') this.removeImage(Number(button.dataset.image));
        else if (action === 'publish') this.publish().catch((error) => console.error('[SteemPost]', error));
    }

    // --- balance and messages ---

    async loadBalance() {
        try {
            const data = await this.coinAPI.getUserBalance(this.user().user_id);
            this.balance = Number(data?.balance) || 0;
        } catch {
            this.balance = null;
            this.say('Your balance could not be loaded. The server still checks it when you publish.');
        }
        this.paintCost();
    }

    paintCost() {
        const cost = this.find('cost');
        if (cost) cost.textContent = costLine(this.balance, formatNumber);
        if (!this.busy) this.setButton(canAfford(this.balance) ? PUBLISH_LABEL : 'Not enough coins', !canAfford(this.balance));
    }

    setButton(label, disabled) {
        const button = this.overlay?.querySelector('[data-action="publish"]');
        if (!button) return;
        button.textContent = label;
        button.disabled = disabled;
    }

    say(text) {
        const note = this.find('note');
        if (!note) return;
        note.textContent = text;
        note.hidden = !text;
    }

    // --- images ---

    onPick(event) {
        const input = event.target;
        if (input.dataset.sp !== 'file') return;
        const files = Array.from(input.files || []);
        input.value = ''; // picking the same file again fires "change" again
        if (files.length === 0) return;
        const { accepted, rejected } = sortPickedFiles(files, {
            free: MAX_IMAGES - this.images.length,
            isSizeOk: (file) => imageUploadService.isFileSizeValid(file),
            maxMb: imageUploadService.MAX_FILE_SIZE_MB,
        });
        this.say(rejected.join(' '));
        for (const file of accepted) this.upload(file).catch((error) => console.error('[SteemPost]', error));
    }

    async upload(file) {
        const image = { id: this.nextImageId++, previewUrl: URL.createObjectURL(file), url: null, status: 'uploading', element: null };
        image.element = renderThumb(image);
        this.images.push(image);
        this.find('thumbs')?.appendChild(image.element);
        this.paintImages();
        try {
            image.url = await imageUploadService.uploadImage(file, this.steemName());
        } catch (error) {
            if (!this.images.includes(image)) return;
            this.removeImage(image.id);
            const reason = /timeout/i.test(error.message) ? 'the connection timed out' : error.message;
            this.say(`"${file.name}" could not be uploaded: ${reason}`);
            return;
        }
        // Removed, or the window closed, while it uploaded
        if (!this.images.includes(image)) return;
        image.status = 'done';
        image.element.classList.remove('is-uploading');
        this.paintImages();
    }

    removeImage(id) {
        const index = this.images.findIndex((image) => image.id === id);
        if (index === -1) return;
        const [image] = this.images.splice(index, 1);
        image.element?.remove();
        URL.revokeObjectURL(image.previewUrl);
        this.paintImages();
    }

    paintImages() {
        const thumbs = this.find('thumbs');
        const status = this.find('images');
        if (!thumbs || !status) return;
        thumbs.hidden = this.images.length === 0;
        const { text, tone } = imagesStatus(this.images);
        status.textContent = text;
        status.className = 'sp-status';
        if (tone) status.classList.add(`is-${tone}`);
        const pick = this.overlay.querySelector('[data-action="pick"]');
        if (pick) pick.disabled = this.images.length >= MAX_IMAGES;
    }

    // --- publishing ---

    async publish() {
        if (this.busy) return;
        const keyInput = this.find('key');
        const postingKey = keyInput ? keyInput.value.trim() : null;
        if (keyInput && !postingKey) {
            this.say('Enter your posting key to publish.');
            keyInput.focus();
            return;
        }
        if (this.images.some((image) => image.status === 'uploading')) {
            this.say('Wait until the images finish uploading.');
            return;
        }
        this.setBusy(true);
        this.say('');
        let result;
        try {
            result = await this.broadcast(postingKey);
        } catch (error) {
            this.setBusy(false);
            this.say(error.message || 'The post could not be published.');
            this.paintCost();
            return;
        } finally {
            if (keyInput) keyInput.value = '';
        }
        await this.finish(result, postingKey ? 'posting_key' : 'keychain');
    }

    async broadcast(postingKey) {
        this.setButton('Preparing the post…', true);
        const response = await this.steemPostAPI.createPost(this.find('message')?.value ?? '');
        const created = response?.data || response;
        if (!isCompletePost(created)) throw new Error('The server sent an incomplete post. Try again.');
        const post = withImages(created, imagesMarkdown(this.images));
        if (!postingKey) {
            this.setButton('Waiting for Keychain…', true);
            return this.steemPostAPI.publishViaKeychainOperations(this.steemName(), post.keychain_operations, post.permlink, post.title);
        }
        this.setButton('Publishing…', true);
        return this.steemPostAPI.publishViaPostingKey(postingKey, post.title, post.body, post.tags, { user_id: this.user().user_id });
    }

    /** The post is on Steem: record it (coins and cooldown), then say so. */
    async finish(result, method) {
        let recorded = false;
        if (result?.success && result.post_url) {
            try {
                await this.steemPostAPI.confirmPost(result.post_url, result.post_title || 'Gaming milestone post', method);
                recorded = true;
            } catch (error) {
                console.error('[SteemPost] the post is live but was not recorded', error);
            }
        }
        this.setBusy(false);
        globalThis.dispatchEvent(new CustomEvent('steemPostPublished', { detail: result }));
        const body = this.find('body');
        if (body) body.innerHTML = renderPublished(result?.post_url, recorded);
        this.overlay?.querySelector('.dlg-done .dlg-btn')?.focus();
    }
}

export default SteemPostModal;
