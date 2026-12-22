import { BOSSES } from '../config/Bosses.js';
import { approach } from './math.js';
import { Boss } from './Boss.js';
import { bossPower } from './threat.js';

const TAU = Math.PI * 2;
const DEF = BOSSES.nucleus;
/** px/s it moves to follow its hover */
const CLIMB = 60;
/** how far it bobs while its shield or its pulse holds, and how fast */
const BOB = 4;
const BOB_FREQUENCY = 0.9;
/** how far the gap of a ring of shots swings round the left, and how fast */
const GAP_SWING = 1.3;
const GAP_FREQUENCY = 1.7;

/** What each phase is called when it begins. */
export const PHASE_LABELS = ['SHIELD', 'SHIELD DOWN', 'MELTDOWN'];

/**
 * The last boss, at the core. It comes in with its shield and stands on the
 * right, and goes through three phases:
 *
 * 0. shield: a ring of plates turns round it with two gaps; the plates
 *    nearest the ship fire at it. Rocks hit the plates, or slip through a
 *    gap to the nucleus. Plates can be broken.
 * 1. pulse (past the first share of its strength, or with every plate
 *    gone): it throws the plates off, as rocks to catch, then sends rings of
 *    shots, two at a time through one gap, and aims its eye between them.
 * 2. meltdown: it sways, its rings come faster and three at a time, and
 *    drones come out of its vents.
 *
 * Between two phases it stands glowing for a moment ('shift'). Modes:
 * enter, fight, shift.
 */
export class Nucleus extends Boss {
    phase = 0;
    /** how far the shield ring has turned, in radians */
    spin = 0;
    /** @type {import('./Enemy.js').Enemy[]} the plates of the shield still up */
    plates = [];
    /** its age at its last ring of shots, for the show */
    pulsedAt = -Infinity;
    #armed = false;
    #pace;
    #clocks = { volley: 0, pulse: 0, eye: 0, brood: 0, echo: Infinity };
    /** rings still to come after the first of a pulse */
    #echoes = 0;
    #gap = Math.PI;

    constructor(x, y, level = 0, power = bossPower(level)) {
        super('nucleus', x, y, level, power);
        this.#pace = this.power.pace;
        this.#reset();
    }

    /** how near its next attack is, from 0 just after one to 1 when it comes: for the glow before it */
    get ready() {
        if (this.phase === 0) return 1 - Math.max(0, this.#clocks.volley) / this.#every(DEF.volley.every);
        return 1 - Math.max(0, this.#clocks.pulse) / this.#every(this.#pulseEvery);
    }

    get #pulseEvery() {
        return DEF.pulse.every[Math.min(1, this.phase - 1)];
    }

    #every(seconds) {
        return seconds / this.#pace;
    }

    /** The plates that fire next: the ones nearest the ship. */
    firingPlates(ship) {
        const near = (plate) => Math.hypot(plate.x - ship.x, plate.y - ship.y);
        return [...this.plates].sort((a, b) => near(a) - near(b)).slice(0, DEF.volley.plates);
    }

    /** Where a slot of the shield ring is now, and which way it faces. */
    slotPlace(slot) {
        const angle = this.spin + (slot * TAU) / DEF.shield.slots;
        const { ring } = DEF.shield;
        return { x: this.x + Math.cos(angle) * ring, y: this.y + Math.sin(angle) * ring, angle };
    }

    behave(dt, world) {
        if (!this.#armed) this.#arm(world);
        if (this.phase === 0) this.spin += DEF.shield.spin * dt;
        this.plates = this.plates.filter((plate) => !plate.dead);
        this.#move(dt, world);
        if (this.mode === 'shift' && this.modeAge >= DEF.shift) this.#to('fight');
        if (this.mode !== 'fight') return;
        if (this.#phaseDue()) this.#shift(world);
        else if (this.phase === 0) this.#guard(dt, world);
        else this.#pulse(dt, world);
    }

    /** The plates go up in every slot but the open ones. */
    #arm(world) {
        this.#armed = true;
        const { slots, open } = DEF.shield;
        for (let slot = 0; slot < slots; slot++) {
            if (open.includes(slot)) continue;
            const { x, y } = this.slotPlace(slot);
            const plate = world.addEnemy('plate', x, y);
            plate.owner = this;
            plate.slot = slot;
            this.plates.push(plate);
        }
    }

    #move(dt, world) {
        const post = world.width * DEF.hold;
        if (this.mode === 'enter') {
            this.x = Math.max(post, this.x - this.speed * dt);
            if (this.x === post) this.#to('fight');
        }
        const melting = this.phase === 2;
        const reach = melting ? DEF.sway : BOB;
        const frequency = melting ? DEF.swayFrequency : BOB_FREQUENCY;
        approach(this, { x: this.x, y: DEF.middle + Math.sin(this.age * frequency) * reach }, CLIMB * dt);
    }

