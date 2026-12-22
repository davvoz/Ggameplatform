import { BAND_COLORS, C, COMBO_COLORS, KIND_COLORS, PERK_COLORS } from '../config/Palette.js';
import { FORK } from '../config/Stages.js';
import { VIEW_H } from '../config/Tuning.js';
import { THIN_HEIGHT, mix } from './Font.js';
import { rewardText } from './SectorMap.js';
import { badge, button, meter, panel, plate } from './ui.js';

const BUTTON = 16;
const MARGIN = 4;
const COMBO = { w: 46, h: 37, slim: 14 };
/** Where a stop leaves the run: 'CORE IN 3', 'CHECKPOINT IN 1', or, when it is there, 'FINAL SECTOR', 'CHECKPOINT'. */
function aimText({ aim, goal }) {
    if (aim.left > 0) return `${aim.name} IN ${aim.left}`;
    return goal ? 'FINAL SECTOR' : aim.name;
}

/** the least room left between the combo plate and the sector plate */
const COMBO_ROOM = 3;
/** seconds the combo count flashes white after a kill */
const POP = 0.1;
const PERK_STEP = 16;
const PERK_BAR = 11;
/** under this share of time left, the combo bar blinks */
const HURRY = 0.3;
const SCORE = { minW: 58, h: 37 };
const HEART_STEP = 9;
const SECTOR = { w: 92, h: 30 };
/** a boss's plate; too narrow for its name and a bar this long, it shows the bar alone */
const BOSS = { maxW: 210, h: 13, gap: 4, minBar: 16 };
const SIGN = { w: 96, h: 29 };
/** how far above and below the middle of the fork its two signs sit */
const SIGN_GAP = 18;

/**
 * Over the play, on see-through plates: top left the score, the hull, the
 * combo beside them (under them on narrow screens) and the running perks;
 * top right, by the menu button, the
 * sector (or stage), its altitude, the way to its boss and how many gates are
 * left to the goal (or stages to the checkpoint); along the bottom the boss's name and strength; at a fork, a sign
 * for each gate.
 */
export class Hud {
    #font;
    #sprites;

    constructor({ font, sprites }) {
        this.#font = font;
        this.#sprites = sprites;
    }

