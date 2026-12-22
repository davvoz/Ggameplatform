import { BAND_COLORS, BRANCH_COLORS, C, COMBO_COLORS, KIND_COLORS, PERK_COLORS } from '../config/Palette.js';
import { PERKS } from '../config/Perks.js';
import { GROUNDS } from '../config/Ramps.js';
import { TALENTS } from '../config/Talents.js';

const BIG_CHAIN = 3;
const BOSS_BLASTS = 7;
/** a shock wave wide enough to cross any screen */
const WAVE = 420;

/**
 * Turns what happened in the world into sparks, words and sounds. The only
 * bridge between the rules and the show.
 */
export class Feedback {
    #effects;
    #sfx;

    /** @param {{effects: import('../render/Effects.js').Effects, sfx: import('../audio/Sfx.js').Sfx}} app */
    constructor({ effects, sfx }) {
        this.#effects = effects;
        this.#sfx = sfx;
    }

    /**
     * @param {{type: string}[]} events
     * @param {{quiet?: boolean}} [options] quiet: no sound and no loud effects, as behind the title
     */
    show(events, { quiet = false } = {}) {
        this.#effects.calm = quiet;
        for (const event of events) {
            HANDLERS[event.type]?.(this.#effects, event);
            if (!quiet) this.#sound(event);
        }
    }

    #sound(event) {
        if (event.type === 'impact' && event.what === 'drift') return;
        if (event.type === 'catch') this.#sfx.play('catch', 1 + event.share);
        else if (event.type === 'comboUp') this.#sfx.play('comboUp', 1 + (event.multiplier - 2) * 0.12);
        else this.#sfx.play(event.type);
        if (event.type === 'kill' && event.chain >= BIG_CHAIN) this.#sfx.play('combo', 1 + (event.chain - BIG_CHAIN) * 0.12);
    }
}

/** The last boss goes in twice as many blasts, spread wider and slower, then a white-out. */
const FINALE = { blasts: 16, gap: 0.11, spread: 44 };

/** A boss goes in a long string of blasts, then one big flash. */
function bossBlast(fx, { x, y, kind, label }) {
    const colors = KIND_COLORS[kind];
    const last = kind === 'nucleus';
    const blasts = last ? FINALE.blasts : BOSS_BLASTS;
    const gap = last ? FINALE.gap : 0.09;
    const spread = last ? FINALE.spread : 28;
    for (let i = 0; i < blasts; i++) {
        const dx = Math.round((Math.random() - 0.5) * spread);
        const dy = Math.round((Math.random() - 0.5) * spread * 0.85);
        fx.after(i * gap, () => {
            fx.explode(x + dx, y + dy, i % 2 === 0 ? 'medium' : 'small');
            fx.burst({ x: x + dx, y: y + dy, count: 10, colors: [...colors, C.white, C.flame], speed: 100 });
            fx.ring(x + dx, y + dy, C.white, 14);
            fx.kick(3);
        });
    }
    if (last) finale(fx, x, y, blasts * gap);
    fx.after(blasts * gap, () => {
        fx.flash(C.white, 0.8);
        fx.explode(x, y, 'large');
        fx.ring(x, y, colors[0], WAVE, { life: 0.7, thick: 3 });
        fx.burst({ x, y, count: 60, colors: [...colors, C.white, C.gold], speed: 160, life: 1 });
        fx.burst({ x, y, count: 16, colors: [colors[0], C.metal], speed: 110, life: 1.3, size: 3, gravity: 140 });
        fx.banner(`${label} DOWN!`, C.gold, 'main');
        fx.kick(9);
        fx.freeze(0.15);
    });
}

/** After the last boss's big flash: the core's light fills the screen, and its waves follow. */
function finale(fx, x, y, at) {
    fx.after(at + 0.25, () => {
        fx.flash(C.gold, 1);
        fx.ring(x, y, C.white, WAVE, { life: 1, thick: 4 });
        fx.kick(12);
    });
    fx.after(at + 0.5, () => fx.ring(x, y, C.gold, WAVE, { life: 1, thick: 2 }));
    fx.after(at + 0.75, () => fx.ring(x, y, C.flame, WAVE, { life: 1, thick: 1 }));
}

