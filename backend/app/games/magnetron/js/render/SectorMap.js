import { MISSIONS } from '../config/Mission.js';
import { BAND_COLORS, C } from '../config/Palette.js';
import { BANDS } from '../config/Stages.js';
import { bandOf, gates, isGoal, missionOf, rowOf, sector, shortOf } from '../sim/Sectors.js';
import { THIN_HEIGHT, mix } from './Font.js';
import { chamfer } from './ui.js';

const NODE = { w: 13, h: 11 };
const GOAL_W = 23;
/** room on the left for the names of the rows */
const ROW_NAMES = 34;
/** how far above the top row, or under the bottom one, a gate goes round the rim */
const RIM = 5;
const lastCol = (mission) => Math.max(...Object.values(mission.sectors).map(({ col }) => col));
const idsOf = (mission) => Object.keys(mission.sectors);

/** What an altitude pays, in a few words. */
export function rewardText(band) {
    const { talents, heal, perks } = band.reward;
    const extra = (heal && ' +HEART') || (perks && ' +PERKS') || '';
    return `+${talents}*${extra}`;
}

/** Whether two sectors follow each other, either way, in a path. */
const walked = (path, a, b) => path.some((id, i) => i > 0 && ((path[i - 1] === a && id === b) || (path[i - 1] === b && id === a)));

/** A one-pixel line from one point to another. */
function line(ctx, [x0, y0], [x1, y1]) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), 1, 1);
}

/** A small arrowhead at a point, pointing along (dx, dy). */
function arrowhead(ctx, [x, y], [dx, dy]) {
    const length = Math.hypot(dx, dy) || 1;
    const [ux, uy] = [dx / length, dy / length];
    for (let back = 0; back < 3; back++) {
        for (let side = -back; side <= back; side++) {
            ctx.fillRect(Math.round(x - ux * back - uy * side), Math.round(y - uy * back + ux * side), 1, 1);
        }
    }
}

/**
 * The mission's map: each sector a box in the colour of its altitude, higher
 * ones higher, the goal at the far right; a line for each gate, with an arrow
 * where a gate does not lead on to the right. Gates along a rim that would
 * cross other sectors go round it. Draws only; the screens say what to show.
 */
export class SectorMap {
    #font;

    constructor({ font }) {
        this.#font = font;
    }

    /** The centre of each sector's box of a mission's map, in a box. */
    static layout(box, mission = MISSIONS[0]) {
        const left = box.x + ROW_NAMES + NODE.w / 2;
        const right = box.x + box.w - GOAL_W / 2 - 1;
        const top = box.y + RIM + 2 + NODE.h / 2;
        const bottom = box.y + box.h - RIM - 2 - NODE.h / 2;
        const across = (right - left) / lastCol(mission);
        const down = (bottom - top) / (mission.bands.length - 1);
        return Object.fromEntries(idsOf(mission).map((id) => [id, [Math.round(left + sector(id).col * across), Math.round(top + rowOf(id) * down)]]));
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {{x: number, y: number, w: number, h: number}} box
     * @param {{mission?: Object, path: string[], clock: number, gatesOpen?: boolean, lost?: boolean}} state
     *   mission: whose map, by default the one of the last sector of the path;
     *   gatesOpen: light the two gates out of the last sector of the path
     */
    draw(ctx, box, { mission, path, clock, gatesOpen = false, lost = false }) {
        const map = mission ?? missionOf(path.at(-1));
        const spots = SectorMap.layout(box, map);
        this.#rows(ctx, box, spots, map);
        const here = path.at(-1);
        const blink = Math.floor(clock * 3) % 2 === 0;
        const open = gatesOpen ? gates(map).filter(({ from }) => from === here) : [];
        for (const pair of SectorMap.#pairs(map)) {
            const lit = open.some(({ to }) => pair.ids.includes(to) && pair.ids.includes(here));
            let color = C.metal;
            if (lit) color = blink ? C.gold : mix(C.gold, C.ink, 0.4);
            else if (walked(path, ...pair.ids)) color = C.grey;
            this.#pair(ctx, pair, spots, color);
        }
        for (const id of idsOf(map)) {
            const tag = open.find(({ to }) => to === id)?.way;
            this.#node(ctx, id, spots[id], { visited: path.includes(id), here: id === here, lost: lost && id === here, tag, blink });
        }
    }

    /** The names of the altitudes, by their rows. */
    #rows(ctx, box, spots, mission) {
        mission.bands.forEach((bandId, row) => {
            const band = BANDS.find(({ id }) => id === bandId);
            const id = idsOf(mission).find((other) => rowOf(other) === row);
            const y = spots[id][1] - Math.floor(THIN_HEIGHT / 2);
            this.#font.draw(ctx, band.short, box.x + 2, y, { color: mix(BAND_COLORS[band.id], C.ink, 0.35), face: 'thin' });
        });
    }

