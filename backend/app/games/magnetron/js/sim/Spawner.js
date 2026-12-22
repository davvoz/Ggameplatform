import { ENEMIES, SPAWN } from '../config/Enemies.js';
import { GROUND } from '../config/Terrain.js';
import { CAPSULE } from '../config/Tuning.js';

const EDGE = 14;
const ENTRY = 16;
const COLUMN_GAP = 22;
const SNAKE_GAP = 20;
const MINE_GAP = 34;
const LANCER_GAP = 40;

/** A height in the open band at the right edge where a thing of this half-size fits. */
function lane(world, rng, half = EDGE) {
    const { top, bottom } = world.openAt(world.width + ENTRY);
    const room = Math.max(0, bottom - top - half * 2);
    return top + half + rng() * room;
}

/** Each pattern adds a group of enemies just off the right edge. */
const PATTERNS = {
    single(world, rng) {
        world.addEnemy('drone', world.width + ENTRY, lane(world, rng));
    },
    column(world, rng) {
        const count = 3 + Math.floor(rng() * 3);
        const top = lane(world, rng, EDGE + ((count - 1) * COLUMN_GAP) / 2) - ((count - 1) * COLUMN_GAP) / 2;
        for (let i = 0; i < count; i++) world.addEnemy('drone', world.width + ENTRY, top + i * COLUMN_GAP);
    },
    snake(world, rng) {
        const y = lane(world, rng, EDGE + ENEMIES.waver.amplitude);
        for (let i = 0; i < 4; i++) world.addEnemy('waver', world.width + ENTRY + i * SNAKE_GAP, y, { phase: -i * 0.6 });
    },
    gunner(world, rng) {
        world.addEnemy('gunner', world.width + ENTRY, lane(world, rng, EDGE + 10));
    },
    tank(world, rng) {
        const y = lane(world, rng, EDGE + 30);
        world.addEnemy('tank', world.width + ENTRY + 6, y);
        world.addEnemy('drone', world.width + ENTRY, y - 26);
        world.addEnemy('drone', world.width + ENTRY, y + 26);
    },
    /** a loose line of mines, one after the other */
    mines(world, rng) {
        const count = 2 + Math.floor(rng() * 2);
        for (let i = 0; i < count; i++) world.addEnemy('mine', world.width + ENTRY + i * MINE_GAP, lane(world, rng));
    },
    /** two or three lancers at their own heights, each a little after the last */
    lancers(world, rng) {
        const count = 2 + Math.floor(rng() * 2);
        for (let i = 0; i < count; i++) world.addEnemy('lancer', world.width + ENTRY + i * LANCER_GAP, lane(world, rng));
    },
    splitter(world, rng) {
        world.addEnemy('splitter', world.width + ENTRY, lane(world, rng, EDGE + ENEMIES.splitter.amplitude));
    },
};

/**
 * Puts rocks, enemies and now and then a perk capsule into the world. What
 * comes depends on the stage: its altitude picks the waves and how many
 * rocks; its threat (see threat.js) how fast and thick they come. On the ground, guns and hangars
 * stand on the pads the terrain makes. A heart comes when the ship has been
 * hurt for a while. Waves only come while the world wants them (not with a
 * boss out, nor at the fork).
 */
export class Spawner {
    #rng;
    /** @type {{band: Object, threat: import('./threat.js').Threat}} */
    #stage;
    #clock = 0;
    #rockTimer = 0;
    #fieldTimer = SPAWN.fieldEvery;
    #waveTimer = SPAWN.firstWave;
    #capsuleTimer = CAPSULE.first;
    #heartTimer;
    /** the column of the last gun or hangar put on a pad */
    #lastGun = -Infinity;

    /**
     * @param {() => number} rng
     * @param {{band: Object, threat: import('./threat.js').Threat}} stage
     */
    constructor(rng, stage) {
        this.#rng = rng;
        this.#heartTimer = stage.threat.heartEvery;
        this.begin(stage);
    }

    /** A new stage: its waves from the start. */
    begin(stage) {
        this.#stage = stage;
        this.#clock = 0;
        this.#waveTimer = SPAWN.firstWave;
        this.#capsuleTimer = Math.min(CAPSULE.first, stage.band.capsuleEvery);
    }

