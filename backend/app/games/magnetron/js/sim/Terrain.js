import { TERRAIN } from '../config/Terrain.js';

/** the step of the samples along a line of sight, px */
const SIGHT_STEP = 2;

/** How tall the spike tooth is at a column: teeth `period` wide, `height` at their tips. */
export function toothAt(column) {
    const { height, period } = TERRAIN.spikes;
    const half = period / 2;
    const phase = ((column % period) + period) % period;
    return Math.max(1, Math.round(height * (1 - Math.abs(phase - half) / half)));
}

/**
 * One surface, the floor or the ceiling: one height for each pixel column,
 * made as the ground scrolls in. It runs in stretches: flat, then a slope to a
 * new height, then flat again. A flat stretch long enough is a pad. Some
 * stretches grow spikes: their teeth are in the heights, so they are hit like
 * rock, and `spikes` says how much of each column is teeth.
 */
class Surface {
    /** @type {number[]} */
    heights = [];
    /** @type {number[]} how many px at the surface of each column are spike teeth, 0 on bare rock */
    spikes = [];
    #rng;
    #y;
    #left = 0;
    #rate = 0;
    #flat = false;
    #spiky = false;

    /**
     * @param {'floor' | 'ceiling'} side
     * @param {() => number} rng
     */
    constructor(side, rng) {
        this.side = side;
        this.#rng = rng;
        this.#y = TERRAIN.none[side];
    }

    /** Whatever it was making, it starts over toward its new heights. */
    restart() {
        this.#left = 0;
    }