    /** Every pair of sectors joined by a gate, and which ways it can be flown. */
    static #pairs(mission) {
        const pairs = new Map();
        for (const { from, to } of gates(mission)) {
            const key = [from, to].sort((a, b) => a.localeCompare(b)).join('-');
            const pair = pairs.get(key) ?? { ids: [from, to], ways: [] };
            pair.ways.push([from, to]);
            pairs.set(key, pair);
        }
        return [...pairs.values()];
    }

    /** Whether the straight way between two sectors on one row would cross a sector between them. */
    static #blocked(a, b) {
        if (rowOf(a) !== rowOf(b)) return false;
        const [low, high] = [sector(a).col, sector(b).col].sort((x, y) => x - y);
        return idsOf(missionOf(a)).some((id) => rowOf(id) === rowOf(a) && sector(id).col > low && sector(id).col < high);
    }

    #pair(ctx, { ids: [a, b], ways }, spots, color) {
        ctx.fillStyle = color;
        if (SectorMap.#blocked(a, b)) this.#rim(ctx, ways, spots);
        else this.#straight(ctx, ways, spots);
    }

    #straight(ctx, ways, spots) {
        const [a, b] = ways[0];
        line(ctx, spots[a], spots[b]);
        for (const [from, to] of ways) {
            if (sector(to).col > sector(from).col) continue;
            const [x0, y0] = spots[from];
            const [x1, y1] = spots[to];
            const [dx, dy] = [x1 - x0, y1 - y0];
            const reach = Math.abs(dx) > Math.abs(dy) ? halfWidth(to) + 2 : NODE.h / 2 + 2;
            const length = Math.hypot(dx, dy);
            arrowhead(ctx, [x1 - (dx / length) * reach, y1 - (dy / length) * reach], [dx, dy]);
        }
    }

    /** Over the top row, or under the bottom one: out of one box, along the rim, into the other. */
    #rim(ctx, ways, spots) {
        const [a, b] = ways[0];
        const sign = rowOf(a) === 0 ? -1 : 1;
        const edge = (id) => spots[id][1] + sign * (NODE.h / 2 + 1);
        const rim = spots[a][1] + sign * (NODE.h / 2 + RIM);
        line(ctx, [spots[a][0], edge(a)], [spots[a][0], rim]);
        line(ctx, [spots[a][0], rim], [spots[b][0], rim]);
        line(ctx, [spots[b][0], rim], [spots[b][0], edge(b)]);
        for (const [, to] of ways) arrowhead(ctx, [spots[to][0], edge(to) + sign], [0, -sign]);
    }

    #node(ctx, id, [x, y], { visited, here, lost, tag, blink }) {
        const w = isGoal(id) ? GOAL_W : NODE.w;
        const box = { x: Math.round(x - w / 2), y: Math.round(y - NODE.h / 2), w, h: NODE.h };
        const color = isGoal(id) ? C.gold : BAND_COLORS[bandOf(id).id];
        if (here || tag) chamfer(ctx, { x: box.x - 2, y: box.y - 2, w: box.w + 4, h: box.h + 4 }, blink ? C.white : C.gold, 3);
        const rim = visited ? color : mix(color, C.ink, 0.3);
        chamfer(ctx, box, lost ? C.red : rim, 2);
        chamfer(ctx, { x: box.x + 1, y: box.y + 1, w: box.w - 2, h: box.h - 2 }, mix(color, C.ink, visited ? 0.55 : 0.8), 1);
        const label = shortOf(id);
        this.#font.draw(ctx, label, x, box.y + 3, { color: visited ? C.white : color, align: 'center', face: 'thin' });
        if (tag) this.#font.draw(ctx, tag === 'up' ? '^' : 'v', box.x + box.w + 3, box.y - 1, { color: C.gold, face: 'thin', outline: true });
    }

}

const halfWidth = (id) => (isGoal(id) ? GOAL_W : NODE.w) / 2;
