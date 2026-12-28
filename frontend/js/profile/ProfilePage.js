/**
 * The profile page, the player's own (#/profile) and anyone else's (#/user/:id):
 * cover and avatar with the level ring, the numbers, this week's ranked games,
 * best scores and recent games. The own page adds the multiplier window, the
 * Steem post and the account; another player's adds Connect.
 * What to show is decided in profileView.js; requests live in profileData.js.
 */

import AuthManager from '../auth.js';
import { getGamePreviewUrl } from '../api.js';
import { steemAvatarService } from '../SteemAvatarService.js';
import { showInviteDialog } from '../invite/InviteDialog.js';
import { confirmDialog } from '../shell/confirmDialog.js';
import SteemPostModal from '../steemPost/SteemPostModal.js';
import { POST_COST } from '../steemPost/steemPostView.js';
import SteemPostAPI from '../SteemPostAPI.js';
import CoinAPI from '../coinAPI.js';
import { escapeHtml, formatNumber, medalFor, rewardChips } from '../leaderboard/rankList.js';
import { formatEndsIn, timeUntilReset } from '../home/weeklyClock.js';
import { formatListTime } from '../community/communityFormat.js';
import { showCur8MultiplierModal } from './MultiplierModal.js';
import { apiUrl } from './cur8Support.js';
import { goBack } from '../shell/backNav.js';
import { ICON_BACK, ICON_GO } from '../shell/lineIcons.js';
import {
    fetchUser, fetchProfileExtras, fetchCoins, fetchSteemProfile, fetchBreakdown, countQuestClaims, fetchPostAvailability,
    fetchConnection, requestConnection, removeConnection,
} from './profileData.js';
import {
    BEST_VISIBLE, steemNameOf, displayName, accountTypeLabel, initialOf, daysSince, memberSinceLabel,
    memberSinceLong, levelProgress, statTiles, bestScores, gameTitleFor, groupActivity, activityLine, xpLabel,
    weekSummary, connectButton, shareCooldownText, websiteLabel, formatMultiplier,
} from './profileView.js';

const NOTICE_MS = 2500;

const ICON_OUT = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg>';

/** #/profile */
export function renderProfile() {
    return renderProfilePage(document.getElementById('app'), null);
}

/** #/user/:id */
export function renderUserProfile(params) {
    return renderProfilePage(document.getElementById('app'), params?.id ?? null, { publicView: true });
}

/**
 * @param {HTMLElement} container
 * @param {string|null} userId - null for the signed-in player
 * @param {{publicView?: boolean}} [options]
 */
export async function renderProfilePage(container, userId, { publicView = false } = {}) {
    const me = AuthManager.isLoggedIn?.() ? AuthManager.getUser() : null;
    if (publicView && !userId) {
        container.innerHTML = renderMessage('No player here', 'This link does not point to a player.');
        return;
    }
    const own = !userId || userId === me?.user_id;
    if (own && !me) {
        container.innerHTML = renderSignedOut();
        container.querySelector('[data-action="sign-in"]')?.addEventListener('click', () => AuthManager.goToSignIn());
        return;
    }

    container.innerHTML = '<div class="pf-page pf-page--loading" aria-busy="true"></div>';
    const loaded = await loadUser(own ? me : null, userId);
    const root = container.querySelector('.pf-page');
    if (!root?.isConnected) return; // the player left while it loaded
    if (!loaded.user) {
        root.outerHTML = loaded.failed
            ? renderMessage('Profile not available', 'It could not be loaded. Try again in a moment.')
            : renderMessage('Player not found', 'There is no player with this link.');
        return;
    }

    const extras = await fetchProfileExtras(loaded.user.user_id);
    const page = container.querySelector('.pf-page');
    if (!page?.isConnected) return;

    const ctx = { own, me, user: loaded.user, extras };
    page.outerHTML = renderPage(ctx);
    bindPage(container.querySelector('.pf-page'), ctx);
}

