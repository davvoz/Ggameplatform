/**
 * Which daily quests the home shows: the ones closest to a reward, for games
 * in the catalog. Pure: no DOM, no network.
 */

export const HOME_QUEST_COUNT = 3;

function createdAt(game) {
    const time = Date.parse(game?.created_at ?? '');
    return Number.isNaN(time) ? 0 : time;
}

function isDaily(quest) {
    return quest?.config?.reset_period === 'daily';
}

function isClaimed(progress) {
    return progress?.is_claimed === true || progress?.is_claimed === 1;
}

/** "Magnetron: Rock Thrower" -> "Rock Thrower"; a title with no prefix stays whole. */
export function shortQuestTitle(title) {
    const text = String(title ?? '');
    const colon = text.indexOf(':');
    const rest = colon >= 0 ? text.slice(colon + 1).trim() : '';
    return rest || text.trim();
}

function toItem(quest, game, newestRank) {
    const progress = quest.progress ?? {};
    const target = Math.max(1, Number(quest.target_value) || 1);
    const current = Math.min(target, Math.max(0, Number(progress.current_progress) || 0));
    const ready = progress.is_completed === true && !isClaimed(progress);
    return {
        questId: quest.quest_id,
        title: quest.title,
        shortTitle: shortQuestTitle(quest.title),
        gameId: game.game_id,
        thumbnail: game.thumbnail ?? '',
        current,
        target,
        percent: Math.round((current / target) * 100),
        xp: Number(quest.xp_reward) || 0,
        ready,
        newestRank,
    };
}

// Ready to claim first, then the furthest along, then the newest games
function compareItems(a, b) {
    if (a.ready !== b.ready) return a.ready ? -1 : 1;
    if (a.percent !== b.percent) return b.percent - a.percent;
    if (a.newestRank !== b.newestRank) return a.newestRank - b.newestRank;
    return a.target - b.target;
}

/**
 * @param {Array<object>} quests - as /quests/user/:id returns them (quest plus `progress`)
 * @param {Array<object>} games - as /games/list returns them
 */
export function pickDailyQuests(quests, games, count = HOME_QUEST_COUNT) {
    const newestFirst = [...(games ?? [])].sort((a, b) => createdAt(b) - createdAt(a));
    const rankById = new Map(newestFirst.map((game, index) => [game.game_id, { game, index }]));
    return (quests ?? [])
        .filter((quest) => isDaily(quest) && !isClaimed(quest.progress))
        .map((quest) => ({ quest, entry: rankById.get(quest.config.game_id) }))
        .filter(({ entry }) => entry)
        .map(({ quest, entry }) => toItem(quest, entry.game, entry.index))
        .sort(compareItems)
        .slice(0, count);
}
