import { MISSIONS } from '../config/Mission.js';
import { BANDS } from '../config/Stages.js';

const BAND = Object.fromEntries(BANDS.map((band) => [band.id, band]));
/** the mission each sector belongs to: letters are never shared */
const HOME = new Map(MISSIONS.flatMap((mission) => Object.keys(mission.sectors).map((id) => [id, mission])));

/** @type {Map<Object, Map<string, number>>} gates from each sector to its mission's goal, worked out once */
const toGoal = new Map();

/** The mission a sector is on. */
export const missionOf = (id) => HOME.get(id);

/** The sector with this id. */
export const sector = (id) => missionOf(id).sectors[id];

/** The altitude with this id: an entry of BANDS. */
export const bandById = (id) => BAND[id];

/** The altitude a sector is flown at: an entry of BANDS. */
export const bandOf = (id) => BAND[sector(id).band];

/** Its row on its mission's map: 0 is the highest. */
export const rowOf = (id) => missionOf(id).bands.indexOf(sector(id).band);

/** What a sector is called: its letter, or the goal's own name. */
export const labelOf = (id) => sector(id).label ?? id;

/** What a sector is called where there is little room: its letter, or the goal's short name. */
export const shortOf = (id) => sector(id).short ?? id;

/** Whether a sector is the goal of its mission. */
export const isGoal = (id) => missionOf(id).goal === id;

/** The bosses at the end of a sector, together: its own, or its altitude's. */
export function bossesOf(id) {
    const bosses = sector(id).boss ?? bandOf(id).boss;
    return Array.isArray(bosses) ? bosses : [bosses];
}

/** How a sector is named on screen: SECTOR and its letter, or the goal's own name. */
export const titleOf = (id) => (isGoal(id) ? labelOf(id) : `SECTOR ${labelOf(id)}`);

/** The two gates at the end of a sector, or null for the goal. */
export function ways(id) {
    const { up, down } = sector(id);
    return up ? { up, down } : null;
}

/** A sector of a mission's map as a stop of a run (see routes.js). @returns {import('./routes.js').Stop} */
export function sectorStop(id) {
    const mission = missionOf(id);
    return {
        id,
        mission,
        row: rowOf(id),
        band: bandOf(id),
        goal: isGoal(id),
        bosses: bossesOf(id),
        title: titleOf(id),
        label: labelOf(id),
        short: shortOf(id),
        aim: { name: shortOf(mission.goal), left: gatesToGoal(id) },
        talents: true,
        checkpoint: false,
    };
}

/** Every gate of a mission's map, as a sector it leaves and a sector it leads to. */
export function gates(mission = MISSIONS[0]) {
    return Object.keys(mission.sectors).flatMap((from) => {
        const both = ways(from);
        return both ? [{ from, to: both.up, way: 'up' }, { from, to: both.down, way: 'down' }] : [];
    });
}

/** How many gates there are at least between a sector and its mission's goal; Infinity if it cannot be reached. */
export function gatesToGoal(id) {
    const mission = missionOf(id);
    if (!toGoal.has(mission)) toGoal.set(mission, measure(mission));
    return toGoal.get(mission).get(id) ?? Infinity;
}

/** Walks back from the goal along the gates, nearest first. */
function measure(mission) {
    const all = gates(mission);
    const found = new Map([[mission.goal, 0]]);
    const queue = [mission.goal];
    while (queue.length > 0) {
        const at = queue.shift();
        for (const { from } of all.filter(({ to }) => to === at)) {
            if (found.has(from)) continue;
            found.set(from, found.get(at) + 1);
            queue.push(from);
        }
    }
    return found;
}
