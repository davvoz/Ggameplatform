/**
 * Coins and avatar with the level ring. On phones it sits in the navbar and the
 * avatar opens the account sheet (level, multiplier, logout); on desktop it sits
 * at the top of the home and the avatar opens the profile.
 * Level and progress are read from the navbar level card that auth.js fills,
 * so the ring follows every XP update without another request.
 * Steem players see their Steem picture in the ring, everyone else a person icon.
 */
import AuthManager from '../auth.js';
import CoinAPI from '../coinAPI.js';
import { getCoinAPI, setCoinAPI } from '../state.js';
import { steemAvatarService } from '../SteemAvatarService.js';
import { steemNameOf } from '../profile/profileView.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const PERSON_ICON = 'M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM4 21a8 8 0 0 1 16 0';
const COINS_REFRESH_MS = 15000;

const state = { coins: null, level: null, percent: 0, member: false, hasProfile: false };
const bars = new Set();
let lastCoinsFetch = 0;

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function svg(className, viewBox, build) {
    const node = document.createElementNS(SVG_NS, 'svg');
    node.setAttribute('class', className);
    node.setAttribute('viewBox', viewBox);
    node.setAttribute('aria-hidden', 'true');
    build(node);
    return node;
}

function coinIcon() {
    return svg('lx-coin-icon', '0 0 20 20', (node) => {
        const outer = document.createElementNS(SVG_NS, 'circle');
        outer.setAttribute('cx', '10');
        outer.setAttribute('cy', '10');
        outer.setAttribute('r', '8');
        const inner = outer.cloneNode();
        inner.setAttribute('r', '4.5');
        inner.setAttribute('class', 'lx-coin-ring');
        node.append(outer, inner);
    });
}

function personIcon() {
    return svg('lx-person-icon', '0 0 24 24', (node) => {
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', PERSON_ICON);
        node.appendChild(path);
    });
}

/** The Steem picture when the player has one (the icon again if it fails to load), else the icon. */
function paintFace(bar) {
    const name = state.member ? steemNameOf(AuthManager.getUser()) : null;
    if (bar.faceName === name) return;
    bar.faceName = name;
    const url = steemAvatarService.getAvatarUrl(name, 'medium');
    if (!url) {
        bar.face.replaceChildren(personIcon());
        return;
    }
    const img = el('img', 'lx-avatar-img');
    img.alt = '';
    img.width = 36;
    img.height = 36;
    img.decoding = 'async';
    img.addEventListener('error', () => img.replaceWith(personIcon()), { once: true });
    img.src = url;
    bar.face.replaceChildren(img);
}

function paint(bar) {
    const { coins, level, percent, member, hasProfile } = state;
    paintFace(bar);
    bar.coins.hidden = !member || coins === null;
    bar.coinsValue.textContent = coins === null ? '' : coins.toLocaleString('en-US');
    bar.avatar.style.setProperty('--lx-ring', `${Math.min(100, Math.max(0, percent))}%`);
    bar.levelTag.hidden = level === null;
    bar.levelTag.textContent = level === null ? '' : String(level);
    const label = level === null ? 'Your profile' : `Your profile, level ${level}`;
    bar.avatar.setAttribute('aria-label', bar.isMenu ? `Menu. ${label}` : label);
    if (!bar.isMenu) bar.avatar.hidden = !hasProfile;
}

function paintAll() {
    for (const bar of bars) {
        if (bar.root.isConnected) paint(bar);
        else bars.delete(bar);
    }
}

function buildAvatar(isMenu) {
    const avatar = isMenu ? el('button', 'lx-avatar') : el('a', 'lx-avatar');
    if (isMenu) {
        avatar.type = 'button';
        // nav.js closes the menu on any click outside the toggle: keep this one from reaching it
        avatar.addEventListener('click', (event) => {
            event.stopPropagation();
            document.getElementById('navToggle')?.click();
        });
    } else {
        avatar.href = '#/profile';
    }
    const face = el('span', 'lx-avatar-face');
    face.appendChild(personIcon());
    const levelTag = el('span', 'lx-avatar-level');
    avatar.append(face, levelTag);
    return { avatar, face, levelTag };
}

