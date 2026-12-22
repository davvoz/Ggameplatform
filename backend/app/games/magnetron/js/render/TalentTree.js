import { BRANCH_COLORS, C } from '../config/Palette.js';
import { BRANCHES, TALENTS, TIERS } from '../config/Talents.js';
import { VIEW_H } from '../config/Tuning.js';
import { Talents } from '../sim/Talents.js';
import { mix } from './Font.js';
import { button, chamfer, panel } from './ui.js';

const NODE = 15;
const TIER_TOP = 31;
const TIER_GAP = 18;
/** how far apart the two talents of a shared tier stand, centre to centre */
const PAIR = 20;
const COLUMN_MAX = 96;
const INFO_TOP = 105;
const ICON_SCALE = 2;
const PIP = 3;

/** Why a talent cannot be learned, on the panel. */
const BLOCKED = {
    max: () => 'MASTERED',
    locked: () => 'NEEDS A TALENT ABOVE IT',
    shut: (id) => `SHUT OUT BY ${TALENTS[Talents.at(TALENTS[id].branch, TALENTS[id].tier).find((other) => other !== id)].label}`,
    points: (id) => `NEEDS ${TALENTS[id].cost}* TO LEARN`,
};

/**
 * The talent tree over the stopped run: three branches of four tiers, lines
 * from each talent to the ones it opens, and a panel that tells what the
 * chosen talent does and why it can or cannot be learned. Draws and finds
 * things; what is chosen is up to the screen.
 */
export class TalentTree {
    #font;
    #sprites;

    constructor({ font, sprites }) {
        this.#font = font;
        this.#sprites = sprites;
    }

    /** Where each talent's node sits. */
    nodes(width) {
        const column = Math.min(COLUMN_MAX, Math.floor((width - 12) / BRANCHES.length));
        const left = Math.round((width - column * BRANCHES.length) / 2);
        const nodes = {};
        BRANCHES.forEach(({ id: branch }, b) => {
            const middle = left + b * column + column / 2;
            for (let tier = 0; tier < TIERS; tier++) {
                const ids = Talents.at(branch, tier);
                ids.forEach((id, i) => {
                    const x = Math.round(middle + (i - (ids.length - 1) / 2) * PAIR - NODE / 2);
                    nodes[id] = { x, y: TIER_TOP + tier * TIER_GAP, w: NODE, h: NODE };
                });
            }
        });
        return nodes;
    }

    /** The buttons: learn the chosen talent, and fly on. */
    buttons(width) {
        return {
            learn: { x: width - 58, y: INFO_TOP + 7, w: 52, h: 16 },
            done: { x: width - 66, y: 3, w: 62, h: 15 },
        };
    }

    /** @returns {string | null} the talent under a point */
    talentAt(point, width) {
        const hit = Object.entries(this.nodes(width)).find(([, box]) => point.x >= box.x - 2 && point.x < box.x + box.w + 2 && point.y >= box.y - 2 && point.y < box.y + box.h + 2);
        return hit ? hit[0] : null;
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {Talents} talents
     * @param {{width: number, selected: string, clock: number, focus: 'tree' | 'done'}} state
     */
    draw(ctx, talents, { width, selected, clock, focus }) {
        ctx.globalAlpha = 0.94;
        ctx.fillStyle = C.ink;
        ctx.fillRect(0, 0, width, VIEW_H);
        ctx.globalAlpha = 1;
        this.#header(ctx, talents, width, clock, focus);
        const nodes = this.nodes(width);
        this.#branches(ctx, nodes);
        this.#links(ctx, talents, nodes);
        for (const [id, box] of Object.entries(nodes)) this.#node(ctx, talents, id, box, { chosen: id === selected && focus === 'tree', clock });
        this.#info(ctx, talents, selected, width, clock);
    }

    #header(ctx, talents, width, clock, focus) {
        this.#font.draw(ctx, 'TALENTS', 6, 5, { color: C.gold });
        const x = 6 + this.#font.measure('TALENTS') + 8;
        ctx.drawImage(this.#sprites.star, x, 6);
        this.#font.draw(ctx, String(talents.points), x + 8, 5, { color: C.white });
        this.#font.draw(ctx, talents.points === 1 ? 'POINT' : 'POINTS', x + 8 + this.#font.measure(String(talents.points)) + 4, 7, { color: C.grey, face: 'thin' });
        const pulse = talents.anyOpen ? 0 : clock;
        const edge = focus === 'done' ? C.white : C.field;
        button(ctx, this.#font, this.buttons(width).done, { label: 'FLY ON >', color: C.fieldDim, edge, pulse, face: 'thin' });
    }

    #branches(ctx, nodes) {
        for (const { id, label } of BRANCHES) {
            const top = Talents.at(id, 0)[0];
            const middle = nodes[top].x + NODE / 2;
            this.#font.draw(ctx, label, middle, TIER_TOP - 9, { color: BRANCH_COLORS[id], align: 'center', face: 'thin' });
        }
    }

    /** A line down from each talent to each one below it: lit once the lower one is learned. */
    #links(ctx, talents, nodes) {
        for (const [id, { branch, tier }] of Object.entries(TALENTS)) {
            if (tier === 0) continue;
            for (const parent of Talents.at(branch, tier - 1)) {
                const from = nodes[parent];
                const to = nodes[id];
                const lit = talents.has(id) && talents.has(parent);
                ctx.fillStyle = lit ? BRANCH_COLORS[branch] : C.metal;
                const fromX = from.x + 7;
                const toX = to.x + 7;
                const midY = from.y + NODE + 1;
                ctx.fillRect(fromX, from.y + NODE + 2, 1, midY - from.y - NODE);
                ctx.fillRect(Math.min(fromX, toX), midY + 1, Math.abs(toX - fromX) + 1, 1);
                ctx.fillRect(toX, midY + 1, 1, to.y - midY - 1);
            }
        }
    }

