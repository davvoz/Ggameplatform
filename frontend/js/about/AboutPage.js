/**
 * The About page (#/about): what Cur8 Games is, how it works step by step, what
 * a Steem account adds, the latest updates and the version. The steps show at
 * once; the game count, the updates and the version fill in once read.
 * What to show is worked out in aboutView.js; the requests are in aboutData.js.
 */

import { escapeHtml } from '../leaderboard/rankList.js';
import { lineIcon, ICON_GO } from '../shell/lineIcons.js';
import { fetchAbout } from './aboutData.js';
import { HOW_IT_WORKS, releaseNotes, versionLine, catalogCounts, countsLine } from './aboutView.js';

/**
 * Render the About page into #app.
 */
export async function renderAbout() {
    const container = document.getElementById('app');
    container.innerHTML = renderPage();
    const root = container.querySelector('.ab-page');

    const data = await fetchAbout();
    if (!root.isConnected) return; // the player left while it loaded
    fillCounts(root, data.games);
    fillUpdates(root, data.version);
}

// ---------------------------------------------------------------------------
// Markup
// ---------------------------------------------------------------------------

function renderPage() {
    return `
        <div class="ab-page">
            <header class="ab-hero">
                <img class="ab-logo" src="./icons/icon-192x192.png" alt="" width="72" height="72" decoding="async">
                <div class="ab-hero-text">
                    <h1 class="ab-heading">Cur8 Games</h1>
                    <p class="ab-lead">Free browser games with weekly prizes in coins and STEEM.</p>
                    <p class="ab-counts" data-ab="counts" hidden></p>
                </div>
            </header>
            <div class="ab-body">
                <div class="ab-main">
                    ${renderSteps()}
                    ${renderSteem()}
                </div>
                <div class="ab-side">
                    <section class="ab-section ab-section--updates" aria-labelledby="ab-updates-title" data-ab="updates" hidden>
                        <h2 class="ab-title" id="ab-updates-title">Latest updates</h2>
                        <ol class="ab-card ab-releases" data-ab="releases"></ol>
                    </section>
                    <p class="ab-version" data-ab="version" hidden></p>
                </div>
            </div>
        </div>`;
}

function renderSteps() {
    const items = HOW_IT_WORKS.map((step) => `
        <li>
            <a class="ab-step" href="${step.href}">
                <span class="ab-icon ab-icon--${step.icon}" aria-hidden="true">${lineIcon(step.icon)}</span>
                <span class="ab-step-text">
                    <span class="ab-step-title">${escapeHtml(step.title)}</span>
                    <span class="ab-step-desc">${escapeHtml(step.text)}</span>
                </span>
                <span class="ab-go">${ICON_GO}</span>
            </a>
        </li>`).join('');
    return `
        <section class="ab-section" aria-labelledby="ab-how-title">
            <h2 class="ab-title" id="ab-how-title">How it works</h2>
            <ol class="ab-card ab-steps">${items}</ol>
        </section>`;
}

function renderSteem() {
    return `
        <section class="ab-section" aria-labelledby="ab-steem-title">
            <div class="ab-card ab-steem">
                <img class="ab-steem-logo" src="./icons/steem.png" alt="" width="40" height="40" decoding="async">
                <div>
                    <h2 class="ab-steem-title" id="ab-steem-title">Play with your Steem account</h2>
                    <p class="ab-steem-text">Sign in with Steem Keychain to receive the STEEM prizes. A vote for
                        cur8.witness and a delegation to @cur8 raise your XP multiplier, up to 4×.</p>
                </div>
            </div>
        </section>`;
}

function renderChange(change) {
    const area = change.area ? `<span class="ab-area">${escapeHtml(change.area)}</span>` : '';
    return `<li class="ab-change">${area}<span>${escapeHtml(change.text)}</span></li>`;
}

function renderRelease(release) {
    const date = release.date
        ? `<time class="ab-release-date" datetime="${escapeHtml(release.isoDate)}">${escapeHtml(release.date)}</time>`
        : '';
    return `
        <li class="ab-release">
            <div class="ab-release-head">
                <span class="ab-release-version">${escapeHtml(release.version)}</span>
                ${date}
            </div>
            <ul class="ab-changes">${release.changes.map(renderChange).join('')}</ul>
        </li>`;
}

// ---------------------------------------------------------------------------
// Filling in what was read
// ---------------------------------------------------------------------------

function part(root, name) {
    return root.querySelector(`[data-ab="${name}"]`);
}

function fillCounts(root, games) {
    const line = countsLine(catalogCounts(games));
    const el = part(root, 'counts');
    el.textContent = line;
    el.hidden = !line;
}

function fillUpdates(root, version) {
    const releases = releaseNotes(version?.changelog);
    part(root, 'releases').innerHTML = releases.map(renderRelease).join('');
    part(root, 'updates').hidden = releases.length === 0;

    const line = versionLine(version);
    const el = part(root, 'version');
    el.textContent = line;
    el.hidden = !line;
}
