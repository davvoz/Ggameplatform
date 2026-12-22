/**
 * The talent tree: three branches of four tiers. A talent needs one of the
 * tier above it in its branch; the two of a branch's third tier shut each
 * other out, so each branch asks for a real choice. Points come from the
 * bosses, more on the lower, harder routes: no run can learn everything.
 *
 * `text` is two short lines for the panel, short enough for the narrowest
 * screen. The numbers that tune a talent sit with it.
 */
export const BRANCHES = [
    { id: 'magnet', label: 'MAGNET' },
    { id: 'fire', label: 'FIREPOWER' },
    { id: 'hull', label: 'HULL' },
];

export const TALENTS = {
    reach: {
        branch: 'magnet', tier: 0, cost: 1, max: 2, label: 'REACH',
        text: ['THE MAGNET REACHES', '25% FARTHER, PULLS FASTER'], share: 0.25,
    },
    cargo: {
        branch: 'magnet', tier: 1, cost: 1, max: 2, label: 'CARGO BAY',
        text: ['+4 ROCKS', 'IN ORBIT'], rocks: 4,
    },
    blades: {
        branch: 'magnet', tier: 2, cost: 2, max: 1, label: 'BLADE ORBIT',
        text: ['ORBITING ROCKS SMASH', 'SMALL FOES THEY TOUCH'],
    },
    eater: {
        branch: 'magnet', tier: 2, cost: 2, max: 1, label: 'SHOT EATER',
        text: ['THE MAGNET TURNS', 'ENEMY SHOTS INTO ROCKS'],
    },
    well: {
        branch: 'magnet', tier: 3, cost: 3, max: 1, label: 'GRAVITY WELL',
        text: ['WHILE YOU HOLD, FOES AND', 'SHOTS IN RANGE CRAWL'], slow: 0.45,
    },
    heavy: {
        branch: 'fire', tier: 0, cost: 1, max: 2, label: 'HEAVY ROCKS',
        text: ['+1 DAMAGE TO TOUGH', 'FOES, GUNS AND BOSSES'],
    },
    splinter: {
        branch: 'fire', tier: 1, cost: 1, max: 1, label: 'SPLINTERS',
        text: ['A ROCK THAT KILLS', 'SPLITS IN TWO SHARDS'], spread: 130,
    },
    blast: {
        branch: 'fire', tier: 2, cost: 2, max: 1, label: 'EXPLOSIVE',
        text: ['ROCKS BLOW UP:', '1 DAMAGE ALL AROUND'], radius: 20,
    },
    pierce: {
        branch: 'fire', tier: 2, cost: 2, max: 1, label: 'PIERCING',
        text: ['ROCKS GO THROUGH', 'EVERY FOE IN LINE'],
    },
    echo: {
        branch: 'fire', tier: 3, cost: 3, max: 1, label: 'ECHO',
        text: ['EVERY VOLLEY IS', 'THROWN A SECOND TIME'], delay: 0.22,
    },
    armor: {
        branch: 'hull', tier: 0, cost: 1, max: 2, label: 'ARMOR',
        text: ['+1 HEART', 'AND A REPAIR'],
    },
    skids: {
        branch: 'hull', tier: 1, cost: 1, max: 1, label: 'SKIDS',
        text: ['SPIKES AND THE WEDGE', 'NO LONGER HURT'], bounce: 14,
    },
    repair: {
        branch: 'hull', tier: 2, cost: 2, max: 1, label: 'REPAIR BOTS',
        text: ['+1 HEART AFTER', 'EVERY BOSS'],
    },
    stand: {
        branch: 'hull', tier: 2, cost: 2, max: 1, label: 'LAST STAND',
        text: ['ONCE A RUN: LIVE ON', 'THE LAST HIT, WITH A NOVA'],
    },
    mirror: {
        branch: 'hull', tier: 3, cost: 3, max: 1, label: 'MIRROR',
        text: ['BLOCKED SHOTS FLY BACK', 'AND THE ROCK STAYS'],
    },
};

export const TIERS = 4;
