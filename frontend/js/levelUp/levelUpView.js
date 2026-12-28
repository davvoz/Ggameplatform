/**
 * What the level-up window says, worked out from the level-up data alone
 * (no DOM, no requests).
 *
 * The data: { old_level, new_level, title, coins_awarded, is_milestone, description }
 */

function toLevel(value) {
    const level = Number(value);
    return Number.isFinite(level) ? Math.floor(level) : null;
}

/** "Up from level 11" or "Up 3 levels from level 9"; empty without the old level. */
export function stepLine(data) {
    const from = toLevel(data?.old_level);
    const to = toLevel(data?.new_level);
    if (from === null || to === null || to <= from) return '';
    const gained = to - from;
    return gained === 1 ? `Up from level ${from}` : `Up ${gained} levels from level ${from}`;
}

/** The coins that came with the level; guests never get any. */
export function levelCoins(data, isGuest) {
    if (isGuest) return 0;
    const coins = Number(data?.coins_awarded);
    return Number.isFinite(coins) && coins > 0 ? Math.floor(coins) : 0;
}

/** "+50 coins added to your wallet." (the number already formatted by the caller). */
export function coinsLine(formattedCoins) {
    return `+${formattedCoins} coins added to your wallet.`;
}

/** Everything the window shows. */
export function levelUpView(data, isGuest = false) {
    const level = toLevel(data?.new_level);
    return {
        level: level ?? '',
        heading: level === null ? 'New level' : `Level ${level}`,
        title: data?.title ? String(data.title) : '',
        step: stepLine(data),
        milestone: data?.is_milestone === true,
        description: data?.is_milestone && data?.description ? String(data.description) : '',
        coins: levelCoins(data, isGuest),
    };
}
