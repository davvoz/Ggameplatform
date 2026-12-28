/**
 * The wallet page (#/wallet): the balance with what was earned and spent over
 * time, the last two weeks day by day and where the coins came from, the ways
 * to earn, and the activity grouped by day (coin game rounds merged per sitting).
 * What to show is worked out in walletView.js; the requests are in walletData.js.
 */

import AuthManager from '../auth.js';
import { getGamePreviewUrl } from '../api.js';
import { escapeHtml, formatNumber } from '../leaderboard/rankList.js';
import { lineIcon, ICON_GO } from '../shell/lineIcons.js';
import { fetchWallet, fetchTransactions } from './walletData.js';
import {
    PAGE_SIZE, WAYS_TO_EARN, activityRows, groupByDay, timeLabel, signedAmount,
    flowSummary, flowDayLabel, earningSources, typeLabel,
} from './walletView.js';

const COIN_ICON = '<svg class="wl-coin" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8"/><circle class="wl-coin-ring" cx="10" cy="10" r="4.5"/></svg>';
// The first and last days of the chart open their tooltip inwards
const TIP_EDGE_DAYS = 3;
// A page of transactions can all be rounds of a sitting already shown: Show more
// keeps loading (up to this many pages) until a new row appears
const MAX_PAGES_PER_MORE = 8;

function logError(error) {
    console.error('[Wallet]', error);
}

/**
 * Render the wallet of the signed-in player into #app.
 */
export async function renderWallet() {
    const container = document.getElementById('app');
    const user = AuthManager.isLoggedIn() ? AuthManager.getUser() : null;
    if (!user?.user_id) {
        container.innerHTML = renderSignedOut();
        container.querySelector('[data-action="sign-in"]')?.addEventListener('click', () => AuthManager.goToSignIn());
        return;
    }

    container.innerHTML = '<div class="wl-page wl-page--loading" aria-busy="true"></div>';
    let data;
    try {
        data = await fetchWallet(user.user_id);
    } catch (error) {
        logError(error);
        data = null;
    }
    const root = container.querySelector('.wl-page');
    if (!root?.isConnected) return; // the player left while it loaded
    if (!data) {
        root.outerHTML = renderMessage('Wallet not available', 'It could not be loaded. Try again in a moment.');
        return;
    }

    const ctx = {
        userId: user.user_id,
        games: data.games,
        transactions: data.transactions,
        hasMore: data.transactions.length === PAGE_SIZE,
    };
    root.outerHTML = renderPage(data, ctx);
    bindPage(container.querySelector('.wl-page'), ctx);
}

// ---------------------------------------------------------------------------
// Markup
// ---------------------------------------------------------------------------

function tag(name, className, text) {
    return `<${name} class="${className}">${escapeHtml(text)}</${name}>`;
}

function sectionHead(title, extra = '') {
    return `<div class="wl-head"><h2 class="wl-title">${escapeHtml(title)}</h2>${extra}</div>`;
}

function renderPage(data, ctx) {
    return `
        <div class="wl-page">
            <header class="wl-top">
                <h1 class="wl-heading">Wallet</h1>
                <p class="wl-subtitle">Coins you earn from quests, prizes and levels</p>
            </header>
            ${renderBalance(data.balance)}
            <div class="wl-body">
                <div class="wl-main">
                    <section class="wl-section wl-section--activity" aria-labelledby="wl-activity-title">
                        <div class="wl-head"><h2 class="wl-title" id="wl-activity-title">Activity</h2></div>
                        <div class="wl-activity" data-wl="activity">${renderActivity(ctx)}</div>
                    </section>
                </div>
                <div class="wl-side">
                    ${renderFlow(data.stats)}
                    ${renderWays()}
                </div>
            </div>
        </div>`;
}

function renderBalance(balance) {
    return `
        <section class="wl-balance" aria-label="Balance">
            <span class="wl-label">Balance</span>
            <div class="wl-amount">${COIN_ICON}<span>${formatNumber(balance?.balance)}</span></div>
            <dl class="wl-lifetime">
                <div><dt>Earned all-time</dt><dd>${formatNumber(balance?.total_earned)}</dd></div>
                <div><dt>Spent all-time</dt><dd>${formatNumber(balance?.total_spent)}</dd></div>
            </dl>
        </section>`;
}

// Activity ------------------------------------------------------------------

function kindIcon(kind) {
    if (kind === 'steem') {
        return '<img class="wl-icon wl-icon--steem" src="./icons/steem.png" alt="" width="40" height="40" decoding="async">';
    }
    return `<span class="wl-icon wl-icon--${kind}" aria-hidden="true">${lineIcon(kind)}</span>`;
}

