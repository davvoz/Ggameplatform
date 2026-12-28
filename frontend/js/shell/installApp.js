/**
 * "Install app" in the menu (the sidebar, the account sheet on phones): shown
 * only while the browser offers to install the site, and gone once it was asked.
 */

import { lineIcon } from './lineIcons.js';

export function initInstallApp() {
    const button = document.getElementById('installAppBtn');
    if (!button) return;
    button.insertAdjacentHTML('afterbegin', lineIcon('install', 18));

    let offer = null;
    const setOffer = (event) => {
        offer = event;
        button.hidden = !event;
    };

    globalThis.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault(); // no browser banner: the button asks instead
        setOffer(event);
    });
    globalThis.addEventListener('appinstalled', () => setOffer(null));
    button.addEventListener('click', () => {
        const asked = offer;
        setOffer(null); // an offer can be used once; the browser sends a new one if it was refused
        asked?.prompt();
    });
}
