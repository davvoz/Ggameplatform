/**
 * The game page (#/game/:id): cover, title, the player's week in three numbers,
 * then Leaderboard, Quests and About sections, with Play always in reach.
 * Data comes from the games, leaderboard and quests APIs; what to show is decided
 * in gameDetailView.js.
 */

import { fetchGameMetadata, fetchUserQuests, getGameResourceUrl } from '../api.js';
import AuthManager from '../auth.js';
import LeaderboardAPI from '../LeaderboardAPI.js';
import { steemAvatarService } from '../SteemAvatarService.js';
import { renderRankRow, renderRankList, rewardChips, escapeHtml } from '../leaderboard/rankList.js';
import { progressText, questPrizeChips } from '../quests/questView.js';
import { weekRangeLabel } from '../home/weeklyClock.js';
import { goBack } from '../shell/backNav.js';
import { ICON_BACK } from '../shell/lineIcons.js';
import {
    isRanked, gameChips, gameSubtitle, weekStats, boardRows, rewardForRank, prizePool, prizePoolText,
    questsForGame, questPercent, pageSections, aboutFacts, aboutLists,
} from './gameDetailView.js';

const NOTICE_MS = 2000;
const NO_REWARDS = { rewards: [], steem_rewards_enabled: false };

const ICON_SHARE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v5h14v-5"/></svg>';
const ICON_PLAY = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z" fill="currentColor"/></svg>';

/**
 * Render the page into the container.
 * @param {HTMLElement} container
 * @param {string} gameId
 * @param {{navigate: (path: string) => void}} options
 */
export async function renderGameDetailPage(container, gameId, { navigate }) {
    container.innerHTML = '<div class="gd-page gd-page--loading" aria-busy="true"></div>';
    let game;
    try {
        game = await fetchGameMetadata(gameId);
    } catch (error) {
        console.error('Error loading game details:', error);
        container.innerHTML = renderError();
        return;
    }

    const user = AuthManager.getUser();
    const data = await loadPageData(game, user);
    const root = container.querySelector('.gd-page');
    if (!root?.isConnected) return; // the player left while it loaded

    root.outerHTML = renderPage(game, user, data);
    bindPage(container.querySelector('.gd-page'), game, navigate);
}

/** Everything under the title; a failing request leaves its part empty, never the whole page. */
async function loadPageData(game, user) {
    const ranked = isRanked(game);
    const userId = user?.user_id || '';
    const [board, rewards, standings, quests] = await Promise.all([
        ranked ? LeaderboardAPI.getWeeklyLeaderboard(game.game_id, 50).catch(() => null) : null,
        ranked ? LeaderboardAPI.getRewardsConfig(game.game_id).catch(() => NO_REWARDS) : NO_REWARDS,
        ranked && userId ? LeaderboardAPI.getUserWeeklyStandings(userId).catch(() => null) : null,
        userId ? fetchUserQuests(userId).catch(() => []) : [],
    ]);
    return {
        gameId: game.game_id,
        entries: board?.success ? board.leaderboard ?? [] : [],
        boardFailed: ranked && !board?.success,
        rewards: rewards?.rewards ?? [],
        steemEnabled: Boolean(rewards?.steem_rewards_enabled),
        standing: standings?.standings?.find((s) => s.game_id === game.game_id) ?? null,
        quests: questsForGame(quests, game.game_id),
    };
}

// ---------------------------------------------------------------------------
// HTML
// ---------------------------------------------------------------------------

function renderPage(game, user, data) {
    const sections = pageSections(game, data.quests.length);
    return `
        <div class="gd-page">
            <div class="gd-hero">
                ${renderCover(game)}
                <div class="gd-head">
                    ${renderTitle(game)}
                    ${isRanked(game) ? renderStats(data.standing) : ''}
                    ${renderPlayBar(game, data)}
                </div>
            </div>
            ${renderTabs(sections)}
            ${sections.map((section, i) => renderPanel(section, i === 0, game, user, data)).join('')}
            <p class="gd-notice" role="status" hidden></p>
        </div>`;
}

function renderCover(game) {
    return `
        <div class="gd-cover">
            <img class="gd-cover-img" src="${escapeHtml(coverUrl(game))}" alt="${escapeHtml(game.title)} cover">
            <button type="button" class="gd-round gd-back" data-action="back" aria-label="Back">${ICON_BACK}</button>
            <button type="button" class="gd-round gd-share" data-action="share" aria-label="Share">${ICON_SHARE}</button>
        </div>`;
}

