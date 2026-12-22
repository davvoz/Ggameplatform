/** What each enemy is made of. Speeds in px/s, times in seconds. */
export const ENEMIES = {
    drone: { hp: 1, radius: 6, speed: 62, points: 10 },
    waver: { hp: 1, radius: 6, speed: 50, points: 15, amplitude: 26, frequency: 2.2 },
    /** its barrel turns on a mount at the front: pixels from the centre, and the barrel's length */
    gunner: { hp: 2, radius: 7, speed: 55, points: 25, hold: 0.8, reload: 1.7, stay: 7, mount: { x: -3, y: 0, length: 6 } },
    // a tank always leaves a perk capsule behind
    tank: { hp: 6, radius: 10, speed: 22, points: 60, drops: true },
    /**
     * Ground enemies stand on a pad of the terrain and scroll with it. `base`
     * is how far the centre stands off the surface; mount and hatch are as on
     * the floor, turned upside down on the ceiling. A gun only fires when
     * nothing solid lies between its muzzle and the ship.
     */
    turret: { hp: 3, radius: 6, speed: 0, points: 40, ground: true, base: 4, first: 1.1, reload: 2.6, mount: { x: 0, y: -2, length: 7 } },
    /** a bunker that lets a drone out of its hatch now and then */
    /** a plate of the nucleus's shield: it rides the ring round its owner and fires from its middle */
    plate: { hp: 4, radius: 6, speed: 0, points: 50, mount: { x: 0, y: 0, length: 4 } },
    hangar: { hp: 5, radius: 9, speed: 0, points: 60, ground: true, base: 6, first: 1.2, reload: 3.4, hatch: { x: -4, y: -6 } },
    // --- the second mission ---
    /**
     * A spiked mine that drifts in and creeps toward the ship's height. However
     * it goes, shot or rammed, it bursts into a ring of shots: shoot it from afar.
     */
    mine: { hp: 2, radius: 6, speed: 24, points: 30, seek: 9, burst: { shots: 8, reach: 7 } },
    /**
     * It flies in to its post near the right edge, aims along its line for
     * `warn` seconds (a red line shows where), then dashes straight across.
     */
    lancer: { hp: 2, radius: 6, speed: 70, points: 35, post: 0.88, warn: 1.1, dash: 300 },
    /** a jelly that drifts in waves and splits into mites when it dies */
    splitter: { hp: 3, radius: 9, speed: 30, points: 40, amplitude: 14, frequency: 1.4, splits: { kind: 'mite', count: 2, spread: 46 } },
    /** a splitter's young: small and quick, flung up and down, then straight on */
    mite: { hp: 1, radius: 4, speed: 78, points: 10, settle: 2.2 },
};

/** How the waves come. Which patterns, when and how often is up to each altitude (see Stages.js). */
export const SPAWN = {
    rockEvery: 0.5,
    fieldEvery: 10,
    fieldSize: 7,
    /** rocks already on screen at the start */
    primeRocks: 5,
    firstWave: 2.5,
    waveEvery: 3,
    waveEveryMin: 1,
    /** within a stage, the wave interval shrinks by this every second */
    waveSpeedUp: 0.02,
};
