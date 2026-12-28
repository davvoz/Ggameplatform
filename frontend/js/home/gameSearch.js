/**
 * Search the catalog by title, category or author. Pure: no DOM, no network.
 */

/** Lower case, no accents, single spaces. */
export function normalizeQuery(text) {
    return String(text ?? '')
        .normalize('NFD')
        .replaceAll(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replaceAll(/\s+/g, ' ')
        .trim();
}

function haystack(game) {
    return normalizeQuery([game?.title, game?.category, game?.author].filter(Boolean).join(' '));
}

/**
 * Games whose title, category or author hold every word of the query.
 * Titles that start with the query come first. An empty query matches nothing.
 */
export function matchGames(games, query) {
    const words = normalizeQuery(query).split(' ').filter(Boolean);
    if (words.length === 0) return [];
    const first = words.join(' ');
    return (games ?? [])
        .filter((game) => {
            const text = haystack(game);
            return words.every((word) => text.includes(word));
        })
        .sort((a, b) => {
            const aStarts = normalizeQuery(a.title).startsWith(first) ? 0 : 1;
            const bStarts = normalizeQuery(b.title).startsWith(first) ? 0 : 1;
            return aStarts - bStarts;
        });
}
