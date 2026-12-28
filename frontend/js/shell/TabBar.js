/**
 * Bottom tab bar on phones. Its links carry `nav-link` and `data-route`, so the
 * router marks the current one as active. A tab with `data-mirror` shows only
 * while the navbar link with that id is shown: auth.js hides Quests, Community
 * and Profile for guests, and the tab bar follows it.
 */

function isShown(link) {
    return link.style.display !== 'none';
}

function mirror(tab, link) {
    const sync = () => { tab.hidden = !isShown(link); };
    sync();
    new MutationObserver(sync).observe(link, { attributes: true, attributeFilter: ['style'] });
}

export function initTabBar() {
    document.querySelectorAll('.lx-tabbar [data-mirror]').forEach((tab) => {
        const link = document.getElementById(tab.dataset.mirror);
        if (link) mirror(tab, link);
    });
}