    #node(ctx, talents, id, box, { chosen, clock }) {
        const { branch, max } = TALENTS[id];
        const color = BRANCH_COLORS[branch];
        const learned = talents.has(id);
        const open = !talents.blocker(id);
        if (chosen) chamfer(ctx, { x: box.x - 2, y: box.y - 2, w: box.w + 4, h: box.h + 4 }, Math.floor(clock * 4) % 2 ? C.white : C.gold, 3);
        let edge = C.metal;
        if (learned) edge = color;
        else if (open) edge = Math.floor(clock * 3) % 2 ? C.white : mix(color, C.white, 0.5);
        panel(ctx, box, { fill: learned ? mix(color, C.ink, 0.72) : C.night, edge });
        const icon = learned || open ? this.#sprites.talents[id].lit : this.#sprites.talents[id].dim;
        ctx.drawImage(icon, box.x + 2, box.y + 2);
        if (max < 2) return;
        for (let i = 0; i < max; i++) {
            ctx.fillStyle = i < talents.rank(id) ? color : C.metal;
            ctx.fillRect(box.x + box.w - 1 - (max - i) * (PIP + 1), box.y + box.h + 1, PIP, 1);
        }
    }

    /** What the chosen talent does, and whether it can be learned. */
    #info(ctx, talents, id, width, clock) {
        const box = { x: 4, y: INFO_TOP, w: width - 8, h: VIEW_H - INFO_TOP - 4 };
        const talent = TALENTS[id];
        const color = BRANCH_COLORS[talent.branch];
        panel(ctx, box, { edge: color });
        const icon = this.#sprites.talents[id].lit;
        ctx.drawImage(icon, box.x + 5, box.y + 6, icon.width * ICON_SCALE, icon.height * ICON_SCALE);
        const left = box.x + 30;
        this.#font.draw(ctx, talent.label, left, box.y + 5, { color });
        talent.text.forEach((line, i) => this.#font.draw(ctx, line, left, box.y + 16 + i * 7, { color: C.white, face: 'thin' }));
        const blocker = talents.blocker(id);
        const rank = talent.max > 1 ? `  RANK ${talents.rank(id)}/${talent.max}` : '';
        const status = blocker ? BLOCKED[blocker](id) : `COST ${talent.cost}*${rank}`;
        this.#font.draw(ctx, status, left, box.y + 34, { color: blocker ? C.grey : C.gold, face: 'thin' });
        const learn = this.buttons(width).learn;
        if (blocker) button(ctx, this.#font, learn, { label: 'LEARN', color: C.night, edge: C.metal, ink: C.dim, face: 'thin' });
        else button(ctx, this.#font, learn, { label: 'LEARN', color: mix(C.gold, C.ink, 0.55), edge: C.gold, pulse: clock, face: 'thin' });
    }
}