async function loadUser(cachedMe, userId) {
    try {
        const user = await fetchUser(cachedMe?.user_id ?? userId);
        return { user: user ?? cachedMe, failed: false };
    } catch (error) {
        console.error('Error loading the profile:', error);
        return { user: cachedMe, failed: true };
    }
}

// ---------------------------------------------------------------------------
// HTML
// ---------------------------------------------------------------------------

function tag(name, className, innerHTML) {
    return `<${name} class="${className}">${innerHTML}</${name}>`;
}

function renderPage(ctx) {
    const { own, user } = ctx;
    return `
        <div class="pf-page${own ? ' pf-page--own' : ''}" data-user-id="${escapeHtml(user.user_id)}">
            ${renderHero(ctx)}
            <div class="pf-body">
                <div class="pf-main">
                    ${renderWeek(ctx.extras.standings)}
                    ${renderBest(user)}
                    ${renderActivity(ctx.extras)}
                </div>
                <div class="pf-side">
                    ${renderTiles(ctx)}
                    ${own ? renderShare(user) : ''}
                    ${own ? renderAccount(user) : ''}
                </div>
            </div>
            <p class="gd-notice" role="status" hidden></p>
        </div>`;
}

function renderHero(ctx) {
    const { own, user, extras } = ctx;
    const name = displayName(user);
    const level = levelProgress(extras.level);
    const back = own ? '' : `<button type="button" class="pf-round pf-back" data-action="back" aria-label="Back">${ICON_BACK}</button>`;
    return `
        <section class="pf-hero">
            <div class="pf-cover" data-pf="cover">${back}</div>
            <div class="pf-id">
                ${renderAvatar(user, name, level)}
                <div class="pf-names">
                    <h1 class="pf-name">${escapeHtml(name)}</h1>
                    <p class="pf-meta">${renderMeta(user, level)}</p>
                </div>
            </div>
            <p class="pf-bio" data-pf="bio" hidden></p>
            <div class="pf-actions">${renderActions(ctx)}</div>
            ${level ? renderLevel(level) : ''}
        </section>`;
}

function renderAvatar(user, name, level) {
    const steemName = steemNameOf(user);
    const picture = steemName
        ? `<img class="pf-avatar-img" src="${escapeHtml(steemAvatarService.getAvatarUrl(steemName, 'large'))}" alt="" width="96" height="96">`
        : '';
    const percent = level ? level.percent : 0;
    const badge = level ? `<span class="pf-avatar-level" aria-hidden="true">${level.level}</span>` : '';
    return `
        <div class="pf-avatar" style="--pf-ring:${percent}%">
            <span class="pf-avatar-inner" data-initial="${escapeHtml(initialOf(name))}">${picture}</span>
            ${badge}
        </div>`;
}

function renderMeta(user, level) {
    const parts = [];
    if (level) parts.push(`Level ${level.level}`);
    if (level?.title) parts.push(escapeHtml(level.title));
    const since = memberSinceLabel(user.created_at);
    if (since) parts.push(`Since ${since}`);
    if (user.is_anonymous) parts.push('Guest');
    return parts.join(' · ');
}

function renderActions({ own, user }) {
    const steemName = steemNameOf(user);
    const actions = [];
    if (own && !user.is_anonymous && (steemName || user.username)) {
        actions.push('<button type="button" class="pf-btn" data-action="invite">Invite friends</button>');
    }
    if (!own) {
        actions.push('<button type="button" class="pf-btn pf-btn--primary" data-action="connect" data-pf="connect" hidden>Connect</button>');
    }
    if (steemName) {
        const handle = `cur8.fun/@${escapeHtml(steemName)}`;
        actions.push(`<a class="pf-link" href="https://www.cur8.fun/@${encodeURIComponent(steemName)}" target="_blank" rel="noopener noreferrer">${handle}${ICON_OUT}</a>`);
    }
    actions.push('<a class="pf-link" data-pf="website" target="_blank" rel="noopener noreferrer nofollow" hidden></a>');
    return actions.join('');
}