function renderTitle(game) {
    const chips = gameChips(game).map((chip) => `<span class="gd-chip">${escapeHtml(chip)}</span>`).join('');
    const subtitle = gameSubtitle(game);
    return `
        ${chips ? tag('div', 'gd-chips', chips) : ''}
        <h1 class="gd-title">${escapeHtml(game.title)}</h1>
        ${subtitle ? tag('p', 'gd-subtitle', escapeHtml(subtitle)) : ''}`;
}

function renderStats(standing) {
    const cards = weekStats(standing).map(({ label, value }) => `
        <div class="gd-stat">
            <span class="gd-stat-label">${label}</span>
            <span class="gd-stat-value">${escapeHtml(value)}</span>
        </div>`).join('');
    return `<div class="gd-stats">${cards}</div>`;
}

function renderPlayBar(game, data) {
    const pool = isRanked(game) ? prizePoolText(prizePool(data.rewards, data.steemEnabled)) : '';
    const poolHTML = pool
        ? `<div class="gd-pool"><span class="gd-pool-label">Prize pool</span><span class="gd-pool-value">${escapeHtml(pool)}</span></div>`
        : '';
    return `
        <div class="gd-play-bar${pool ? '' : ' gd-play-bar--solo'}">
            ${poolHTML}
            <button type="button" class="gd-play" data-action="play">${ICON_PLAY}Play</button>
        </div>`;
}

function renderTabs(sections) {
    if (sections.length < 2) return '';
    const tabs = sections.map((section, i) => `
        <button type="button" role="tab" class="gd-tab" id="gd-tab-${section.id}" data-section="${section.id}"
            aria-controls="gd-panel-${section.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${section.label}</button>`).join('');
    return `<div class="gd-tabs" role="tablist" aria-label="Game sections">${tabs}</div>`;
}

function renderPanel(section, active, game, user, data) {
    const body = {
        leaderboard: () => renderLeaderboard(user, data),
        quests: () => renderQuests(data.quests),
        about: () => renderAbout(game),
    }[section.id]();
    return `
        <section class="gd-panel" id="gd-panel-${section.id}" role="tabpanel" aria-labelledby="gd-tab-${section.id}"${active ? '' : ' hidden'}>
            ${body}
        </section>`;
}

function renderLeaderboard(user, data) {
    const head = `<div class="gd-panel-head"><span>This week</span><span class="gd-panel-meta">${escapeHtml(weekRangeLabel())}</span></div>`;
    if (data.boardFailed) return `${head}<p class="gd-empty">The leaderboard could not be loaded.</p>`;
    if (data.entries.length === 0) return `${head}<p class="gd-empty">No scores this week yet. Be the first to play!</p>`;

    const rows = boardRows(data.entries, { userId: user?.user_id, standing: data.standing })
        .map((row) => renderBoardRow(row, user, data));
    return `
        ${head}
        ${renderRankList(rows)}
        <a class="gd-more" href="#/leaderboard/${encodeURIComponent(data.gameId)}">Full leaderboard</a>`;
}

function renderBoardRow(row, user, data) {
    if (row.kind === 'gap') return '<div class="gd-gap" aria-hidden="true">…</div>';
    const isMeRow = row.kind === 'me';
    const entry = isMeRow
        ? { rank: row.rank, score: row.score, user_id: user?.user_id, username: user?.username, steem_username: user?.steem_username }
        : row.entry;
    const reward = rewardForRank(data.rewards, entry.rank, data.steemEnabled);
    return renderRankRow({
        rank: entry.rank,
        name: entry.username,
        avatarHTML: steemAvatarService.renderAvatarImg(entry.steem_username || null, {
            size: 'small', cssClass: 'lx-rank-img', width: 36, height: 36,
        }),
        score: entry.score ?? entry.total_score,
        userId: entry.user_id || '',
        isMe: isMeRow || row.isMe,
        details: reward ? rewardChips(reward) : '',
    });
}

function renderQuests(quests) {
    const cards = quests.map(({ quest, state }) => `
        <article class="gd-quest gd-quest--${state}">
            <div class="gd-quest-top">
                <h3 class="gd-quest-title">${escapeHtml(quest.title)}</h3>
                ${questBadge(state)}
            </div>
            ${quest.description ? `<p class="gd-quest-text">${escapeHtml(quest.description)}</p>` : ''}
            <div class="gd-quest-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${questPercent(quest)}">
                <span style="width:${questPercent(quest)}%"></span>
            </div>
            <div class="gd-quest-foot">
                <span class="gd-quest-count">${progressText(quest.progress?.current_progress, quest.target_value)}</span>
                <span class="gd-quest-prizes">${questPrizeChips(quest.xp_reward, quest.reward_coins)}</span>
            </div>
        </article>`).join('');
    const ready = quests.some(({ state }) => state === 'ready');
    return `
        <div class="gd-quests">${cards}</div>
        <a class="gd-more" href="#/quests">${ready ? 'Claim on the Quests page' : 'All quests'}</a>`;
}

