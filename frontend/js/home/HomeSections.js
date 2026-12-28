/**
 * Home blocks under the hero: the weekly tournament clock, the daily quests
 * closest to a reward and "Ranked this week" with the player's place.
 * The template in index.html holds the empty blocks; this module fills them.
 */
import { fetchUserQuests, getGamePreviewUrl } from '../api.js';
import LeaderboardAPI from '../LeaderboardAPI.js';
import { timeUntilReset, timeUntilDailyReset, formatEndsIn, formatResetsIn, weekRangeLabel, prizeLabel } from './weeklyClock.js';
import { pickDailyQuests } from './dailyQuests.js';
import { steemPaidGames } from './featured.js';
import { buildRankedShelf, standingLabel, standingChip } from './rankedShelf.js';

const PLAYABLE = new Set(['ranked', 'fun']);

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function cover(gameId, thumbnail, alt) {
    const img = el('img');
    img.src = getGamePreviewUrl(gameId, thumbnail);
    img.alt = alt;
    img.loading = 'lazy';
    img.decoding = 'async';
    return img;
}

function isMember(user) {
    return Boolean(user?.user_id) && !user.is_anonymous;
}

/* ---------- Weekly tournament ---------- */

function pad(value) {
    return String(value).padStart(2, '0');
}

function paintClock(card) {
    const left = timeUntilReset();
    card.querySelectorAll('.lx-ends-in').forEach((node) => { node.textContent = formatEndsIn(left); });
    const cells = { days: String(left.days), hours: pad(left.hours), minutes: pad(left.minutes), seconds: pad(left.seconds) };
    card.querySelectorAll('[data-unit]').forEach((node) => { node.textContent = cells[node.dataset.unit]; });
}

function startClock(card) {
    paintClock(card);
    const timer = setInterval(() => {
        if (card.isConnected) paintClock(card);
        else clearInterval(timer);
    }, 1000);
}

function renderTournament(root, games) {
    const card = root.querySelector('.lx-tourney');
    if (!card) return;
    card.querySelectorAll('.lx-week-range').forEach((node) => { node.textContent = weekRangeLabel(); });
    startClock(card);
    const label = prizeLabel(steemPaidGames(games).length > 0);
    card.querySelectorAll('.lx-tourney-prize').forEach((node) => { node.textContent = label; });
}

/* ---------- Daily quests ---------- */

function questBar(percent) {
    const track = el('span', 'lx-bar');
    const fill = el('span', 'lx-bar-fill');
    fill.style.width = `${percent}%`;
    track.appendChild(fill);
    return track;
}

function questRow(item) {
    const row = el('a', item.ready ? 'lx-quest is-ready' : 'lx-quest');
    row.href = '#/quests';
    const head = el('span', 'lx-quest-head');
    head.append(
        el('span', 'lx-quest-title lx-quest-title--short', item.shortTitle),
        el('span', 'lx-quest-title lx-quest-title--full', item.title),
        el('span', 'lx-quest-count', `${item.current} / ${item.target}`),
    );
    const body = el('span', 'lx-quest-body');
    body.append(head, questBar(item.percent));
    const chip = el('span', 'lx-quest-xp', item.ready ? 'CLAIM' : `+${item.xp} XP`);
    row.append(cover(item.gameId, item.thumbnail, ''), body, chip);
    return row;
}

async function renderQuests(root, games, user) {
    const section = root.querySelector('.lx-quests');
    const list = section?.querySelector('.lx-quest-list');
    if (!list || !isMember(user)) return;
    const quests = await fetchUserQuests(user.user_id);
    const items = pickDailyQuests(quests, games);
    if (items.length === 0) return;
    list.replaceChildren(...items.map(questRow));
    const reset = section.querySelector('.lx-quests-reset');
    if (reset) reset.textContent = formatResetsIn(timeUntilDailyReset());
    section.hidden = false;
}

/* ---------- Ranked this week ---------- */

function rankedCard(item) {
    const mine = item.rank ? ' is-mine' : '';
    const card = el('a', 'lx-rcard');
    card.href = `#/game/${encodeURIComponent(item.id)}`;
    const art = el('span', 'lx-rcard-cover');
    art.append(cover(item.id, item.thumbnail, `${item.title} cover`), el('span', `lx-rchip${mine}`, standingChip(item.rank)));
    card.append(
        art,
        el('span', 'lx-rcard-title', item.title),
        el('span', `lx-rcard-sub${mine}`, standingLabel(item.rank)),
        el('span', 'lx-rcard-genre', item.genre),
    );
    return card;
}

async function loadStandings(user) {
    if (!user?.user_id) return [];
    try {
        const data = await LeaderboardAPI.getUserWeeklyStandings(user.user_id);
        return data?.standings ?? [];
    } catch (error) {
        console.warn('Weekly standings unavailable:', error);
        return [];
    }
}

async function renderRanked(root, games, user) {
    const section = root.querySelector('.lx-ranked');
    const row = section?.querySelector('.lx-ranked-row');
    if (!row) return;
    const shelf = buildRankedShelf(games, await loadStandings(user));
    if (shelf.length === 0) return;
    row.replaceChildren(...shelf.map(rankedCard));
    section.hidden = false;
}

/**
 * Fill the home blocks. Each block fails on its own: a missing one stays hidden.
 * @param {ParentNode} root - the catalog page
 * @param {Array<object>} games - games as /games/list returns them
 * @param {object|null} user - the signed-in user, as AuthManager.getUser() returns it
 */
export function renderHomeSections(root, games, user) {
    const playable = (games ?? []).filter((game) => PLAYABLE.has(game?.status?.status_code));
    renderTournament(root, playable);
    renderQuests(root, playable, user).catch((error) => console.warn('Home quests unavailable:', error));
    renderRanked(root, playable, user).catch((error) => console.warn('Ranked shelf unavailable:', error));
}
