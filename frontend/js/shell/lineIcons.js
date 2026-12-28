/**
 * The line icons the pages share (24×24, drawn with the current text colour).
 */

const STROKE = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

const PATHS = {
    quest: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>',
    leaderboard: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M8 20h8M10 17h4"/>',
    login: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',
    level: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    play: '<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 10.5v4M6 12.5h4M15.5 12h.01M17.5 14h.01"/>',
    community: '<path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M18 14a7 7 0 0 1 4 7"/>',
    shop: '<path d="M6 8h12l-1 12H7L6 8zM9 8a3 3 0 0 1 6 0"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v8h14v-8M12 8H7.5a2.5 2.5 0 0 1 0-5C10.5 3 12 8 12 8zM12 8h4.5a2.5 2.5 0 0 0 0-5C13.5 3 12 8 12 8z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    account: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    install: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3M16 7l3 3M14 9l2 2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    other: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>',
};

/** An inline SVG icon by name ("other" when the name is unknown). */
export function lineIcon(name, size = 20) {
    const paths = PATHS[name] ?? PATHS.other;
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" ${STROKE} aria-hidden="true">${paths}</svg>`;
}

/** The chevron at the end of a row that opens a page. */
export const ICON_GO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';

/** The arrow of a Back button. */
export const ICON_BACK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';

/** A coin, amber with a darker ring (styled by .lx-coin in lounge.css). */
export const ICON_COIN = '<svg class="lx-coin" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8"/><circle class="lx-coin-inner" cx="10" cy="10" r="4.5"/></svg>';

/** The X of a dialog's close button. */
export const ICON_CLOSE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