/** A tank goes in three blasts, one after the other. */
function tankBlast(fx, x, y, colors) {
    const blast = (dx, dy) => () => {
        fx.explode(x + dx, y + dy, 'small');
        fx.burst({ x: x + dx, y: y + dy, count: 10, colors: [...colors, C.white, C.flame], speed: 90 });
        fx.ring(x + dx, y + dy, C.white, 16);
    };
    fx.after(0.08, blast(7, -6));
    fx.after(0.17, blast(-6, 7));
    fx.ring(x, y, colors[0], 34, { life: 0.5, thick: 2 });
    fx.flash(colors[0], 0.25);
    fx.kick(5);
    fx.freeze(0.06);
}

const HANDLERS = {
    catch(fx, { x, y }) {
        fx.burst({ x, y, count: 3, colors: [C.field, C.white], speed: 25, life: 0.25 });
    },
    full(fx) {
        fx.kick(1);
    },
    fire(fx, { x, y, count }) {
        fx.ring(x, y, C.field, 10 + count * 2);
        fx.burst({ x: x + 8, y, count: 6 + count, colors: [C.field, C.white], speed: 90, life: 0.3 });
        fx.kick(Math.min(4, 1 + count / 5));
    },
    hit(fx, { x, y }) {
        fx.burst({ x, y, count: 5, colors: [C.white, C.gold], speed: 40, life: 0.25 });
    },
    kill(fx, { x, y, kind, chain, points, multiplier }) {
        const colors = KIND_COLORS[kind];
        fx.explode(x, y, kind === 'tank' ? 'medium' : 'small');
        fx.burst({ x, y, count: 10, colors: [...colors, C.white], speed: 80 });
        fx.burst({ x, y, count: 5, colors, speed: 60, life: 0.8, size: 3, gravity: 170 });
        fx.ring(x, y, colors[1], 12);
        fx.word(x, y - 10, `+${points}`, COMBO_COLORS[multiplier]);
        if (chain >= 2) fx.word(x, y - 24, `X${chain}`, chain >= BIG_CHAIN ? C.gold : C.field, chain >= BIG_CHAIN ? 2 : 1);
        if (chain >= BIG_CHAIN) {
            fx.kick(2);
            fx.freeze(0.03);
        }
        if (kind === 'tank') tankBlast(fx, x, y, colors);
    },
    comboUp(fx, { multiplier }) {
        const color = COMBO_COLORS[multiplier];
        fx.banner(`COMBO X${multiplier}`, color, 'combo');
        fx.flash(color, 0.2);
        fx.kick(3);
        fx.freeze(0.05);
    },
    drop(fx, { x, y, kind }) {
        fx.ring(x, y, PERK_COLORS[kind], 14);
        fx.burst({ x, y, count: 8, colors: [PERK_COLORS[kind], C.white], speed: 40, life: 0.4 });
    },
    perk(fx, { kind, x, y }) {
        const color = PERK_COLORS[kind];
        fx.banner(`${PERKS[kind].label}!`, color, 'perk');
        fx.flash(color, 0.3);
        fx.ring(x, y, color, 34, { life: 0.5, thick: 2 });
        fx.ring(x, y, C.white, 18);
        fx.burst({ x, y, count: 24, colors: [color, C.white], speed: 110, life: 0.6 });
        fx.kick(3);
        fx.freeze(0.08);
    },
    nova(fx, { x, y }) {
        fx.flash(C.white, 0.85);
        fx.ring(x, y, C.gold, WAVE, { life: 0.6, thick: 3 });
        fx.after(0.07, () => fx.ring(x, y, C.white, WAVE, { life: 0.6, thick: 2 }));
        fx.after(0.14, () => fx.ring(x, y, C.field, WAVE, { life: 0.6, thick: 1 }));
        fx.kick(8);
        fx.freeze(0.12);
    },
    shieldBreak(fx, { x, y }) {
        fx.ring(x, y, C.shield, 26, { life: 0.45, thick: 2 });
        fx.burst({ x, y, count: 22, colors: [C.shield, C.white], speed: 90 });
        fx.word(x, y - 20, 'SAVED!', C.shield);
        fx.flash(C.shield, 0.25);
        fx.kick(4);
    },
    bossIn(fx, { kind, label }) {
        fx.banner('WARNING!', C.red, 'main');
        fx.flash(C.red, 0.35);
        fx.kick(4);
        fx.after(0.9, () => fx.banner(label, KIND_COLORS[kind][0], 'main'));
    },
    bossDown(fx, event) {
        bossBlast(fx, event);
    },
    /** A ring of shots leaves the nucleus: a shock at its rim. */
    pulse(fx, { x, y, reach }) {
        fx.ring(x, y, KIND_COLORS.nucleus[1], reach + 10, { life: 0.3, thick: 2 });
        fx.kick(1);
    },
    /** The nucleus goes on to its next phase. */
    bossPhase(fx, { x, y, phase, label }) {
        const color = phase === 2 ? C.red : C.gold;
        fx.banner(`${label}!`, color, 'main');
        fx.flash(color, 0.45);
        fx.ring(x, y, color, 60, { life: 0.6, thick: 3 });
        fx.after(0.1, () => fx.ring(x, y, C.white, 36, { life: 0.4, thick: 1 }));
        fx.burst({ x, y, count: 30, colors: [color, C.white], speed: 120, life: 0.6 });
        fx.kick(6);
        fx.freeze(0.1);
    },
    /** The shield's plates fly off its ring, each in a puff of sparks. */
    shed(fx, { x, y, points }) {
        for (const point of points) {
            fx.burst({ x: point.x, y: point.y, count: 8, colors: [C.metal, KIND_COLORS.plate[1], C.white], speed: 70, life: 0.4 });
            fx.puff(point.x, point.y);
        }
        if (points.length > 0) fx.after(0.5, () => fx.word(x, y + 38, 'CATCH THEM!', C.field));
    },
    heal(fx, { x, y, points }) {
        fx.ring(x, y, C.red, 22, { life: 0.45, thick: 2 });
        fx.burst({ x, y, count: 18, colors: [C.red, C.white], speed: 70 });
        fx.word(x, y - 20, points ? `+${points}` : '+1 HEART', C.red);
        fx.flash(C.red, 0.15);
    },
    stageClear(fx, { x, y, talents, heal }) {
        fx.flash(C.gold, 0.35);
        fx.ring(x, y, C.gold, WAVE, { life: 0.7, thick: 2 });
        fx.kick(3);
        fx.banner('STAGE CLEAR', C.gold, 'main');
        fx.after(0.5, () => fx.banner(`+${talents} TALENT ${talents === 1 ? 'POINT' : 'POINTS'}`, C.white, 'perk'));
        if (heal > 0) fx.word(x, y - 20, `+${heal} HEART`, C.red);
    },
    learn(fx, { id, rank, x, y }) {
        const color = BRANCH_COLORS[TALENTS[id].branch];
        const level = TALENTS[id].max > 1 ? ` ${rank}` : '';
        fx.banner(`${TALENTS[id].label}${level}`, color, 'perk');
        fx.ring(x, y, color, 40, { life: 0.6, thick: 2 });
        fx.after(0.08, () => fx.ring(x, y, C.white, 26));
        fx.burst({ x, y, count: 30, colors: [color, C.white, C.gold], speed: 120, life: 0.7 });
    },
    forkIn(fx) {
        fx.banner('FORK AHEAD', C.gold, 'main');
    },
    /** A boss left alone in its group: a red shock round it. */
    enrage(fx, { x, y, kind }) {
        fx.ring(x, y, C.red, 40, { life: 0.5, thick: 2 });
        fx.after(0.6, () => fx.word(x, y - 26, 'ENRAGED!', KIND_COLORS[kind][0]));
    },
    mineBurst(fx, { x, y }) {
        fx.explode(x, y, 'small');
        fx.ring(x, y, KIND_COLORS.mine[1], 18, { life: 0.35, thick: 1 });
        fx.kick(2);
    },
    split(fx, { x, y }) {
        fx.burst({ x, y, count: 12, colors: [...KIND_COLORS.splitter, C.white], speed: 70, life: 0.4 });
    },
    /** SURVIVOR's checkpoint: the hull mended, and the points saved up are there to spend. */
    checkpoint(fx, { x, y, heal, points }) {
        fx.flash(C.field, 0.5);
        fx.ring(x, y, C.field, WAVE, { life: 0.9, thick: 3 });
        fx.banner('CHECKPOINT', C.field, 'main');
        fx.after(0.5, () => fx.banner(`${points} TALENT ${points === 1 ? 'POINT' : 'POINTS'} TO SPEND`, C.gold, 'perk'));
        if (heal > 0) fx.word(x, y - 20, `+${heal} HEART`, C.red);
    },
    route(fx, { band, label, title, goal }) {
        const color = BAND_COLORS[band];
        fx.flash(color, 0.3);
        fx.banner(title, goal ? C.gold : C.white, 'main');
        fx.after(0.35, () => fx.banner(label, color, 'perk'));
    },
    won(fx, { bonus }) {
        fx.flash(C.gold, 0.7);
        fx.banner('MISSION COMPLETE', C.gold, 'main');
        if (bonus > 0) fx.after(0.5, () => fx.banner(`HEARTS +${bonus}`, C.red, 'perk'));
    },
    impact(fx, { x, y, what }) {
        const dust = GROUNDS.surface.crust;
        if (what === 'shot') fx.burst({ x, y, count: 5, colors: [C.red, C.white], speed: 40, life: 0.25 });
        else fx.burst({ x, y, count: what === 'drift' ? 4 : 7, colors: [dust[1], dust[2], C.rockLight], speed: 50, life: 0.4, gravity: 120 });
    },
    bump(fx, { x, y }) {
        const dust = GROUNDS.surface.crust;
        fx.burst({ x, y, count: 3, colors: [dust[1], dust[2]], speed: 30, life: 0.3, gravity: 80 });
    },
    skid(fx, { x, y }) {
        fx.burst({ x, y: y + 4, count: 2, colors: [C.gold, C.white], speed: 60, life: 0.2 });
    },
    splinter(fx, { x, y }) {
        fx.burst({ x, y, count: 8, colors: [C.rockLight, C.white], speed: 90, life: 0.3 });
    },
    blast(fx, { x, y, radius }) {
        fx.explode(x, y, 'small');
        fx.ring(x, y, C.flame, radius, { life: 0.3, thick: 2 });
    },
    blade(fx, { x, y }) {
        fx.burst({ x, y, count: 8, colors: [C.field, C.white], speed: 70, life: 0.3 });
    },
    eat(fx, { x, y }) {
        fx.ring(x, y, C.field, 8);
    },
    mirror(fx, { x, y }) {
        fx.ring(x, y, C.white, 10);
        fx.burst({ x, y, count: 6, colors: [C.white, C.field], speed: 60, life: 0.25 });
    },
    echo(fx, { x, y }) {
        fx.ring(x, y, C.flame, 16);
    },
    stand(fx, { x, y }) {
        fx.banner('LAST STAND!', C.red, 'main');
        fx.ring(x, y, C.red, 60, { life: 0.6, thick: 3 });
    },
    block(fx, { x, y }) {
        fx.burst({ x, y, count: 8, colors: [C.field, C.rockLight, C.white], speed: 50, life: 0.3 });
    },
    shoot(fx, { x, y }) {
        fx.muzzle(x, y);
    },
    crash(fx, { x, y, kind }) {
        fx.explode(x, y, 'small');
        fx.burst({ x, y, count: 14, colors: [...KIND_COLORS[kind], C.white], speed: 70 });
    },
    hurt(fx, { x, y, hull }) {
        fx.explode(x, y, 'small');
        fx.burst({ x, y, count: 20, colors: [C.red, C.white, C.flame], speed: 80 });
        if (hull > 0) fx.word(x, y - 20, 'OUCH!', C.red);
        fx.flash(C.red, 0.3);
        fx.kick(5);
    },
    death(fx, { x, y }) {
        fx.explode(x, y, 'large');
        fx.burst({ x, y, count: 50, colors: [C.white, C.gold, C.flame, C.red], speed: 120, life: 0.9 });
        fx.burst({ x, y, count: 12, colors: [C.shipBody, C.shipDark, C.metal], speed: 90, life: 1.2, size: 3, gravity: 140 });
        fx.ring(x, y, C.white, 40);
        fx.flash(C.white, 0.5);
        fx.kick(8);
        fx.freeze(0.15);
    },
};