    /**
     * Adds the next column.
     * @param {number} column its index
     * @param {{present: boolean, calm: boolean, range: [number, number], hazard: number}} goal
     * @returns {{column: number, y: number, side: string, width: number} | null} a pad, when a flat stretch long enough is begun
     */
    grow(column, goal) {
        let pad = null;
        if (this.#left <= 0) {
            pad = this.#next(column, goal);
            this.#spiky = this.#growsSpikes(pad, goal);
        }
        this.#y += this.#rate;
        this.#left -= 1;
        const spike = this.#spiky ? toothAt(column) : 0;
        const outward = this.side === 'floor' ? -1 : 1;
        this.heights.push(Math.round(this.#y) + outward * spike);
        this.spikes.push(spike);
        return pad;
    }

    /** Whether the stretch just begun grows spikes: never a pad, calm ground or a short one. */
    #growsSpikes(pad, goal) {
        if (pad || goal.calm || !goal.present || (goal.hazard ?? 0) <= 0) return false;
        return this.#left >= TERRAIN.spikes.least && this.#rng() < goal.hazard;
    }

    #next(column, goal) {
        const [high, low] = goal.range;
        const target = TERRAIN.calm[this.side];
        if (!goal.present) return this.#toward(TERRAIN.none[this.side], false);
        if (goal.calm) return this.#toward(target, true, TERRAIN.slope);
        if (this.#y < high || this.#y > low) return this.#toward(this.#y < high ? high : low, false, TERRAIN.rise);
        if (!this.#flat) return this.#flatStretch(column);
        const goalY = high + this.#rng() * (low - high);
        return this.#toward(goalY, false, TERRAIN.slope * (0.35 + this.#rng() * 0.65));
    }

    /** A slope to `y`, or a long flat stretch when it is there already. */
    #toward(y, calm, rate = TERRAIN.rise) {
        const gap = y - this.#y;
        if (Math.abs(gap) < 1) {
            this.#y = y;
            this.#set(true, 0, TERRAIN.flat[1]);
            return null;
        }
        const steps = Math.max(1, Math.ceil(Math.abs(gap) / rate));
        this.#set(false, gap / steps, steps);
        if (calm) this.#flat = true;
        return null;
    }

    #flatStretch(column) {
        const [shortest, longest] = TERRAIN.flat;
        const length = Math.round(shortest + this.#rng() * (longest - shortest));
        this.#set(true, 0, length);
        if (length < TERRAIN.pad) return null;
        return { column: column + Math.floor(length / 2), y: Math.round(this.#y), side: this.side, width: length };
    }

    #set(flat, rate, length) {
        this.#flat = flat;
        this.#rate = rate;
        this.#left = length;
    }
}

/**
 * The ground of the low stages: a floor, sometimes a ceiling, scrolling left.
 * Pure geometry, one height per pixel column, so what is drawn and what is
 * hit are the same: it pushes the ship back, it stops shots and rocks, and it
 * can stand between a ground gun and the ship. Only its spikes hurt.
 *
 * Screen x maps to column `floor(scrolled + x)`. Columns are made a little
 * ahead of the right edge and forgotten a little behind the left one.
 */
export class Terrain {
    scrolled = 0;
    /** @type {{column: number, y: number, side: string, width: number}[]} the pads not yet scrolled away, for the picture */
    pads = [];
    #first = 0;
    #floor;
    #ceiling;
    #profile = { floor: false, ceiling: false };
    #calm = false;
    /** @type {{column: number, y: number, side: string, width: number}[]} pads made since the last takePads */
    #fresh = [];

    /** @param {() => number} rng */
    constructor(rng) {
        this.#floor = new Surface('floor', rng);
        this.#ceiling = new Surface('ceiling', rng);
    }

    /**
     * Which surfaces there are from here on, and what share of their stretches
     * grow spikes. Calm: flat and wide, for a boss or the fork; no pads, no spikes.
     * @param {{floor: boolean, ceiling: boolean, hazard?: number}} profile
     */
    setProfile(profile, { calm = false } = {}) {
        this.#profile = profile;
        this.#calm = calm;
        this.#floor.restart();
        this.#ceiling.restart();
    }

    /** the first column not made yet */
    get made() {
        return this.#first + this.#floor.heights.length;
    }

    /** the first column still kept */
    get first() {
        return this.#first;
    }

    /** Scrolls, and makes the ground up to a little past the right edge. */
    step(dt, width) {
        this.scrolled += TERRAIN.speed * dt;
        const until = Math.ceil(this.scrolled + width + TERRAIN.ahead);
        while (this.made < until) this.#grow();
        this.#forget();
    }

    /** @returns {{column: number, y: number, side: string, width: number}[]} pads made since last asked, where a gun may stand */
    takePads() {
        const pads = this.#fresh;
        this.#fresh = [];
        return pads;
    }

    /** screen x of a column */
    screenX(column) {
        return column - this.scrolled;
    }

    /**
     * Both heights of a column, spikes included, and how much of each is spikes.
     * @returns {{floor: number, ceiling: number, floorSpike: number, ceilingSpike: number}}
     */
    column(column) {
        const i = Math.min(this.#floor.heights.length - 1, Math.max(0, column - this.#first));
        return {
            floor: this.#floor.heights[i], ceiling: this.#ceiling.heights[i],
            floorSpike: this.#floor.spikes[i] ?? 0, ceilingSpike: this.#ceiling.spikes[i] ?? 0,
        };
    }

    /** the y of the floor's top under screen x */
    floorAt(x) {
        return this.column(Math.floor(this.scrolled + x)).floor;
    }

    /** the y of the ceiling's underside over screen x */
    ceilingAt(x) {
        return this.column(Math.floor(this.scrolled + x)).ceiling;
    }

    solid(x, y) {
        const { floor, ceiling } = this.column(Math.floor(this.scrolled + x));
        return y >= floor || y <= ceiling;
    }

    /**
     * Whether a round thing overlaps the ground, and which side it touches.
     * @returns {'floor' | 'ceiling' | null}
     */
    touches(x, y, radius) {
        for (let dx = -Math.floor(radius); dx <= radius; dx++) {
            const half = Math.sqrt(radius * radius - dx * dx);
            const { floor, ceiling } = this.column(Math.floor(this.scrolled + x + dx));
            if (y + half > floor) return 'floor';
            if (y - half < ceiling) return 'ceiling';
        }
        return null;
    }

    /** Whether a round thing touches spikes, the only ground that hurts. */
    hurts(x, y, radius) {
        for (let dx = -Math.floor(radius); dx <= radius; dx++) {
            const half = Math.sqrt(radius * radius - dx * dx);
            const here = this.column(Math.floor(this.scrolled + x + dx));
            if (here.floorSpike > 0 && y + half > here.floor) return true;
            if (here.ceilingSpike > 0 && y - half < here.ceiling) return true;
        }
        return false;
    }

    /** Whether nothing solid lies on the straight line from a to b. */
    clear(a, b) {
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        const steps = Math.ceil(length / SIGHT_STEP);
        for (let i = 1; i < steps; i++) {
            const t = i / steps;
            if (this.solid(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
        }
        return true;
    }

    /** The open band at screen x, between the ceiling and the floor. */
    openAt(x) {
        const { floor, ceiling } = this.column(Math.floor(this.scrolled + x));
        return { top: ceiling, bottom: floor };
    }

    #grow() {
        const column = this.made;
        const calm = this.#calm;
        const hazard = this.#profile.hazard ?? 0;
        const floorRange = this.#profile.ceiling
            ? [Math.max(TERRAIN.floor.high, TERRAIN.ceiling.low + TERRAIN.gap), TERRAIN.floor.low]
            : [TERRAIN.floor.high, TERRAIN.floor.low];
        const pads = [
            this.#floor.grow(column, { present: this.#profile.floor, calm, hazard, range: floorRange }),
            this.#ceiling.grow(column, { present: this.#profile.ceiling, calm, hazard, range: [TERRAIN.ceiling.high, TERRAIN.ceiling.low] }),
        ];
        for (const pad of pads) {
            if (!pad) continue;
            this.#fresh.push(pad);
            this.pads.push(pad);
        }
    }

    #forget() {
        const keep = Math.floor(this.scrolled - TERRAIN.behind);
        const drop = keep - this.#first;
        if (drop < TERRAIN.behind * 4) return;
        for (const surface of [this.#floor, this.#ceiling]) {
            surface.heights.splice(0, drop);
            surface.spikes.splice(0, drop);
        }
        this.#first = keep;
        this.pads = this.pads.filter((pad) => pad.column + pad.width > keep);
    }
}