function questBadge(state) {
    if (state === 'ready') return '<span class="gd-quest-badge gd-quest-badge--ready">Ready</span>';
    if (state === 'claimed') return '<span class="gd-quest-badge">Claimed</span>';
    return '';
}

function renderAbout(game) {
    const controls = game.metadata?.controls;
    const lists = aboutLists(game).map(({ title, items }) => `
        <h3 class="gd-about-title">${escapeHtml(title)}</h3>
        <ul class="gd-about-list">${items.map((item) => tag('li', '', escapeHtml(item))).join('')}</ul>`).join('');
    const facts = aboutFacts(game).map(({ label, value }) => `
        <div class="gd-fact"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('');
    return `
        <p class="gd-about-text">${escapeHtml(game.description || 'No description available.')}</p>
        ${controls ? tag('h3', 'gd-about-title', 'How to play') + tag('p', 'gd-about-text', escapeHtml(controls)) : ''}
        ${lists}
        ${facts ? tag('dl', 'gd-facts', facts) : ''}`;
}

function renderError() {
    return `
        <div class="gd-page gd-page--error">
            <p class="gd-empty">This game could not be loaded.</p>
            <a class="gd-more" href="#/">Back to games</a>
        </div>`;
}

/** One element around trusted inner HTML; no class attribute when className is empty. */
function tag(name, className, innerHTML) {
    const classAttr = className ? ` class="${className}"` : '';
    return `<${name}${classAttr}>${innerHTML}</${name}>`;
}

function coverUrl(game) {
    const thumbnail = game.thumbnail || '';
    if (!thumbnail) return '';
    return thumbnail.startsWith('http') ? thumbnail : getGameResourceUrl(game.game_id, thumbnail);
}

// ---------------------------------------------------------------------------
// Behaviour
// ---------------------------------------------------------------------------

function bindPage(root, game, navigate) {
    if (!root) return;
    root.addEventListener('click', (event) => onClick(event, root, game, navigate));
    root.querySelector('.gd-tabs')?.addEventListener('keydown', (event) => onTabKey(event, root));
}

function onClick(event, root, game, navigate) {
    const target = event.target.closest('[data-action], .gd-tab');
    if (!target || !root.contains(target)) return;
    if (target.classList.contains('gd-tab')) {
        selectSection(root, target.dataset.section);
        return;
    }
    const actions = {
        back: () => goBack('#/'),
        play: () => navigate(`/play/${game.game_id}`),
        share: () => shareGame(root, game),
    };
    actions[target.dataset.action]?.();
}

/** Arrow keys move between tabs, as in any tab list. */
function onTabKey(event, root) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const tabs = [...root.querySelectorAll('.gd-tab')];
    const index = tabs.indexOf(document.activeElement);
    if (index < 0) return;
    const next = tabs[(index + step + tabs.length) % tabs.length];
    selectSection(root, next.dataset.section);
    next.focus();
    event.preventDefault();
}

function selectSection(root, sectionId) {
    for (const tab of root.querySelectorAll('.gd-tab')) {
        const selected = tab.dataset.section === sectionId;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
    }
    for (const panel of root.querySelectorAll('.gd-panel')) {
        panel.hidden = panel.id !== `gd-panel-${sectionId}`;
    }
}

/** The phone's share sheet where there is one, otherwise the link goes to the clipboard. */
async function shareGame(root, game) {
    const url = `${globalThis.location.origin}${globalThis.location.pathname}#/game/${encodeURIComponent(game.game_id)}`;
    if (navigator.share) {
        try {
            await navigator.share({ title: game.title, url });
        } catch (error) {
            if (error?.name !== 'AbortError') console.warn('Share failed:', error);
        }
        return;
    }
    try {
        await navigator.clipboard.writeText(url);
        showNotice(root, 'Link copied');
    } catch (error) {
        console.warn('Copy failed:', error);
        showNotice(root, 'The link could not be copied');
    }
}

function showNotice(root, text) {
    const notice = root.querySelector('.gd-notice');
    if (!notice) return;
    notice.textContent = text;
    notice.hidden = false;
    clearTimeout(notice.hideTimer);
    notice.hideTimer = setTimeout(() => { notice.hidden = true; }, NOTICE_MS);
}