function rowIcon(row, games) {
    const thumbnail = row.kind === 'play' ? games.get(row.gameId)?.thumbnail : null;
    if (!thumbnail) return kindIcon(row.kind);
    return `<img class="wl-icon wl-icon--game" src="${escapeHtml(getGamePreviewUrl(row.gameId, thumbnail))}" alt="" loading="lazy" width="40" height="40">`;
}

function amountClass(amount) {
    if (amount > 0) return 'wl-amt is-in';
    if (amount < 0) return 'wl-amt is-out';
    return 'wl-amt';
}

function rowBody(row, games) {
    const sub = [row.sub, timeLabel(row.at)].filter(Boolean).join(' · ');
    return `
        ${rowIcon(row, games)}
        <span class="wl-who">
            ${tag('span', 'wl-row-title', row.title)}
            ${tag('span', 'wl-row-sub', sub)}
        </span>
        ${tag('span', amountClass(row.amount), signedAmount(row.amount))}`;
}

function renderRound(tx) {
    const at = new Date(tx.created_at);
    return `
        <li class="wl-round">
            ${tag('span', 'wl-round-type', typeLabel(tx.transaction_type))}
            ${tag('span', 'wl-round-time', timeLabel(at))}
            ${tag('span', amountClass(tx.amount), signedAmount(tx.amount))}
        </li>`;
}

function renderRow(row, games) {
    if (row.items.length < 2) return `<li class="wl-row">${rowBody(row, games)}</li>`;
    // A sitting at a coin game: tap to see every round
    return `
        <li class="wl-row-wrap">
            <details class="wl-sitting">
                <summary class="wl-row">${rowBody(row, games)}</summary>
                <ul class="wl-rounds">${row.items.map(renderRound).join('')}</ul>
            </details>
        </li>`;
}

function rowsOf(ctx) {
    return activityRows(ctx.transactions, (gameId) => ctx.games.get(gameId)?.title || typeLabel(gameId));
}

function renderActivity(ctx) {
    const rows = rowsOf(ctx);
    if (rows.length === 0) {
        return '<p class="wl-empty">No coins yet. Complete a quest or climb a weekly leaderboard to earn your first ones.</p>';
    }
    const days = groupByDay(rows).map((day) => `
        <div class="wl-day">
            ${tag('h3', 'wl-day-label', day.label)}
            <ul class="wl-card wl-list">${day.rows.map((row) => renderRow(row, ctx.games)).join('')}</ul>
        </div>`).join('');
    const more = ctx.hasMore
        ? '<button type="button" class="wl-btn wl-more" data-action="more">Show more</button>'
        : '';
    return `${days}${more}`;
}

// Last two weeks ------------------------------------------------------------

function flowTip(bar) {
    return `${flowDayLabel(bar.date)}: earned ${formatNumber(bar.earned)}, spent ${formatNumber(bar.spent)}`;
}

function renderColumn(bar, index, count) {
    let edge = '';
    if (index < TIP_EDGE_DAYS) edge = ' wl-col--start';
    else if (index >= count - TIP_EDGE_DAYS) edge = ' wl-col--end';
    return `
        <div class="wl-col${edge}" tabindex="0" data-tip="${escapeHtml(flowTip(bar))}" aria-label="${escapeHtml(flowTip(bar))}">
            <span class="wl-col-up"><i class="wl-bar wl-bar--in" style="height:${(bar.earnedShare * 100).toFixed(1)}%"></i></span>
            <span class="wl-col-down"><i class="wl-bar wl-bar--out" style="height:${(bar.spentShare * 100).toFixed(1)}%"></i></span>
        </div>`;
}

function renderChart(flow) {
    if (flow.earned === 0 && flow.spent === 0) {
        return '<p class="wl-empty wl-empty--flow">No coins came in or went out in these days.</p>';
    }
    const columns = flow.bars.map((bar, index) => renderColumn(bar, index, flow.bars.length)).join('');
    const rows = flow.bars.map((bar) => `<tr><th scope="row">${escapeHtml(flowDayLabel(bar.date))}</th><td>${formatNumber(bar.earned)}</td><td>${formatNumber(bar.spent)}</td></tr>`).join('');
    return `
        <div class="wl-chart" style="--wl-up:${flow.up.toFixed(3)}">${columns}</div>
        <div class="wl-axis"><span>${escapeHtml(flowDayLabel(flow.bars[0]?.date))}</span><span>Today</span></div>
        <table class="wl-sr">
            <caption>Coins earned and spent per day</caption>
            <thead><tr><th scope="col">Day</th><th scope="col">Earned</th><th scope="col">Spent</th></tr></thead>
            <tbody>${rows}</tbody>
        </table>`;
}

