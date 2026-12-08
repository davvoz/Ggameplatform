import { edge, fromSky, hostage, lengthFor, party, pickup, platform, prop, spawn } from './build.js';
import { DECK, ROOF, train } from './train.js';

/**
 * MISSION 3: ESPRESSO EXPRESS
 * The Supremo's party train, racing through the hills at dawn with the
 * supplies for the palace. Run along the roofs from the last car to the
 * engine: duck under the low bridges, climb out of the flat wagons, get past
 * the ticket inspector, and stop the engine itself.
 */
const BOSS_AT = 4030;

const TRAIN = train(-40, [
    ['coach', 360], ['coach', 320], ['flat', 240], ['dining', 330], ['coach', 320], ['flat', 260],
    ['coach', 330], ['coach', 330], ['flat', 240], ['coach', 320], ['flat', 240], ['mail', 330],
    ['coach', 300], ['tender', 230], ['loco', 320],
]);

/** A low bridge rushing at the train: it comes in from far ahead, so there is time to read the warning. */
const bridge = (at) => spawn('bridge', edge(at, 320), {}, ROOF - 19);

/** A container on a flat wagon, and one stacked on it. */
const box = (x, w = 48) => platform(x, ROOF, w);
const stacked = (x, w = 30) => platform(x, ROOF - 26, w);

export const Mission3 = {
    id: 3,
    name: 'ESPRESSO EXPRESS',
    theme: 'train',
    music: 'train',
    bossMusic: 'boss',
    difficulty: 1.18,
    parSeconds: 340,
    length: lengthFor(BOSS_AT),
    /** scenery speed, in pixels per frame */
    rush: 5,
    cars: TRAIN.cars,
    ground: TRAIN.ground,
    walls: TRAIN.walls,
    platforms: [
        platform(380, ROOF - 22, 40),
        box(700), stacked(712), box(830, 44),
        platform(1010, ROOF - 22, 44),
        box(1620, 50), box(1760), stacked(1772, 32),
        box(2580), box(2700, 52),
        box(3160), stacked(3172), box(3290),
        platform(3480, ROOF - 22, 44),
    ],
    props: [
        prop('crate', 250, 'cannolo'),
        prop('crate', 398, 'tooth', ROOF - 22),
        prop('barrel', 560), prop('barrel', 580),
        prop('crate', 726, 'tooth', ROOF - 26),
        prop('speaker', 1150),
        prop('barrel', 1680, '', DECK),
        prop('crate', 1788, 'life', ROOF - 26),
        prop('barrel', 2650, '', DECK), prop('barrel', 2670, '', DECK),
        prop('crate', 3600, 'tooth'),
        prop('cake', 3900, 'lasagna'),
    ],
    hostages: [hostage(500, 'heavy'), hostage(1700, 'bombs'), hostage(2950, 'shotgun')],
    pickups: [pickup('espresso', 1030, ROOF - 22), pickup('bombs', 2775, DECK)],
    enemies: [
        party('grunt', 430), party('grunt', 455),
        spawn('sniper', 720, {}, ROOF - 26),
        spawn('mortar', 895, {}, DECK),
        spawn('sniper', 1030, {}, ROOF - 22),
        spawn('turret', 1500),
        spawn('sniper', 1780, {}, ROOF - 26),
        spawn('mortar', 2720, {}, ROOF),
        spawn('turret', 3500, {}, ROOF - 22),
    ],
    script: [
        { at: 120, spawn: [spawn('drone', edge(120), {}, 80)] },
        { at: 330, banner: 'LOW BRIDGE AHEAD' },
        { at: 420, spawn: [bridge(420)] },
        { at: 560, spawn: [spawn('grunt', edge(560)), spawn('grenadier', edge(560, 30))] },
        {
            at: 930,
            arena: {
                waves: [
                    [spawn('grunt', edge(930)), spawn('grunt', edge(930, 26)), spawn('bazooka', edge(930, 54))],
                    [spawn('drone', edge(930), {}, 80), spawn('drone', edge(930, 40), {}, 60), fromSky('grunt', 1180), fromSky('grunt', 1240, -40)],
                    [spawn('shield', edge(930)), spawn('clown', edge(930, 30)), spawn('grenadier', edge(930, 56))],
                ],
            },
        },
        { at: 1350, spawn: [bridge(1350)] },
        { at: 1420, spawn: [spawn('balloon', 1620, {}, -10), spawn('balloon', 1700, {}, -44)] },
        { at: 1600, spawn: [spawn('bazooka', edge(1600)), spawn('grunt', edge(1600, 30))] },
        { at: 1800, banner: 'TICKETS, PLEASE' },
        { at: 1990, boss: spawn('conductor', edge(1990, 40)), bossMusic: 'boss' },
        { at: 2030, music: 'train' },
        { at: 2200, spawn: [spawn('clown', edge(2200)), spawn('clown', edge(2200, 24)), spawn('grunt', edge(2200, 50))] },
        { at: 2450, spawn: [bridge(2450), spawn('drone', edge(2450), {}, 70)] },
        { at: 2700, spawn: [spawn('grenadier', edge(2700)), spawn('shield', edge(2700, 30))] },
        {
            at: 3100,
            arena: {
                waves: [
                    [spawn('grunt', edge(3100)), spawn('grunt', edge(3100, 30)), spawn('grenadier', edge(3100, 60))],
                    [spawn('balloon', 3250, {}, -10), spawn('balloon', 3330, {}, -40), spawn('drone', edge(3100), {}, 70), spawn('drone', edge(3100, 40), {}, 96)],
                    [spawn('bazooka', edge(3100)), spawn('shield', edge(3100, 30)), spawn('clown', edge(3100, 60)), fromSky('grunt', 3300)],
                ],
            },
        },
        { at: 3520, spawn: [bridge(3520), spawn('grunt', edge(3520, 40))] },
        { at: 3700, spawn: [spawn('clown', edge(3700)), spawn('shield', edge(3700, 30))] },
        { at: 3850, banner: 'STOP THE ENGINE' },
        { at: BOSS_AT, boss: spawn('loco', 4350, {}, ROOF), final: true, bossMusic: 'boss' },
    ],
};
