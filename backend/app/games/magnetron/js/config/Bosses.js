/**
 * The bosses that end the stages, one for each altitude (see Stages.js),
 * tougher the deeper the run. Speeds in px/s, times in seconds.
 *
 * Parts (mount, eye, maws) are in pixels from the centre: shots and drones
 * leave from them, and the pictures put the guns, eyes and maws there.
 *
 * Each tests one side of the game: the warden's fans of shots are stopped
 * by the rocks in orbit, the hive floods the screen with drones to chain,
 * the ram charges along the ship's line and must be dodged, the bastion
 * shells the ship from the ground with two cannons. The nucleus, at the
 * core, asks for all of it in three phases (see Nucleus.js).
 *
 * The second mission's: the tempest turns spirals of shots to slip through,
 * sentries come in pairs and fire short bursts, the minelayer sows mines
 * that burst into rings when shot, and the forge, at the goal, does all of it
 * in turn with two sentries at its side. A boss left alone in its group
 * fights harder (see BOSS.enrage).
 */
export const BOSSES = {
    warden: {
        label: 'WARDEN', boss: true, drops: true, hp: 34, radius: 15, speed: 40, points: 400,
        attack: 'fan', every: 1.7, shots: 3, spread: 0.3,
        /**
         * three barrels on their own pivots under the eye, one for each shot
         * of a fan, lowest first: the first shot of a fan turns down
         */
        mounts: [{ x: -10, y: 9, length: 9 }, { x: -13, y: 4, length: 9 }, { x: -10, y: -1, length: 9 }],
        eye: { x: -3, y: -5 },
    },
    hive: {
        label: 'HIVE', boss: true, drops: true, hp: 40, radius: 15, speed: 40, points: 500,
        attack: 'brood', every: 3.4,
        /** a drone comes out of each maw; the middle one also spits */
        maws: [{ x: -10, y: -13 }, { x: -15, y: 0 }, { x: -10, y: 13 }],
        mount: { x: -15, y: 0, length: 0 },
    },
    /** a fortress that rides the ground in and stands on it; the ground stops under it */
    bastion: {
        label: 'BASTION', boss: true, drops: true, ground: true, hp: 44, radius: 16, speed: 0, points: 500, base: 14,
        attack: 'cannons', every: 1.5, spread: 0.22,
        /** every this many attacks, each cannon fires a fan of three */
        salvo: 3,
        /** two cannons on the roof, front and back */
        mounts: [{ x: -10, y: -8, length: 10 }, { x: 6, y: -11, length: 10 }],
    },
    ram: {
        label: 'RAM', boss: true, drops: true, hp: 36, radius: 14, speed: 40, points: 600,
        attack: 'charge', every: 3.2, warn: 0.9, dash: 260, back: 90, aim: 70,
    },
    /**
     * The heart of the core, held up by arcs to the roof and the floor. Its
     * shield is a ring of plates (enemies of their own, see Enemies.js)
     * turning round it with two gaps; past the first share of `phases` (or
     * with every plate gone) it throws them off and pulses rings of shots;
     * past the second it melts down: it sways, pulses faster and lets out
     * drones.
     */
    nucleus: {
        label: 'NUCLEUS', boss: true, drops: true, hp: 40, radius: 11, speed: 28, points: 2000,
        /** where it stands, share of the screen from the left, and its middle height */
        hold: 0.74, middle: 80,
        phases: [0.66, 0.33],
        /** seconds it stands still and glows between two phases */
        shift: 1.3,
        /** slots round the ring, the ones left open, the ring's radius and its turn in rad/s */
        shield: { slots: 8, open: [0, 4], ring: 22, spin: 0.75 },
        /** seconds between two shots of the plates nearest the ship, and how many plates fire */
        volley: { every: 1.3, plates: 2 },
        /**
         * a ring of shots with a gap of `gap` missing ones, and then more rings
         * turned a little, `echo` seconds apart, through the same gap: for the
         * pulse phase, then the meltdown
         */
        pulse: { shots: 20, gap: 3, every: [2.5, 1.9], rings: [2, 3], echo: 0.3 },
        /** an aimed shot from the eye in its middle between the rings, leaving at the rim of its core */
        eye: { every: 1.1, x: 0, y: 0, length: 12 },
        /** in the meltdown: drones out of its two vents, and how far and fast it sways */
        vents: [{ x: 0, y: -15 }, { x: 0, y: 15 }],
        brood: 2.7,
        sway: 30, swayFrequency: 1.1,
        /** px/s of the plates it throws off, out from the middle and to the left */
        fling: 45, drift: 30,
    },
    /** a storm cell with three vanes: it turns out spirals of shots from round its eye */
    tempest: {
        label: 'TEMPEST', boss: true, drops: true, hp: 40, radius: 14, speed: 40, points: 700,
        attack: 'spiral', every: 2.4,
        /** shots of a spiral, one every `gap` seconds from each arm, the arms turning `turn` rad a shot */
        spiral: { shots: 14, gap: 0.11, arms: 3, turn: 0.21, reach: 13 },
    },
    /** a gun pod that comes in pairs, one high and one low: short aimed bursts */
    sentry: {
        label: 'SENTRY', boss: true, drops: true, hp: 22, radius: 11, speed: 50, points: 400,
        attack: 'burst', every: 2.1,
        burst: { shots: 3, gap: 0.16 },
        mount: { x: -6, y: 0, length: 8 },
    },
    /** a slow freighter that sows mines out of its bay, and covers them with a fan now and then */
    minelayer: {
        label: 'MINELAYER', boss: true, drops: true, hp: 46, radius: 15, speed: 36, points: 700,
        attack: 'lay', every: 2.5,
        /** mines out of the bay, `spread` px apart up and down */
        mines: 2, spread: 18, bay: { x: -14, y: 0 },
        /** every this many attacks, also a fan of three from its gun */
        fanEvery: 2, fan: 0.28,
        mount: { x: -8, y: -10, length: 8 },
    },
    /**
     * The heart of the swarm's foundry, at the goal of the second mission: it
     * fires a spiral, sows mines, then a wide fan, over and over.
     */
    forge: {
        label: 'THE FORGE', boss: true, drops: true, hp: 74, radius: 18, speed: 30, points: 3000,
        attack: 'forge', every: 2.1,
        spiral: { shots: 18, gap: 0.09, arms: 4, turn: 0.19, reach: 16 },
        mines: 3, spread: 22, bay: { x: -16, y: 0 },
        fan: 0.2, shots: 5,
        mount: { x: -15, y: 0, length: 9 },
    },
};