/**
 * Build a user bar and keep it in step with coins and level.
 * @param {{menu?: boolean}} options - menu: the avatar opens the navbar menu instead of the profile
 * @returns {HTMLElement}
 */
export function createUserBar({ menu = false } = {}) {
    const root = el('div', menu ? 'lx-userbar lx-userbar--nav' : 'lx-userbar');
    const coins = el('a', 'lx-coins');
    coins.href = '#/wallet';
    coins.setAttribute('aria-label', 'Your coins');
    const coinsValue = el('span', 'lx-coins-value');
    coins.append(coinIcon(), coinsValue);
    const { avatar, face, levelTag } = buildAvatar(menu);
    root.append(coins, avatar);
    const bar = { root, coins, coinsValue, avatar, face, faceName: undefined, levelTag, isMenu: menu };
    bars.add(bar);
    paint(bar);
    return root;
}

/* ---------- Data ---------- */

function readLevel() {
    const number = document.querySelector('#levelBadgeContainer .level-badge-number');
    const box = document.querySelector('#levelBadgeContainer .level-badge-container');
    const level = Number.parseInt(number?.textContent.replace(/\D/g, '') ?? '', 10);
    state.level = Number.isNaN(level) ? null : level;
    state.percent = Number.parseFloat(box?.style.getPropertyValue('--progress-percent') ?? '') || 0;
}

function readProfileLink() {
    const link = document.getElementById('profileLink');
    state.hasProfile = Boolean(link) && link.style.display !== 'none' && !link.classList.contains('auth-required');
}

function coinApi() {
    if (!getCoinAPI()) setCoinAPI(new CoinAPI());
    return getCoinAPI();
}

async function refreshCoins(force = false) {
    const user = AuthManager.getUser();
    state.member = Boolean(user?.user_id) && !user.is_anonymous;
    if (!state.member) {
        state.coins = null;
        paintAll();
        return;
    }
    if (!force && Date.now() - lastCoinsFetch < COINS_REFRESH_MS) return;
    lastCoinsFetch = Date.now();
    try {
        const data = await coinApi().getUserBalance(user.user_id);
        state.coins = Number(data?.balance) || 0;
    } catch {
        // keep the last known balance
    }
    paintAll();
}

function watch(target, options, read) {
    if (!target) return;
    new MutationObserver(() => { read(); paintAll(); }).observe(target, options);
}

/** Put the phone user bar in the navbar and start following coins, level and sign-in. */
export function initUserBar() {
    const toggle = document.getElementById('navToggle');
    // After the toggle: navigation.css styles the toggle with `.nav-menu + .nav-toggle`
    if (toggle && !document.querySelector('.lx-userbar--nav')) {
        toggle.after(createUserBar({ menu: true }));
    }
    readLevel();
    readProfileLink();
    watch(document.getElementById('levelBadgeContainer'), { childList: true, subtree: true, attributes: true, attributeFilter: ['style'] }, readLevel);
    watch(document.getElementById('profileLink'), { attributes: true, attributeFilter: ['style', 'class'] }, readProfileLink);

    let previousHash = globalThis.location.hash;
    globalThis.addEventListener('hashchange', () => {
        const leftGame = previousHash.startsWith('#/play/');
        previousHash = globalThis.location.hash;
        refreshCoins(leftGame).catch(() => {});
    });
    // Coins that change outside a page change (daily reward, a Steem post, a ping) show at once
    for (const event of ['dailyRewardClaimed', 'steemPostPublished', 'pingPublished']) {
        globalThis.addEventListener(event, () => refreshCoins(true).catch(() => {}));
    }
    // auth.js fills the user after boot: also refresh once the level card shows up
    watch(document.getElementById('userName'), { childList: true, characterData: true, subtree: true }, () => {
        refreshCoins(true).catch(() => {});
    });
    refreshCoins(true).catch(() => {});
}