function renderLevel(level) {
    const progress = `${formatNumber(level.inLevel)} / ${formatNumber(level.needed)} XP`;
    return `
        <div class="pf-level">
            <div class="pf-level-top">
                <span>Level ${level.level + 1} in ${formatNumber(level.toNext)} XP</span>
                <span class="pf-level-xp">${progress}</span>
            </div>
            <div class="pf-level-bar" role="progressbar" aria-label="Progress to level ${level.level + 1}"
                aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(level.percent)}"><span style="width:${level.percent}%"></span></div>
        </div>`;
}

function renderTiles({ own, user, extras }) {
    const tiles = statTiles({
        own,
        coins: extras.coins,
        multiplier: user.cur8_multiplier,
        sessions: extras.sessionCount,
        games: bestScores(user.game_scores_enriched).length,
        streak: user.login_streak,
        days: daysSince(user.created_at),
    });
    const items = tiles.map((tile) => {
        const value = tag('span', 'pf-tile-value', tileValue(tile.value));
        const label = tag('span', 'pf-tile-label', escapeHtml(tile.label));
        if (!tile.action) return `<div class="pf-tile" data-tile="${tile.key}">${value}${label}</div>`;
        return `<button type="button" class="pf-tile pf-tile--link" data-tile="${tile.key}" data-action="${tile.action}">${value}${label}<span class="pf-tile-go">${ICON_GO}</span></button>`;
    }).join('');
    return `<section class="pf-section pf-section--tiles" aria-label="Numbers"><div class="pf-tiles">${items}</div></section>`;
}

function tileValue(value) {
    if (value === null || value === undefined) return '—';
    return typeof value === 'number' ? formatNumber(value) : escapeHtml(value);
}

function sectionHead(title, meta = '') {
    return `<div class="pf-head"><h2 class="pf-title">${escapeHtml(title)}</h2>${meta ? tag('span', 'pf-head-meta', meta) : ''}</div>`;
}

function renderWeek(standings) {
    const week = weekSummary(standings);
    if (week.rows.length === 0) return '';
    const rows = week.rows.map((row) => {
        const medal = medalFor(row.rank);
        const prize = rewardChips({ coins: row.coins, steem: row.steem }) || tag('span', 'pf-week-none', 'No prize yet');
        return `
            <a class="pf-week-row${medal ? ` pf-week-row--${medal}` : ''}" href="#/game/${encodeURIComponent(row.gameId)}">
                <span class="pf-week-rank">#${row.rank}</span>
                <span class="pf-week-who">
                    <span class="pf-week-game">${escapeHtml(row.title)}</span>
                    <span class="pf-week-score">${formatNumber(row.score)} pts</span>
                </span>
                <span class="pf-week-prize">${prize}</span>
            </a>`;
    }).join('');
    const total = rewardChips({ coins: week.coins, steem: week.steem });
    const foot = total ? `<div class="pf-week-total"><span>If the week ended now</span><span class="pf-week-prize">${total}</span></div>` : '';
    return `
        <section class="pf-section pf-section--week">
            ${sectionHead('This week', `Ends in ${escapeHtml(formatEndsIn(timeUntilReset()))}`)}
            <div class="pf-card pf-week">${rows}${foot}</div>
        </section>`;
}

function thumb(gameId, thumbnail) {
    if (!thumbnail) return '<span class="pf-thumb pf-thumb--empty" aria-hidden="true"></span>';
    return `<img class="pf-thumb" src="${escapeHtml(getGamePreviewUrl(gameId, thumbnail))}" alt="" loading="lazy" width="44" height="44">`;
}

