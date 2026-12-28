/**
 * Home hero carousel: the games paying STEEM this week. Slides scroll with the
 * finger (CSS scroll snap); the dots follow the scroll and jump to a slide
 * when clicked. The empty slide in index.html holds the place while it loads.
 */
import { getGamePreviewUrl } from '../api.js';
import LeaderboardAPI from '../LeaderboardAPI.js';
import { pickFeatured } from './featured.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const PLAY_ICON = 'M7 4.5v15l12-7.5z';
const TROPHY_ICON = 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3';

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
}

function icon(path, size) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('aria-hidden', 'true');
    const line = document.createElementNS(SVG_NS, 'path');
    line.setAttribute('d', path);
    svg.appendChild(line);
    return svg;
}

function steemBadge(prize) {
    const badge = el('span', 'lx-badge lx-badge--steem');
    const logo = el('img');
    logo.src = './icons/steem.png';
    logo.alt = '';
    logo.width = 16;
    logo.height = 16;
    badge.append(logo, el('span', '', `${prize || 'STEEM'} THIS WEEK`));
    return badge;
}

function badges(game) {
    const row = el('div', 'lx-badges');
    if (game.paysSteem) row.appendChild(steemBadge(game.prize));
    if (game.isNew) row.appendChild(el('span', 'lx-badge lx-badge--new', 'NEW'));
    row.appendChild(el('span', 'lx-badge', 'RANKED'));
    return row;
}

function actions(game) {
    const row = el('div', 'lx-slide-actions');
    const play = el('a', 'lx-btn lx-btn--play');
    play.href = `#/play/${encodeURIComponent(game.id)}`;
    play.append(icon(PLAY_ICON, 18), el('span', '', 'Play now'));
    const ranks = el('a', 'lx-btn lx-btn--icon');
    ranks.href = `#/game/${encodeURIComponent(game.id)}`;
    ranks.setAttribute('aria-label', `${game.title} leaderboard`);
    ranks.appendChild(icon(TROPHY_ICON, 22));
    row.append(play, ranks);
    return row;
}

function gameSlide(game) {
    const slide = el('article', 'lx-slide lx-slide--game');
    const cover = el('img', 'lx-slide-cover');
    cover.src = getGamePreviewUrl(game.id, game.thumbnail);
    cover.alt = '';
    cover.decoding = 'async';
    const body = el('div', 'lx-slide-body');
    body.append(badges(game), el('h2', 'lx-slide-title', game.title), el('p', 'lx-slide-text', game.description), actions(game));
    slide.append(cover, body);
    return slide;
}

function scrollBehavior() {
    return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

function buildDots(track, dotsBox) {
    const slides = [...track.children];
    dotsBox.replaceChildren();
    const dots = slides.map((_, index) => {
        const dot = el('button', 'lx-dot');
        dot.type = 'button';
        dot.setAttribute('aria-label', `Slide ${index + 1} of ${slides.length}`);
        dot.addEventListener('click', () => {
            track.scrollTo({ left: index * track.clientWidth, behavior: scrollBehavior() });
        });
        dotsBox.appendChild(dot);
        return dot;
    });
    dotsBox.hidden = slides.length < 2;
    return dots;
}

function followScroll(track, dots) {
    let frame = 0;
    const update = () => {
        frame = 0;
        const width = track.clientWidth || 1;
        const current = Math.round(track.scrollLeft / width);
        dots.forEach((dot, index) => dot.setAttribute('aria-current', String(index === current)));
    };
    track.addEventListener('scroll', () => {
        if (!frame) frame = requestAnimationFrame(update);
    }, { passive: true });
    update();
}

/** Every game's reward bands; without them the slides just show no amount. */
async function loadRewards() {
    try {
        return (await LeaderboardAPI.getRewardsConfig())?.rewards ?? [];
    } catch {
        return [];
    }
}

/**
 * Fill the hero in the catalog page with the featured game slides.
 * With no game to show the hero goes away.
 * @param {ParentNode} root - the catalog page
 * @param {Array<object>} games - games as /games/list returns them
 */
export async function renderHomeHero(root, games) {
    const hero = root.querySelector('.lx-hero');
    const track = root.querySelector('.lx-hero-track');
    const dotsBox = root.querySelector('.lx-hero-dots');
    if (!hero || !track || !dotsBox) return;
    const slides = pickFeatured(games, await loadRewards());
    hero.hidden = slides.length === 0;
    track.replaceChildren(...slides.map(gameSlide));
    followScroll(track, buildDots(track, dotsBox));
}
