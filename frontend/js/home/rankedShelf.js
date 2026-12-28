/**
 * "Ranked this week": every ranked game with the player's place in this
 * week's leaderboard. Pure: no DOM, no network.
 */

export const RANKED_SHELF_COUNT = 8;

function createdAt(game) {
    const time = Date.parse(game?.created_at ?? '');
    return Number.isNaN(time) ? 0 : time;
}

function compareShelf(a, b) {
    const aRank = a.item.rank;
    const bRank = b.item.rank;
    if ((aRank === null) !== (bRank === null)) return aRank === null ? 1 : -1;
    if (aRank !== null && aRank !== bRank) return aRank - bRank;
    return b.createdAt - a.createdAt;
}

/**
 * Games the player is ranked in come first, best place first; then the rest, newest first.
 * @param {Array<object>} games - as /games/list returns them
 * @param {Array<{game_id: string, rank: number}>} standings - from /api/leaderboard/user-weekly-standings/:id
 */
export function buildRankedShelf(games, standings, count = RANKED_SHELF_COUNT) {
    const rankById = new Map((standings ?? []).map((row) => [row.game_id, Number(row.rank) || null]));
    return (games ?? [])
        .filter((game) => game?.status?.status_code === 'ranked')
        .map((game) => ({
            item: {
                id: game.game_id,
                title: game.title,
                genre: game.category ?? '',
                thumbnail: game.thumbnail ?? '',
                rank: rankById.get(game.game_id) ?? null,
            },
            createdAt: createdAt(game),
        }))
        .sort(compareShelf)
        .slice(0, count)
        .map(({ item }) => item);
}

/** "You are #4" or "Not played this week". */
export function standingLabel(rank) {
    return rank ? `You are #${rank}` : 'Not played this week';
}

/** The chip on the cover on desktop: "YOU #4" or "NOT PLAYED". */
export function standingChip(rank) {
    return rank ? `YOU #${rank}` : 'NOT PLAYED';
}