function renderBest(user) {
    const scores = bestScores(user.game_scores_enriched);
    if (scores.length === 0) {
        return `
            <section class="pf-section pf-section--best">
                ${sectionHead('Best scores')}
                <p class="pf-empty">No scores yet.</p>
            </section>`;
    }
    const rows = scores.map((score, index) => `
        <a class="pf-game-row" href="#/game/${encodeURIComponent(score.game_id)}"${index >= BEST_VISIBLE ? ' data-extra hidden' : ''}>
            ${thumb(score.game_id, score.thumbnail)}
            <span class="pf-game-name">${escapeHtml(score.game_title || score.game_id)}</span>
            <span class="pf-game-score">${formatNumber(score.high_score)}</span>
        </a>`).join('');
    const more = scores.length > BEST_VISIBLE
        ? `<button type="button" class="pf-more" data-action="more" aria-expanded="false">Show all ${scores.length}</button>`
        : '';
    return `
        <section class="pf-section pf-section--best">
            ${sectionHead('Best scores', `${scores.length} game${scores.length === 1 ? '' : 's'}`)}
            <div class="pf-card pf-list">${rows}</div>
            ${more}
        </section>`;
}

function renderActivity({ sessions, games }) {
    const groups = groupActivity(sessions);
    const body = groups.length === 0
        ? '<p class="pf-empty">No games played yet.</p>'
        : `<div class="pf-card pf-list">${groups.map((group) => renderActivityRow(group, games)).join('')}</div>`;
    return `<section class="pf-section pf-section--activity">${sectionHead('Recent games')}${body}</section>`;
}

function renderActivityRow(group, games) {
    const xp = xpLabel(group.xp);
    return `
        <a class="pf-game-row pf-game-row--activity" href="#/game/${encodeURIComponent(group.gameId)}">
            ${thumb(group.gameId, games.get(group.gameId)?.thumbnail)}
            <span class="pf-game-who">
                <span class="pf-game-name">${escapeHtml(gameTitleFor(group.gameId, games))}</span>
                <span class="pf-game-line">${escapeHtml(activityLine(group))}</span>
            </span>
            <span class="pf-game-when">
                <span>${escapeHtml(formatListTime(group.at))}</span>
                ${xp ? tag('span', 'pf-game-xp', escapeHtml(xp)) : ''}
            </span>
        </a>`;
}

function renderShare(user) {
    if (!steemNameOf(user) || user.is_anonymous) return '';
    return `
        <section class="pf-section pf-section--share">
            <div class="pf-card pf-share">
                <div class="pf-share-head">
                    <img class="pf-share-logo" src="./icons/steem.png" alt="Steem" width="40" height="40" decoding="async">
                    <h2 class="pf-share-title">Share your stats on Steem</h2>
                </div>
                <p class="pf-share-text">Post your profile to Steem. Upvotes from the community can turn it into rewards.</p>
                <button type="button" class="pf-btn pf-btn--primary" data-action="share" data-pf="share">Share · ${formatNumber(POST_COST)} coins</button>
            </div>
        </section>`;
}

function renderAccount(user) {
    const facts = [
        ['Player ID', `#${String(user.user_id).slice(-8)}`],
        ['Account', accountTypeLabel(user)],
        ['Member since', memberSinceLong(user.created_at) || '—'],
    ];
    const rows = facts.map(([label, value]) => `<div class="pf-fact"><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`).join('');
    return `
        <section class="pf-section pf-section--account">
            ${sectionHead('Account')}
            <dl class="pf-card pf-facts">${rows}</dl>
        </section>`;
}

function renderMessage(title, text) {
    return `
        <div class="pf-page pf-page--message">
            <h1 class="pf-message-title">${escapeHtml(title)}</h1>
            <p class="pf-message-text">${escapeHtml(text)}</p>
            <a class="pf-btn" href="#/">Back to games</a>
        </div>`;
}

function renderSignedOut() {
    return `
        <div class="pf-page pf-page--message">
            <h1 class="pf-message-title">Your profile</h1>
            <p class="pf-message-text">Sign in to keep your scores, level and coins in one place.</p>
            <button type="button" class="pf-btn pf-btn--primary" data-action="sign-in">Sign in</button>
        </div>`;
}

