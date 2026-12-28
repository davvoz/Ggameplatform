/**
 * In-app Back buttons: return to the page the player came from when it is a
 * page of this site, else to a fallback page.
 * Every history entry of the site is stamped with its depth (0 for the page the
 * site was opened on), so Back never leaves the site, even after the browser's
 * own Back and Forward buttons moved through the history.
 */

let depth = 0;
let started = false;

function stamp() {
    const known = history.state?.lxDepth;
    if (Number.isInteger(known)) {
        depth = known;
        return;
    }
    // A new entry: one deeper than the page it was opened from
    depth = started ? depth + 1 : 0;
    history.replaceState({ ...history.state, lxDepth: depth }, '');
}

/** Start stamping history entries; call once, before the first route renders. */
export function initBackNav() {
    if (started) return;
    stamp();
    started = true;
    globalThis.addEventListener('hashchange', stamp);
}

/**
 * Go to the previous page of the site, or to the fallback when there is none.
 * @param {string} fallback - hash to open when this is the first page, e.g. '#/'
 */
export function goBack(fallback) {
    if (depth > 0) {
        history.back();
    } else {
        globalThis.location.hash = fallback;
    }
}
