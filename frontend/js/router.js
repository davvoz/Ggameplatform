import { renderCatalog, renderGameDetail, renderGamePlayer, renderAbout, renderQuests, render404, renderWallet, renderCommunity } from './main.js';
import { renderLeaderboard } from './LeaderboardRenderer.js';
import { renderProfile, renderUserProfile } from './profile/ProfilePage.js';
import {
    getCurrentGameRuntime, setCurrentGameRuntime,
    getCurrentCommunityManager, setCurrentCommunityManager
} from './state.js';
import { runPageTransition } from './pageTransition.js';
import { initBackNav } from './shell/backNav.js';

/**
 * Router configuration
 */
const routes = {
    '/': renderCatalog,
    '/about': renderAbout,
    '/profile': renderProfile,
    '/wallet': renderWallet,
    '/leaderboard': renderLeaderboard,
    '/leaderboard/:id': renderLeaderboard,
    '/quests': renderQuests,
    '/community': renderCommunity,
    '/game/:id': renderGameDetail,
    '/play/:id': renderGamePlayer,
    '/user/:id': renderUserProfile
};


// The first render (page load) is not animated
let isFirstRoute = true;

/**
 * Initialize the router
 */
export function initRouter() {
    // Every page change starts from the top (handleRoute). With the browser's
    // automatic scroll restoration, Back/Forward first jumped the current page to
    // the scroll of the previous entry, visible for a moment before the new page
    if ('scrollRestoration' in history) {
        history.scrollRestoration = 'manual';
    }

    // Before the router's own listener: Back buttons read the stamp of the new page
    initBackNav();

    // Listen for hash changes
    globalThis.addEventListener('hashchange', handleRoute);
    
    // Handle initial load
    handleRoute();
}

/**
 * Handle route changes
 */
function handleRoute() {
    const hash = globalThis.window.location.hash.slice(1) || '/';
    const route = matchRoute(hash);
    
    // Cleanup previous game runtime when navigating away from player
    if (!hash.startsWith('/play/') && getCurrentGameRuntime()) {
        // Skip session end when navigating away - no XP awarded
        getCurrentGameRuntime().cleanup(false, true);
        setCurrentGameRuntime(null);
    }
    
    // Cleanup community manager when navigating away from community
    if (hash !== '/community' && getCurrentCommunityManager()) {
        getCurrentCommunityManager().destroy();
        setCurrentCommunityManager(null);
    }
    
    const isPageChange = !isFirstRoute;
    isFirstRoute = false;

    runPageTransition(() => {
        // A new page starts from the top
        if (isPageChange) globalThis.scrollTo(0, 0);
        return renderRoute(route, hash);
    }, { animate: isPageChange });
}

/**
 * Render the matched route (or the 404 page) and update the nav state
 * @returns {*} the route handler's result (a promise for async pages)
 */
function renderRoute(route, hash) {
    if (!route) {
        render404();
        return undefined;
    }

    const rendering = route.handler(route.params);
    updateActiveNavLink(hash);
    return rendering;
}

/**
 * Match the current hash to a route
 */
function matchRoute(path) {
    // Try exact match first
    if (routes[path]) {
        return { handler: routes[path], params: {} };
    }
    
    // Try pattern matching
    for (const [pattern, handler] of Object.entries(routes)) {
        const regex = new RegExp('^' + pattern.replaceAll(/:[^\s/]+/g, String.raw`([\w-]+)`) + '$');
        const match = path.match(regex);
        
        if (match) {
            const paramNames = pattern.match(/:[^\s/]+/g) || [];
            const params = {};
            
            paramNames.forEach((name, index) => {
                params[name.slice(1)] = match[index + 1];
            });
            
            return { handler, params };
        }
    }
    
    return null;
}

/**
 * Navigate to a new route
 */
export function navigateTo(path) {
    globalThis.location.hash = path;
}

/**
 * Update active navigation link
 */
function updateActiveNavLink(currentPath) {
    const navLinks = document.querySelectorAll('.nav-link');
    
    navLinks.forEach(link => {
        const route = link.dataset.route;
        if (isActiveRoute(route, currentPath)) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });
}

/**
 * A nav link is active on its page and on the pages under it (/leaderboard/:id);
 * game pages belong to Play (/).
 */
function isActiveRoute(route, currentPath) {
    if (!route) return false;
    if (route === currentPath) return true;
    if (route === '/') return currentPath.startsWith('/game');
    return currentPath.startsWith(`${route}/`);
}

/**
 * Get current route
 */
export function getCurrentRoute() {
    return globalThis.location.hash.slice(1) || '/';
}

/**
 * Get route parameters
 */
export function getRouteParams() {
    const hash = globalThis.location.hash.slice(1) || '/';
    const route = matchRoute(hash);
    return route ? route.params : {};
}

export default {
    initRouter,
    navigateTo,
    getCurrentRoute,
    getRouteParams
};
