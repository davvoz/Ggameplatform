/**
 * Search box at the top of the home (desktop). While there is a query the page
 * shows only the matching games, from every tab; clearing it brings the page back.
 */
import { matchGames } from './gameSearch.js';

const DEBOUNCE_MS = 150;
const PLAYABLE = new Set(['ranked', 'fun']);
const ALL_GAMES_TITLE = 'All games';

function emptyMessage(query) {
    const message = document.createElement('p');
    message.className = 'text-center no-games-message';
    message.textContent = `No games match “${query}”.`;
    return message;
}

/**
 * @param {ParentNode} root - the catalog page
 * @param {object} deps
 * @param {() => Promise<Array<object>>} deps.loadAllGames - every game, as /games/list returns them
 * @param {(game: object) => Node} deps.makeCard - builds a catalog card
 * @param {() => void} deps.restore - puts the current tab's games back in the grid
 */
export function initHomeSearch(root, { loadAllGames, makeCard, restore }) {
    const page = root.querySelector('.catalog');
    const input = root.querySelector('.lx-search-input');
    const grid = root.querySelector('#game-grid');
    const title = root.querySelector('.lx-all-title');
    if (!page || !input || !grid || !title) return;

    let gamesPromise = null;
    let timer = 0;
    let searching = false;
    let latest = '';

    const allGames = () => {
        gamesPromise ??= loadAllGames()
            .then((games) => games.filter((game) => PLAYABLE.has(game?.status?.status_code)))
            .catch((error) => { gamesPromise = null; throw error; });
        return gamesPromise;
    };

    const clear = () => {
        if (!searching) return;
        searching = false;
        page.classList.remove('is-searching');
        title.textContent = ALL_GAMES_TITLE;
        restore();
    };

    const show = async (query) => {
        searching = true;
        page.classList.add('is-searching');
        title.textContent = `Results for “${query}”`;
        const matches = matchGames(await allGames(), query);
        if (query !== latest) return;
        grid.replaceChildren(...(matches.length ? matches.map(makeCard) : [emptyMessage(query)]));
    };

    const run = () => {
        latest = input.value.trim();
        if (!latest) {
            clear();
            return;
        }
        show(latest).catch((error) => console.error('Search failed:', error));
    };

    input.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(run, DEBOUNCE_MS);
    });
    input.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        input.value = '';
        run();
    });
}