export const BOSS = {
    /** share of the screen where a boss stands, from the left */
    hold: 0.75,
    /** where it sways around, below the middle to keep clear of the score and sector; how far and how fast */
    swayMiddle: 86,
    sway: 38,
    swayFrequency: 0.8,
    /**
     * Where each boss of a group fights, by how many come together: share of
     * the screen from the left, the height it sways round, how far, and its
     * sway's phase. The main boss comes first.
     */
    lanes: [
        [{ hold: 0.75, middle: 86, sway: 38, phase: 0 }],
        [{ hold: 0.76, middle: 60, sway: 14, phase: 0 }, { hold: 0.76, middle: 118, sway: 14, phase: Math.PI }],
        [
            { hold: 0.8, middle: 86, sway: 22, phase: 0 },
            { hold: 0.58, middle: 48, sway: 8, phase: 0 },
            { hold: 0.58, middle: 124, sway: 8, phase: Math.PI },
        ],
    ],
    /** a boss left alone in its group attacks this much more often */
    enrage: 1.5,
    /** px/s it moves up and down to follow its sway */
    climb: 70,
    /** each stage deeper, more hit points, by this share of the first */
    hpPerLevel: 0.22,
    /** each stage deeper, its attacks come sooner by this share */
    pacePerLevel: 0.08,
    /** a nova hurts a boss this much instead of killing it */
    novaDamage: 8,
    /** seconds between the boss going down and the stage clear: the blasts, then its name goes down */
    outro: 2.4,
    /** the same for the last boss, whose end is bigger: then the run is won */
    finale: 2.6,
    /** seconds the stage clear and its rewards show before the talents come up */
    cleared: 2.4,
};
