/**
 * What the About page shows, worked out from plain data: how the platform works,
 * how many games there are, and readable release notes from version.json, whose
 * changelog holds commit subjects ("fix: [MAG] text" becomes Magnetron · Text).
 * Pure functions.
 */

export const RELEASES_SHOWN = 5;

export const HOW_IT_WORKS = [
    { icon: 'play', title: 'Play in the browser', text: 'Games for phone and computer, nothing to install.', href: '#/' },
    { icon: 'leaderboard', title: 'Climb the weekly leaderboards', text: 'Ranked games pay coins and STEEM to the best scores every week.', href: '#/leaderboard' },
    { icon: 'quest', title: 'Complete quests', text: 'Daily and game quests pay XP and coins.', href: '#/quests' },
    { icon: 'level', title: 'Level up', text: 'XP from every game raises your level, and level ups pay coins.', href: '#/profile' },
    { icon: 'community', title: 'Meet the players', text: 'Chat with the community and send private messages.', href: '#/community' },
];

// Commit tags of the games and of the site, as players know them
const AREA_BY_TAG = {
    PLATFORM: 'Platform',
    AD: 'Apex Drive',
    CV: 'Chainvaders',
    H: 'Hexforge',
    MAG: 'Magnetron',
    NC: 'Nonna Commando',
    NM: 'Night Mage',
    PINGS: 'Pings',
    RRS: 'Rainbow Rush Stormrun',
};

const MAX_TYPE_LENGTH = 12;
const RANKED = 'ranked';
const PLAYABLE = new Set([RANKED, 'fun']);

/** Version bumps and merges say nothing to players. */
function isNoise(subject) {
    return subject.startsWith('🔖') || subject.startsWith('Merge ') || subject.includes('[skip-version]');
}

/** "fix: text" → "text"; a subject with no conventional type is kept whole. */
function withoutType(subject) {
    const colon = subject.indexOf(':');
    if (colon < 1 || colon > MAX_TYPE_LENGTH) return subject;
    const type = subject.slice(0, colon);
    return /^[a-z]+!?$/i.test(type) ? subject.slice(colon + 1).trim() : subject;
}

function capitalize(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * One commit subject as a release note.
 * @param {string} subject
 * @returns {{area: string|null, text: string}|null} null for bumps, merges and empty lines
 */
export function parseChange(subject) {
    const line = String(subject ?? '').trim();
    if (!line || isNoise(line)) return null;
    let rest = withoutType(line);
    let area = null;
    if (rest.startsWith('[')) {
        const close = rest.indexOf(']');
        if (close > 1) {
            const tag = rest.slice(1, close).trim();
            area = AREA_BY_TAG[tag.toUpperCase()] ?? tag;
            rest = rest.slice(close + 1).trim();
        }
    }
    return rest ? { area, text: capitalize(rest) } : null;
}

/** "2026-12-23" (or an ISO time) → "Dec 23, 2026"; '' when it cannot be read. */
export function releaseDate(value) {
    const text = String(value ?? '');
    const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(text) ? `${text}T00:00:00Z` : text);
    if (!text || Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

/**
 * The latest releases that changed something players can read about.
 * @param {Array<{version: string, date: string, changes: string[]}>} changelog
 * @param {number} [limit]
 * @returns {Array<{version: string, date: string, isoDate: string, changes: Array<{area: string|null, text: string}>}>}
 */
export function releaseNotes(changelog, limit = RELEASES_SHOWN) {
    return (changelog ?? [])
        .map((release) => ({
            version: String(release?.version ?? ''),
            isoDate: String(release?.date ?? ''),
            date: releaseDate(release?.date),
            changes: (release?.changes ?? []).map(parseChange).filter(Boolean),
        }))
        .filter((release) => release.version && release.changes.length > 0)
        .slice(0, limit);
}

/** "Version 5.28.8 · Build 657 · Dec 23, 2026" from version.json ('' when it is missing). */
export function versionLine(versionData) {
    if (!versionData?.version) return '';
    const parts = [`Version ${versionData.version}`];
    if (versionData.buildNumber) parts.push(`Build ${versionData.buildNumber}`);
    const date = releaseDate(versionData.timestamp);
    if (date) parts.push(date);
    return parts.join(' · ');
}

/**
 * Games that can be played, and how many of them have a weekly leaderboard.
 * @param {Array<{status?: {status_code?: string}}>|null} games
 * @returns {{total: number, ranked: number}|null} null when the list is not known
 */
export function catalogCounts(games) {
    if (!Array.isArray(games)) return null;
    const playable = games.filter((game) => PLAYABLE.has(game?.status?.status_code));
    if (playable.length === 0) return null;
    return {
        total: playable.length,
        ranked: playable.filter((game) => game.status.status_code === RANKED).length,
    };
}

/** "24 games · 9 with a weekly leaderboard" */
export function countsLine(counts) {
    if (!counts) return '';
    const games = `${counts.total} ${counts.total === 1 ? 'game' : 'games'}`;
    return counts.ranked > 0 ? `${games} · ${counts.ranked} with a weekly leaderboard` : games;
}