function renderSources(stats) {
    const sources = earningSources(stats.top_earning_types);
    if (sources.length === 0) return '';
    const rows = sources.map((source) => `
        <li class="wl-source">
            ${tag('span', 'wl-source-name', source.label)}
            <span class="wl-source-track"><i class="wl-source-bar" style="width:${(source.share * 100).toFixed(1)}%"></i></span>
            ${tag('span', 'wl-source-value', formatNumber(source.total))}
        </li>`).join('');
    return `
        <div class="wl-sources">
            ${tag('h3', 'wl-sub-title', 'Where they came from')}
            <ul class="wl-source-list">${rows}</ul>
        </div>`;
}

function renderFlow(stats) {
    if (!stats) return '';
    const flow = flowSummary(stats.daily_flow);
    if (flow.days === 0) return '';
    const legend = `
        <span class="wl-legend">
            <span class="wl-key wl-key--in">Earned</span>
            <span class="wl-key wl-key--out">Spent</span>
        </span>`;
    return `
        <section class="wl-section wl-section--flow">
            ${sectionHead('Last 2 weeks', legend)}
            <div class="wl-card wl-flow">
                <dl class="wl-totals">
                    <div><dt>Earned</dt><dd>${signedAmount(flow.earned)}</dd></div>
                    <div><dt>Spent</dt><dd>${signedAmount(-flow.spent)}</dd></div>
                    <div><dt>Net</dt><dd>${signedAmount(flow.net)}</dd></div>
                </dl>
                ${renderChart(flow)}
                ${renderSources(stats)}
            </div>
        </section>`;
}

// Ways to earn --------------------------------------------------------------

function renderWays() {
    const items = WAYS_TO_EARN.map((way) => {
        const body = `
            ${kindIcon(way.kind)}
            <span class="wl-who">
                ${tag('span', 'wl-row-title', way.title)}
                ${tag('span', 'wl-way-text', way.text)}
            </span>`;
        return way.href
            ? `<li><a class="wl-way" href="${way.href}">${body}<span class="wl-go">${ICON_GO}</span></a></li>`
            : `<li><div class="wl-way">${body}</div></li>`;
    }).join('');
    return `
        <section class="wl-section wl-section--ways">
            ${sectionHead('Ways to earn')}
            <ul class="wl-card wl-list wl-ways">${items}</ul>
        </section>`;
}

function renderMessage(title, text) {
    return `
        <div class="wl-page wl-page--message">
            ${tag('h1', 'wl-message-title', title)}
            ${tag('p', 'wl-message-text', text)}
            <a class="wl-btn" href="#/">Back to games</a>
        </div>`;
}

function renderSignedOut() {
    return `
        <div class="wl-page wl-page--message">
            <h1 class="wl-message-title">Your wallet</h1>
            <p class="wl-message-text">Sign in to collect coins from quests, weekly prizes and levels.</p>
            <button type="button" class="wl-btn wl-btn--primary" data-action="sign-in">Sign in</button>
        </div>`;
}

// ---------------------------------------------------------------------------
// Behaviour
// ---------------------------------------------------------------------------

function bindPage(root, ctx) {
    root.addEventListener('click', (event) => {
        const button = event.target.closest('[data-action="more"]');
        if (button && root.contains(button)) showMore(root, button, ctx).catch(logError);
    });
}

/** Load pages until the activity gains a row or there is nothing left. */
async function loadMoreRows(ctx) {
    const before = rowsOf(ctx).length;
    for (let page = 0; page < MAX_PAGES_PER_MORE && ctx.hasMore; page += 1) {
        const next = await fetchTransactions(ctx.userId, ctx.transactions.length);
        ctx.transactions = ctx.transactions.concat(next);
        ctx.hasMore = next.length === PAGE_SIZE;
        if (rowsOf(ctx).length > before) return;
    }
}

async function showMore(root, button, ctx) {
    button.disabled = true;
    button.textContent = 'Loading…';
    try {
        await loadMoreRows(ctx);
    } catch (error) {
        logError(error);
        button.disabled = false;
        button.textContent = 'Could not load. Try again';
        return;
    }
    const activity = root.querySelector('[data-wl="activity"]');
    if (activity?.isConnected) activity.innerHTML = renderActivity(ctx);
}