// ---------------------------------------------------------------------------
// Behaviour
// ---------------------------------------------------------------------------

function bindPage(root, ctx) {
    root.addEventListener('click', (event) => onClick(event, root, ctx));
    const img = root.querySelector('.pf-avatar-img');
    img?.addEventListener('error', () => img.remove(), { once: true });

    loadSteemExtras(root, ctx.user).catch(logError);
    if (ctx.own) {
        loadOwnExtras(root, ctx);
    } else if (ctx.me && !ctx.me.is_anonymous) {
        loadConnection(root, ctx).catch(logError);
    }
}

function logError(error) {
    console.error('Profile:', error);
}

function onClick(event, root, ctx) {
    const target = event.target.closest('[data-action]');
    if (!target || !root.contains(target)) return;
    const handlers = {
        back: () => goBack('#/'),
        wallet: () => { globalThis.location.hash = '#/wallet'; },
        multiplier: () => openMultiplier(root, ctx),
        invite: () => showInviteDialog(steemNameOf(ctx.user) || ctx.user.username),
        more: () => toggleMore(root, target),
        share: () => openShare(target),
        connect: () => onConnect(root, ctx, target),
        disconnect: () => onDisconnect(root, ctx, target),
    };
    const handler = handlers[target.dataset.action];
    if (handler) Promise.resolve(handler()).catch(logError);
}

function toggleMore(root, button) {
    const open = button.getAttribute('aria-expanded') !== 'true';
    for (const row of root.querySelectorAll('[data-extra]')) row.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    const count = root.querySelectorAll('.pf-section--best .pf-game-row').length;
    button.textContent = open ? 'Show fewer' : `Show all ${count}`;
}

/** Cover picture, bio and website from the Steem profile, when there is one. */
async function loadSteemExtras(root, user) {
    const profile = await fetchSteemProfile(steemNameOf(user));
    if (!profile || !root.isConnected) return;

    const cover = root.querySelector('[data-pf="cover"]');
    if (cover && /^https:\/\//i.test(profile.coverImage)) {
        cover.style.backgroundImage = `url("${encodeURI(profile.coverImage)}")`;
        cover.classList.add('has-image');
    }
    const bio = root.querySelector('[data-pf="bio"]');
    if (bio && profile.about?.trim()) {
        bio.textContent = profile.about.trim();
        bio.hidden = false;
    }
    const site = root.querySelector('[data-pf="website"]');
    const label = websiteLabel(profile.website);
    if (site && label) {
        site.href = profile.website.trim();
        site.innerHTML = `${escapeHtml(label)}${ICON_OUT}`;
        site.hidden = false;
    }
}

/** Exact multiplier, quests done and the Steem post state, on the player's own page. */
function loadOwnExtras(root, ctx) {
    const userId = ctx.user.user_id;
    fetchBreakdown(userId).then((breakdown) => {
        if (!breakdown) return;
        ctx.breakdown = breakdown;
        setTile(root, 'multiplier', formatMultiplier(breakdown.final_multiplier));
        syncMultiplier(breakdown);
    }).catch(logError);
    setTile(root, 'quests', null);
    countQuestClaims(userId).then((count) => setTile(root, 'quests', count)).catch(logError);

    const share = root.querySelector('[data-pf="share"]');
    if (share) {
        loadShareAvailability(share, userId);
        // After a post the button shows when the next one is possible
        listenWhileShown(root, 'steemPostPublished', () => loadShareAvailability(share, userId));
    }
    const refreshCoins = () => {
        fetchCoins(userId).then((coins) => { if (coins !== null) setTile(root, 'coins', coins); }).catch(logError);
    };
    listenWhileShown(root, 'steemPostPublished', refreshCoins);
    listenWhileShown(root, 'dailyRewardClaimed', refreshCoins);
    listenWhileShown(root, 'multiplierUpdated', (event) => {
        const value = event.detail?.cur8_multiplier;
        if (value) setTile(root, 'multiplier', formatMultiplier(value));
    });
}