    #phaseDue() {
        if (this.phase === 0) return this.share <= DEF.phases[0] || this.plates.length === 0;
        return this.phase === 1 && this.share <= DEF.phases[1];
    }

    /** On to the next phase: the shield goes, or the meltdown begins. */
    #shift(world) {
        this.phase += 1;
        this.#to('shift');
        this.#reset();
        if (this.phase === 1) this.#shed(world);
        world.emit('bossPhase', { x: this.x, y: this.y, phase: this.phase, label: PHASE_LABELS[this.phase] });
    }

    /** The plates still up fly off, each as a rock that drifts to the ship's side. */
    #shed(world) {
        const { fling, drift } = DEF;
        const points = this.plates.map((plate) => {
            const dx = plate.x - this.x;
            const dy = plate.y - this.y;
            const length = Math.hypot(dx, dy) || 1;
            world.addRock(plate.x, plate.y, (dx / length) * fling - drift, (dy / length) * fling);
            plate.hp = 0;
            return { x: plate.x, y: plate.y };
        });
        this.plates = [];
        world.emit('shed', { x: this.x, y: this.y, points });
    }

    #reset() {
        this.#echoes = 0;
        this.#clocks = {
            volley: this.#every(DEF.volley.every),
            pulse: this.#every(DEF.pulse.every[0]) * 0.6,
            eye: this.#every(DEF.eye.every),
            brood: this.#every(DEF.brood) * 0.5,
            echo: Infinity,
        };
    }

    /** The plates nearest the ship fire at it. */
    #guard(dt, world) {
        this.#clocks.volley -= dt;
        if (this.#clocks.volley > 0) return;
        this.#clocks.volley = this.#every(DEF.volley.every);
        for (const plate of this.firingPlates(world.ship)) world.enemyFire(plate);
        this.shotAt = this.age;
    }

    /** Pulses of rings of shots, the eye between them; in the meltdown, drones too. */
    #pulse(dt, world) {
        const clocks = this.#clocks;
        for (const name of Object.keys(clocks)) clocks[name] -= dt;
        if (clocks.pulse <= 0) {
            clocks.pulse = this.#every(this.#pulseEvery);
            this.#echoes = this.#rings - 1;
            this.#ring(world, 0);
        }
        if (clocks.echo <= 0) this.#ring(world, (this.#rings - this.#echoes) / this.#rings);
        if (clocks.eye <= 0) {
            clocks.eye = this.#every(DEF.eye.every);
            world.enemyFire(this, 0, DEF.eye);
        }
        if (this.phase === 2 && clocks.brood <= 0) {
            clocks.brood = this.#every(DEF.brood);
            for (const vent of DEF.vents) world.addEnemy('drone', this.x + vent.x, this.y + vent.y);
        }
    }

    /**
     * The ways the shots of its next ring will fly: all round, but for a gap
     * that swings round its left side. It is chosen a ring ahead, so the
     * picture can show it coming. `turn`, in steps, moves the shots and not
     * the gap.
     */
    ringAngles(turn = 0) {
        const { shots, gap } = DEF.pulse;
        const step = TAU / shots;
        return Array.from({ length: shots - gap }, (_, k) => this.#gap + (k + gap / 2 + 0.5 + turn) * step);
    }

    /** Where the gap of the next ring points: the left, give or take a swing. */
    get gapAngle() {
        return this.#gap;
    }

    #aimGap() {
        this.#gap = Math.PI + Math.sin(this.age * GAP_FREQUENCY) * GAP_SWING;
    }

    get #rings() {
        return DEF.pulse.rings[Math.min(1, this.phase - 1)];
    }

    /** One ring of a pulse; after the last, the gap of the next pulse is chosen. */
    #ring(world, turn) {
        world.enemyRing(this, this.ringAngles(turn), this.radius + 1);
        this.pulsedAt = this.age;
        if (turn > 0) this.#echoes -= 1;
        this.#clocks.echo = this.#echoes > 0 ? DEF.pulse.echo : Infinity;
        if (this.#echoes === 0) this.#aimGap();
    }

    #to(mode) {
        this.mode = mode;
        this.modeAge = 0;
    }
}
