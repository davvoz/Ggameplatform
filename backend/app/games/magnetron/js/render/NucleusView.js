import { BOSSES } from '../config/Bosses.js';
import { RAMPS } from '../config/Ramps.js';
import { VIEW_H } from '../config/Tuning.js';
import { hash } from './pixels.js';
import { dot, place } from './place.js';

const DEF = BOSSES.nucleus;
/** share of the way to a ring of shots when it starts to show where they will fly */
const TELL = 0.6;
/** how far out the dots that show the next ring sit */
const TELL_RING = 21;
/** px between two kinks of an arc, how far a kink strays, and how many times a second the arcs jump */
const KINK = 6;
const STRAY = 2.5;
const ARC_RATE = 18;
/** seconds the core stays white-hot after a ring */
const AFTERGLOW = 0.15;
/** how far the pupil strays from the middle towards the ship */
const PUPIL_REACH = 4;

/**
 * The nucleus comes alive: arcs of current hold it to the roof and the floor,
 * its core glows hot before a pulse and the dots of the coming ring show
 * where its gap will be, the eye in its core follows the ship; in the
 * meltdown it burns red and its casing cracks. Its plates are drawn with the
 * other enemies (see EnemyView).
 */
export class NucleusView {
    #art;

    /** @param {ReturnType<import('./art/nucleus.js').nucleusArt> & {flash: HTMLCanvasElement}} art */
    constructor(art) {
        this.#art = art;
    }

    draw(ctx, boss, world, clock) {
        const melting = boss.phase === 2;
        const shifting = boss.mode === 'shift';
        const shake = shifting || (melting && Math.floor(clock * 20) % 7 === 0) ? (Math.floor(clock * 30) % 2) * 2 - 1 : 0;
        const x = Math.round(boss.x) + shake;
        const y = Math.round(boss.y);
        this.#arcs(ctx, { x, y }, world, clock, melting || shifting);
        place(ctx, boss.flash > 0 ? this.#art.flash : this.#art.body, x, y);
        if (melting) this.#cracks(ctx, x, y, clock);
        place(ctx, this.#core(boss, clock), x, y);
        this.#eye(ctx, boss, { x, y }, world.ship);
        if (boss.phase > 0 && boss.mode === 'fight' && boss.ready > TELL) this.#tell(ctx, boss, clock);
    }

    #core(boss, clock) {
        const { core } = this.#art;
        if (boss.flash > 0) return core.flash;
        if (boss.mode === 'shift') return Math.floor(clock * 16) % 2 === 0 ? core.hot : core.flash;
        const glowing = boss.age - boss.pulsedAt < AFTERGLOW || (boss.ready > TELL && Math.floor(clock * 12) % 2 === 0);
        if (boss.phase === 2) return glowing ? core.hot : core.melt;
        return glowing ? core.hot : core.calm;
    }

    /** A slit pupil, upright like a cat's, dark in the light of the core, turned to the ship. */
    #eye(ctx, boss, { x, y }, ship) {
        const angle = Math.atan2(ship.y - boss.y, ship.x - boss.x);
        const px = Math.round(x + Math.cos(angle) * PUPIL_REACH);
        const py = Math.round(y + Math.sin(angle) * PUPIL_REACH);
        const ink = boss.phase === 2 ? RAMPS.melt[0] : RAMPS.core[0];
        dot(ctx, ink, px - 1, py - 3, 2, 6);
        dot(ctx, ink, px, py - 4, 1, 8);
        dot(ctx, RAMPS.core[5], px - 1, py - 2);
    }

    /** The cracks of the meltdown, flickering like embers. */
    #cracks(ctx, x, y, clock) {
        ctx.globalAlpha = 0.65 + 0.35 * Math.sin(clock * 13);
        place(ctx, this.#art.cracks, x, y);
        ctx.globalAlpha = 1;
    }

    /** Where the next ring will fly: a dot for each shot, blinking faster as it comes; the gap is where none are. */
    #tell(ctx, boss, clock) {
        const share = (boss.ready - TELL) / (1 - TELL);
        if (Math.floor(clock * (8 + share * 16)) % 2 === 1) return;
        const ramp = boss.phase === 2 ? RAMPS.melt : RAMPS.core;
        const reach = TELL_RING - share * 3;
        for (const angle of boss.ringAngles()) {
            dot(ctx, ramp[4], Math.round(boss.x + Math.cos(angle) * reach) - 1, Math.round(boss.y + Math.sin(angle) * reach) - 1, 2, 2);
        }
    }

    /** Two arcs, from its vents up to the roof and down to the floor, kinked afresh many times a second. */
    #arcs(ctx, at, world, clock, wild) {
        const { terrain } = world;
        const roof = Math.max(0, Math.round(terrain.ceilingAt(at.x)));
        const floor = Math.min(VIEW_H, Math.round(terrain.floorAt(at.x)));
        const ramp = wild ? RAMPS.melt : RAMPS.core;
        const beat = Math.floor(clock * ARC_RATE);
        const [top, bottom] = DEF.vents;
        arc(ctx, { x: at.x, from: at.y + top.y - 2, to: roof }, ramp, { beat, salt: 1, wild });
        arc(ctx, { x: at.x, from: at.y + bottom.y + 2, to: floor }, ramp, { beat, salt: 2, wild });
    }
}

/**
 * One arc of current along a column: a line that strays left and right
 * between kinks, a bright core with a dim glow on both sides, and a spark
 * where it touches the rock.
 */
function arc(ctx, { x, from, to }, ramp, { beat, salt, wild }) {
    const step = Math.sign(to - from) || 1;
    const length = Math.abs(to - from);
    const stray = wild ? STRAY * 1.6 : STRAY;
    const kinkAt = (k) => (k === 0 ? 0 : Math.round((hash(beat, k, salt) - 0.5) * 2 * stray));
    for (let i = 0; i <= length; i++) {
        const k = Math.floor(i / KINK);
        const along = (i % KINK) / KINK;
        const dx = Math.round(kinkAt(k) + (kinkAt(k + 1) - kinkAt(k)) * along);
        const py = from + i * step;
        ctx.globalAlpha = 0.45;
        dot(ctx, ramp[2], x + dx - 1, py, 3, 1);
        ctx.globalAlpha = 1;
        dot(ctx, i % 3 === beat % 3 ? ramp[5] : ramp[4], x + dx, py);
    }
    const end = from + length * step;
    const flare = hash(beat, 99, salt) > 0.5 ? 2 : 1;
    dot(ctx, ramp[5], x + kinkAt(Math.floor(length / KINK)) - flare, end - step, flare * 2 + 1, 1);
}