    /** Where the pause button is, for taps. */
    menuButton(width) {
        return { x: width - BUTTON - MARGIN, y: MARGIN, w: BUTTON, h: BUTTON };
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {import('../sim/World.js').World} world
     * @param {number} width
     * @param {number} clock seconds, for blinking
     */
    draw(ctx, world, width, clock = 0) {
        const score = this.#score(ctx, world);
        const combo = this.#combo(ctx, world, { score, room: this.#sectorBox(width).x - COMBO_ROOM }, clock);
        this.#perks(ctx, world, combo ? combo.y + combo.h + 3 : score.y + score.h + 3);
        this.#sector(ctx, world, width, clock);
        this.#bossBars(ctx, world.bosses, width);
        if (world.fork && !world.fork.taken) this.#signs(ctx, world, width, clock);
        button(ctx, this.#font, this.menuButton(width), { icon: this.#sprites.icons.pause });
    }

    /** The score, and a heart for each point of hull; returns its plate. */
    #score(ctx, world) {
        const { maxHull, hull } = world.ship;
        const text = String(world.score);
        const w = Math.max(SCORE.minW, this.#font.measure(text, 2) + 10, maxHull * HEART_STEP + 8);
        const box = { x: MARGIN - 1, y: MARGIN - 1, w, h: SCORE.h };
        plate(ctx, box);
        this.#font.draw(ctx, 'SCORE', box.x + 5, box.y + 4, { color: C.grey, face: 'thin' });
        this.#font.draw(ctx, text, box.x + 5, box.y + 11, { color: C.white, scale: 2 });
        for (let i = 0; i < maxHull; i++) {
            const { on, off } = this.#sprites.heart;
            ctx.drawImage(i < hull ? on : off, box.x + 4 + i * HEART_STEP, box.y + 28);
        }
        return box;
    }

    /** One sign for each running perk, with the time it has left. */
    #perks(ctx, world, top) {
        world.perks.running.forEach(({ kind, share }, i) => {
            const x = MARGIN + 1 + i * PERK_STEP;
            ctx.drawImage(this.#sprites.perks[kind].icon, x + 2, top);
            meter(ctx, { x, y: top + 8, w: PERK_BAR, h: 1 }, share, { color: PERK_COLORS[kind] });
        });
    }

    /** By the menu button: the stop, its altitude, how far to its boss, and how far to the goal or the checkpoint. */
    #sector(ctx, world, width, clock) {
        const { band, stop } = world.stage;
        const color = BAND_COLORS[band.id];
        const box = this.#sectorBox(width);
        plate(ctx, box, { accent: color });
        const tag = badge(ctx, this.#font, { x: box.x + 5, y: box.y + 4 }, stop.label, { color: stop.goal ? C.gold : color });
        if (!stop.goal) this.#font.draw(ctx, band.label, box.x + 8 + tag, box.y + 6, { color, face: 'thin' });
        const alarm = world.boss && Math.floor(clock * 6) % 2 === 0;
        const bar = { x: box.x + 5, y: box.y + 16, w: box.w - 17, h: 2 };
        meter(ctx, bar, Math.min(1, world.stageShare), { color: alarm ? C.red : C.gold });
        ctx.drawImage(this.#sprites.icons.skull, bar.x + bar.w + 3, bar.y - 1);
        const there = stop.aim.left === 0;
        ctx.drawImage(this.#sprites.icons.target, box.x + 5, box.y + 21);
        this.#font.draw(ctx, aimText(stop), box.x + 13, box.y + 21, { color: there ? C.gold : C.grey, face: 'thin' });
    }

    #sectorBox(width) {
        return { x: this.menuButton(width).x - SECTOR.w - 4, y: MARGIN - 1, w: SECTOR.w, h: SECTOR.h };
    }

    /** A plate along the bottom for each boss out, side by side, the main one first. */
    #bossBars(ctx, bosses, width) {
        if (bosses.length === 0) return;
        const room = width - 24;
        const w = Math.min(BOSS.maxW, Math.floor((room - BOSS.gap * (bosses.length - 1)) / bosses.length));
        const all = w * bosses.length + BOSS.gap * (bosses.length - 1);
        const left = Math.round((width - all) / 2);
        bosses.forEach((boss, i) => this.#bossBar(ctx, boss, { x: left + i * (w + BOSS.gap), w }));
    }

    /** The boss's name and what is left of it, on a plate. */
    #bossBar(ctx, boss, { x, w }) {
        const box = { x, y: VIEW_H - BOSS.h - 3, w, h: BOSS.h };
        const [color] = KIND_COLORS[boss.kind];
        plate(ctx, box, { accent: color, alpha: 0.7 });
        ctx.drawImage(this.#sprites.icons.skull, box.x + 5, box.y + 4);
        const named = box.w - 18 - this.#font.measure(boss.def.label, 1, 'thin') >= BOSS.minBar + 6;
        if (named) this.#font.draw(ctx, boss.def.label, box.x + 13, box.y + 4, { color, face: 'thin' });
        const left = named ? box.x + 18 + this.#font.measure(boss.def.label, 1, 'thin') : box.x + 14;
        const bar = { x: left, y: box.y + 4, w: box.x + box.w - 6 - left, h: 5 };
        const ticks = boss.def.phases ? boss.def.phases.length + 1 : 4;
        meter(ctx, bar, boss.share, { color: boss.flash > 0 ? C.white : color, back: mix(color, C.ink, 0.75), ticks });
    }

    /**
     * The fork's two gates, each with where it leads, how hard and what it
     * pays; and how far from the goal, when that helps to choose.
     */
    #signs(ctx, world, width, clock) {
        const { up, down } = world.fork;
        const x = width - SIGN.w - MARGIN;
        const nearer = up.aim.left === down.aim.left ? null : Math.min(up.aim.left, down.aim.left);
        this.#sign(ctx, { x, y: FORK.y - SIGN_GAP - SIGN.h }, up, { arrow: '^', nearer });
        this.#sign(ctx, { x, y: FORK.y + SIGN_GAP }, down, { arrow: 'v', nearer });
        if (Math.floor(clock * 2) % 2 === 0) {
            this.#font.draw(ctx, 'CHOOSE YOUR WAY', Math.round(width / 2), 30, { color: C.gold, align: 'center', face: 'thin', outline: true });
        }
    }

    #sign(ctx, { x, y }, stop, { arrow, nearer }) {
        const { band } = stop;
        const color = BAND_COLORS[band.id];
        panel(ctx, { x, y, w: SIGN.w, h: SIGN.h }, { edge: color, alpha: 0.88 });
        this.#font.draw(ctx, arrow, x + 4, y + 4, { color, face: 'thin' });
        this.#font.draw(ctx, stop.goal ? stop.label : `${stop.label} ${band.label}`, x + 12, y + 4, { color, face: 'thin' });
        this.#font.draw(ctx, 'DANGER', x + 4, y + 12, { color: C.grey, face: 'thin' });
        for (let i = 0; i < 3; i++) {
            ctx.fillStyle = i < band.danger ? C.red : C.metal;
            ctx.fillRect(x + 36 + i * 6, y + 12, 4, THIN_HEIGHT);
        }
        this.#font.draw(ctx, rewardText(band), x + 4, y + 20, { color: C.gold, face: 'thin' });
        if (nearer === null) return;
        const { left, name } = stop.aim;
        const aim = left === 0 ? 'GOAL!' : `${name} IN ${left}`;
        this.#font.draw(ctx, aim, x + SIGN.w - 4, y + 20, { color: left === nearer ? C.green : C.grey, align: 'right', face: 'thin' });
    }

    /**
     * The kills in a row, the multiplier, and the time left to keep it: on a
     * plate beside the score, or, when the sector plate leaves no room there,
     * on a slim strip under it.
     * @returns {{x:number,y:number,w:number,h:number}|null} its plate, if shown
     */
    #combo(ctx, world, { score, room }, clock) {
        const { combo } = world;
        if (combo.count < 2) return null;
        const beside = score.x + score.w + 2;
        const slim = beside + COMBO.w > room;
        const box = slim
            ? { x: score.x, y: score.y + score.h + 2, w: score.w, h: COMBO.slim }
            : { x: beside, y: score.y, w: COMBO.w, h: COMBO.h };
        const color = COMBO_COLORS[combo.multiplier];
        const fresh = combo.timer > combo.window - POP;
        const hurry = combo.share < HURRY && Math.floor(clock * 8) % 2 === 0;
        plate(ctx, box, { accent: color });
        const label = combo.multiplier > 1 ? `COMBO x${combo.multiplier}` : 'COMBO';
        const count = { color: fresh ? color : C.white };
        const bar = { color: hurry ? C.red : color };
        if (slim) this.#slimCombo(ctx, box, { label, count: String(combo.count), share: combo.share }, { color, count, bar });
        else this.#fullCombo(ctx, box, { label, count: String(combo.count), share: combo.share }, { color, count, bar });
        return box;
    }

    #slimCombo(ctx, box, { label, count, share }, { color, count: countStyle, bar }) {
        this.#font.draw(ctx, label, box.x + 5, box.y + 4, { color, face: 'thin' });
        this.#font.draw(ctx, count, box.x + box.w - 5, box.y + 4, { ...countStyle, align: 'right', face: 'thin' });
        meter(ctx, { x: box.x + 5, y: box.y + box.h - 3, w: box.w - 10, h: 1 }, share, bar);
    }

    #fullCombo(ctx, box, { label, count, share }, { color, count: countStyle, bar }) {
        const middle = box.x + Math.round(box.w / 2);
        this.#font.draw(ctx, label, middle, box.y + 4, { color, align: 'center', face: 'thin' });
        this.#font.draw(ctx, count, middle, box.y + 11, { ...countStyle, align: 'center', scale: 2 });
        meter(ctx, { x: box.x + 5, y: box.y + box.h - 7, w: box.w - 10, h: 2 }, share, bar);
    }
}