/** Follow a site event until the page is gone. */
function listenWhileShown(root, name, onEvent) {
    const listener = (event) => {
        if (root.isConnected) onEvent(event);
        else globalThis.removeEventListener(name, listener);
    };
    globalThis.addEventListener(name, listener);
}

function loadShareAvailability(share, userId) {
    fetchPostAvailability(userId).then((availability) => {
        const wait = shareCooldownText(availability);
        if (!wait || !share.isConnected) return;
        share.disabled = true;
        share.textContent = wait;
    }).catch(logError);
}

function setTile(root, key, value) {
    const el = root.querySelector(`[data-tile="${key}"] .pf-tile-value`);
    if (el) el.innerHTML = tileValue(value);
}

/** The signed-in user keeps the multiplier the backend computed (navbar card included). */
function syncMultiplier(breakdown) {
    const current = AuthManager.getUser?.();
    if (!current?.user_id) return;
    const updated = AuthManager.updateUserFields({
        cur8_multiplier: Number(breakdown.final_multiplier),
        votes_cur8_witness: Number(breakdown.witness_bonus) > 0 || current.votes_cur8_witness || false,
        delegation_amount: Number(breakdown.delegation_amount || current.delegation_amount || 0),
    });
    globalThis.dispatchEvent(new CustomEvent('multiplierUpdated', { detail: updated }));
}

async function openMultiplier(root, ctx) {
    const breakdown = ctx.breakdown ?? await fetchBreakdown(ctx.user.user_id);
    if (breakdown) {
        showCur8MultiplierModal(breakdown);
    } else {
        showNotice(root, 'The multiplier could not be loaded.');
    }
}

let steemPostAPI = null;
let coinAPI = null;

async function openShare(button) {
    if (button.disabled) return;
    steemPostAPI ??= new SteemPostAPI(apiUrl());
    coinAPI ??= new CoinAPI(apiUrl());
    await new SteemPostModal(steemPostAPI, coinAPI, AuthManager).show();
}

// Connect, on another player's page

async function loadConnection(root, ctx) {
    const connection = await fetchConnection(ctx.user.user_id);
    if (!connection || !root.isConnected) return;
    ctx.connection = connection;
    paintConnect(root, connectButton(connection));
}

function paintConnect(root, state) {
    const button = root.querySelector('[data-pf="connect"]');
    if (!button) return;
    button.textContent = state.label;
    button.dataset.action = state.action;
    button.disabled = state.disabled;
    button.className = `pf-btn pf-btn--${state.variant === 'connect' ? 'primary' : state.variant}`;
    button.hidden = false;
}

async function onConnect(root, ctx, button) {
    button.disabled = true;
    button.textContent = 'Sending…';
    const error = await requestConnection(ctx.user.user_id);
    if (error) {
        showNotice(root, error);
        paintConnect(root, connectButton(null));
        return;
    }
    ctx.connection = { status: 'pending' };
    paintConnect(root, connectButton(ctx.connection));
}

async function onDisconnect(root, ctx, button) {
    const confirmed = await confirmDialog({
        title: 'Remove connection',
        message: `Remove ${displayName(ctx.user)} from your connections? Your conversation will be deleted.`,
        confirmText: 'Remove',
    });
    if (!confirmed) return;
    button.disabled = true;
    button.textContent = 'Removing…';
    const error = await removeConnection(ctx.connection?.id);
    if (error) {
        showNotice(root, error);
        paintConnect(root, connectButton(ctx.connection));
        return;
    }
    ctx.connection = null;
    paintConnect(root, connectButton(null));
}

function showNotice(root, text) {
    const notice = root.querySelector('.gd-notice');
    if (!notice) return;
    notice.textContent = text;
    notice.hidden = false;
    clearTimeout(notice.hideTimer);
    notice.hideTimer = setTimeout(() => { notice.hidden = true; }, NOTICE_MS);
}
