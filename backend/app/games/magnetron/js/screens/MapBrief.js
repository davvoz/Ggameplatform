import { BAND_COLORS, C } from '../config/Palette.js';
import { VIEW_H } from '../config/Tuning.js';
import { rewardText } from '../render/SectorMap.js';
import { button, panel } from '../render/ui.js';
import { labelOf } from '../sim/Sectors.js';

/** seconds it waits before it takes a tap, so a hurried tap from the screen before skips nothing */
const ARM_TIME = 0.4;
const MAP_TOP = 21;
const MAP_H = 102;
const FOOT_TOP = MAP_TOP + MAP_H + 3;

/** for each kind: the title, the button, and whether the gates ahead are shown */
const KINDS = {
    mission: { title: 'MISSION', go: 'GO >', gates: false },
    gates: { title: 'SECTOR MAP', go: 'FLY >', gates: true },
    view: { title: 'SECTOR MAP', go: '< BACK', gates: true },
};

/** What a mission asks, under its map. */
function missionLines(mission) {
    const goal = labelOf(mission.goal);
    if (mission.number === 1) {
        return [`FLY FROM SECTOR ${mission.start} TO ${goal}.`, 'EACH SECTOR ENDS WITH TWO GATES: UP OR DOWN.', 'SOME LEAD ON, SOME LEAD BACK.'];
    }
    return [`FLY FROM SECTOR ${mission.start} TO ${goal}.`, 'NEW FOES. BOSSES COME IN PAIRS.', 'EVERY MISSION STARTS WITH NO TALENTS.'];
}

/**
 * The map over the stopped run. At the start of a run it is the mission:
 * where the ship sets off and where it must get to. Between stages it shows
 * the way flown so far and where the two gates ahead lead, then the run flies
 * on to the fork. From the pause menu it is the same map, to look at and go
 * back. A tap anywhere, Space or Enter goes on; Escape or P too, from pause.
 */
export class MapBrief {
    #app;
    #world;
    #kind;
    #onDone;
    #age = 0;

    /**
     * @param {'mission' | 'gates' | 'view'} kind
     * @param {() => void} onDone
     */
    constructor(app, world, kind, onDone) {
        this.#app = app;
        this.#world = world;
        this.#kind = kind;
        this.#onDone = onDone;
    }

    tick(dt) {
        this.#age += dt;
    }

    get #armed() {
        return this.#age >= ARM_TIME;
    }

    #button() {
        return { x: this.#app.view.w - 58, y: 3, w: 54, h: 15 };
    }

    draw(ctx, clock) {
        const { font, sectorMap, view } = this.#app;
        const width = view.w;
        ctx.globalAlpha = 0.94;
        ctx.fillStyle = C.ink;
        ctx.fillRect(0, 0, width, VIEW_H);
        ctx.globalAlpha = 1;
        const { title, go, gates } = KINDS[this.#kind];
        const { journey } = this.#world;
        const { mission } = journey;
        const heading = `${title} ${mission.number}`;
        font.draw(ctx, heading, 6, 5, { color: C.gold });
        font.draw(ctx, mission.label, 6 + font.measure(heading) + 6, 7, { color: C.grey, face: 'thin' });
        button(ctx, font, this.#button(), { label: go, color: C.fieldDim, edge: C.field, pulse: clock, face: 'thin' });
        const box = { x: 4, y: MAP_TOP, w: width - 8, h: MAP_H };
        panel(ctx, box, { fill: C.night });
        const path = journey.path.filter((stop) => stop.mission === mission).map(({ id }) => id);
        sectorMap.draw(ctx, { x: box.x + 3, y: box.y + 2, w: box.w - 6, h: box.h - 4 }, { mission, path, clock, gatesOpen: gates });
        if (gates) this.#gateLines(ctx);
        else this.#missionLines(ctx, mission);
    }

    #missionLines(ctx, mission) {
        const { font } = this.#app;
        missionLines(mission).forEach((text, i) => font.draw(ctx, text, 8, FOOT_TOP + i * 9, { color: i === 0 ? C.white : C.grey, face: 'thin' }));
    }

    /** A line for each gate: where it leads, what it pays, and how far from the goal that leaves the ship. */
    #gateLines(ctx) {
        const { font, view } = this.#app;
        const { route, stop } = this.#world.journey;
        const both = route.ways(stop);
        if (!both) return;
        const nearer = Math.min(both.up.aim.left, both.down.aim.left);
        const right = view.w - 8;
        const paid = right - font.measure('FORGE IN 0', 1, 'thin') - 8;
        [['up', '^'], ['down', 'v']].forEach(([way, arrow], i) => {
            const { band, goal, label, aim } = both[way];
            const y = FOOT_TOP + i * 10;
            const color = BAND_COLORS[band.id];
            const where = goal ? label : `${label}  ${band.label}`;
            font.draw(ctx, `${arrow} ${where}`, 8, y, { color, face: 'thin' });
            font.draw(ctx, rewardText(band), paid, y, { color: C.gold, align: 'right', face: 'thin' });
            const text = aim.left === 0 ? 'GOAL!' : `${aim.name} IN ${aim.left}`;
            font.draw(ctx, text, right, y, { color: aim.left === nearer ? C.green : C.grey, align: 'right', face: 'thin' });
        });
        font.draw(ctx, 'FLY ABOVE OR BELOW THE WEDGE TO PICK.', 8, FOOT_TOP + 21, { color: C.dim, face: 'thin' });
    }

    down() {
        if (this.#armed) this.#go();
    }

    key(action) {
        const leave = action === 'confirm' || action === 'fire' || (this.#kind === 'view' && (action === 'back' || action === 'pause'));
        if (this.#armed && leave) this.#go();
    }

    #go() {
        this.#app.sfx.play('go');
        this.#onDone();
    }
}