    /** A few rocks already floating at the start, to grab right away. */
    prime(world) {
        for (let i = 0; i < SPAWN.primeRocks; i++) {
            const x = world.width * (0.45 + 0.5 * this.#rng());
            this.#rock(world, x, lane(world, this.#rng));
        }
    }

    /**
     * Seconds between two waves, this far into a stage.
     * @param {import('./threat.js').Threat} threat
     */
    static waveEvery({ waveCut, waveFloor }, time) {
        return Math.max(waveFloor, SPAWN.waveEvery - waveCut - time * SPAWN.waveSpeedUp);
    }

    /** The patterns of an altitude that may come this far into a stage. */
    static patternsAt(band, time) {
        return band.waves.filter((wave) => wave.from <= time);
    }

    step(dt, world) {
        this.#rocks(dt, world);
        this.#heart(dt, world);
        const ground = world.terrain.takePads();
        if (!world.wavesOn) return;
        this.#clock += dt;
        for (const pad of ground) this.#pad(world, pad);
        this.#waveTimer -= dt;
        if (this.#waveTimer <= 0) {
            this.#wave(world);
        }
        this.#capsuleTimer -= dt;
        if (this.#capsuleTimer <= 0) {
            this.#capsuleTimer += this.#stage.band.capsuleEvery;
            world.addCapsule(world.width + ENTRY, lane(world, this.#rng, EDGE + 10));
        }
    }

    /** A group of enemies; deep in SURVIVOR, now and then two at once. */
    #wave(world) {
        const { threat } = this.#stage;
        this.#waveTimer += Spawner.waveEvery(threat, this.#clock);
        PATTERNS[this.#pick()](world, this.#rng);
        if (threat.twin > 0 && this.#rng() < threat.twin) PATTERNS[this.#pick()](world, this.#rng);
    }

    #rocks(dt, world) {
        this.#rockTimer -= dt * this.#stage.band.rocks;
        if (this.#rockTimer <= 0) {
            this.#rockTimer += SPAWN.rockEvery;
            this.#rock(world, world.width + ENTRY, lane(world, this.#rng));
        }
        this.#fieldTimer -= dt;
        if (this.#fieldTimer <= 0) {
            this.#fieldTimer += SPAWN.fieldEvery;
            this.#field(world);
        }
    }

    /** The heart's clock runs only while a heart is missing. */
    #heart(dt, world) {
        if (world.ship.hull >= world.ship.maxHull) return;
        this.#heartTimer -= dt;
        if (this.#heartTimer > 0) return;
        this.#heartTimer = this.#stage.threat.heartEvery;
        world.addCapsule(world.width + ENTRY, lane(world, this.#rng, EDGE + 10), 'heart');
    }

    /** A gun or a hangar on a pad, or nothing: more often the deeper the run, never close to the last one. */
    #pad(world, pad) {
        const { guns, hangars } = this.#stage.threat;
        if (pad.column - this.#lastGun < GROUND.spacing) return;
        if (this.#rng() >= GROUND.gunChance + guns) return;
        this.#lastGun = pad.column;
        const kind = hangars && this.#rng() < GROUND.hangarShare ? 'hangar' : 'turret';
        const { base } = ENEMIES[kind];
        const y = pad.side === 'floor' ? pad.y - base : pad.y + base;
        world.addEnemy(kind, world.terrain.screenX(pad.column), y, { side: pad.side });
    }

    #rock(world, x, y) {
        const rng = this.#rng;
        world.addRock(x, y, -(38 + rng() * 30), (rng() - 0.5) * 16);
    }

    /** A cluster of rocks: a gift to fill the magnet. */
    #field(world) {
        const y = lane(world, this.#rng, EDGE + 16);
        for (let i = 0; i < SPAWN.fieldSize; i++) {
            const x = world.width + ENTRY + this.#rng() * 40;
            world.addRock(x, y + (this.#rng() - 0.5) * 32, -45, 0);
        }
    }

    #pick() {
        const open = Spawner.patternsAt(this.#stage.band, this.#clock);
        let roll = this.#rng() * open.reduce((sum, wave) => sum + wave.weight, 0);
        for (const wave of open) {
            roll -= wave.weight;
            if (roll < 0) return wave.pattern;
        }
        return open.at(-1).pattern;
    }
}
