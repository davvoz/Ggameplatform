import { C } from '../../config/Palette.js';
import { outCubic, progress } from './ease.js';

const ROW_H = 13;
const PAD = 3;
/** from the left side of a row; the avatar ends where the name starts */
const COLUMN = { rank: 18, avatar: 22, name: 35 };
const GAP = 5;
const BAR = { w: 2, min: 8 };
/** kept free also when all the rows fit, for the scores to stay in line with the strip's */
const BAR_ROOM = BAR.w + 2;
const ENTRANCE = { stagger: 2, length: 16 };
const BOX = { fill: '#1f1a42', edge: '#100e24' };
const STRIP = { fill: '#3b3478', edge: '#231d47' };
const MEDALS = [C.gold, C.steel, '#e08a4a'];

/** What fits of a name, from its start. @param {(text: string) => number} measure */
export function cutName(name, room, measure) {
    let text = name.toUpperCase();
    while (text.length > 1 && measure(text) > room) text = text.slice(0, -1);
    return text;
}

/** The places of the week in a box where they scroll, and the player's own on a strip. */
export class RankingTable {
    static STRIP_H = ROW_H + 5;
    static ROW_H = ROW_H;
    #ui;
    #avatars;

    /** @param {import('./Ui.js').Ui} ui @param {import('./Avatars.js').Avatars} avatars */
    constructor(ui, avatars) {
        this.#ui = ui;
        this.#avatars = avatars;
    }

    /** How far the rows can scroll in a box, in pixels. */
    static maxScroll(count, { h }) {
        return Math.max(0, count * ROW_H + PAD * 2 - h);
    }

    box(ctx, box) {
        this.#ui.panel(ctx, box, BOX);
    }

    /**
     * @param {{x: number, y: number, w: number, h: number}} box
     * @param {import('../../platform/RankingServer.js').Ranking} ranking
     * @param {{scroll: number, age: number}} state age: since the rows came
     */
    rows(ctx, box, { entries, paid }, { scroll, age }) {
        const most = RankingTable.maxScroll(entries.length, box);
        const w = box.w - BAR_ROOM;
        ctx.save();
        ctx.beginPath();
        ctx.rect(box.x, box.y + 1, box.w, box.h - 4);
        ctx.clip();
        const first = Math.max(0, Math.floor((scroll - PAD) / ROW_H));
        const last = Math.min(entries.length, first + Math.ceil(box.h / ROW_H) + 1);
        for (let i = first; i < last; i++) {
            const y = Math.round(box.y + PAD + i * ROW_H - scroll);
            const away = 1 - outCubic(progress(age, (i - first) * ENTRANCE.stagger, ENTRANCE.length));
            this.row(ctx, entries[i], { x: box.x + Math.round(away * box.w), y, w });
            if (i + 1 === paid && entries.length > paid) dashes(ctx, { x: box.x + 2, y: y + ROW_H - 2, w: w - 4 });
        }
        ctx.restore();
        if (most > 0) bar(ctx, box, scroll / most, box.h / (most + box.h));
    }

    /** One player: place, avatar, name and score; the player's own is lit. */
    row(ctx, place, { x, y, w }) {
        const { rank, name, score, me } = place;
        if (me) {
            ctx.fillStyle = STRIP.fill;
            ctx.fillRect(x + 1, y - 1, w - 2, ROW_H - 1);
        }
        const ui = this.#ui;
        const textY = y + 2;
        const points = String(score);
        const right = x + w - 4;
        ui.text(ctx, String(rank), x + COLUMN.rank, textY, { align: 'right', color: MEDALS[rank - 1] ?? C.grey });
        this.#avatars.draw(ctx, place, x + COLUMN.avatar, y + 1);
        const room = right - ui.measure(points) - GAP - (x + COLUMN.name);
        const shown = cutName(name, room, (text) => ui.measure(text));
        ui.text(ctx, shown, x + COLUMN.name, textY, { align: 'left', color: me ? C.gold : C.white });
        ui.text(ctx, points, right, textY, { align: 'right', color: me ? C.gold : C.cyan });
    }

    /** Under the rows: the player's place, or how to have one. */
    mine(ctx, box, { me, ranked }) {
        this.#ui.panel(ctx, box, STRIP);
        if (me) this.row(ctx, me, { x: box.x, y: box.y + 2, w: box.w - BAR_ROOM });
        else this.#ui.text(ctx, ranked ? 'PLAY TO GET IN!' : 'LOG IN TO BE RANKED', box.x + box.w / 2, box.y + 4, { color: C.gold });
    }
}

/** The places above this line win. */
function dashes(ctx, { x, y, w }) {
    ctx.fillStyle = C.gold;
    for (let dx = 0; dx < w; dx += 4) ctx.fillRect(x + dx, y, 2, 1);
}

function bar(ctx, { x, y, w, h }, part, share) {
    const tall = h - 7;
    const thumb = Math.max(BAR.min, Math.round(tall * share));
    const left = x + w - BAR.w - 1;
    ctx.fillStyle = BOX.edge;
    ctx.fillRect(left, y + 2, BAR.w, tall);
    ctx.fillStyle = C.gold;
    ctx.fillRect(left, y + 2 + Math.round((tall - thumb) * part), BAR.w, thumb);
}
