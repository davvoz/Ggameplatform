/**
 * The altitudes a stage can be flown at: each mission (see MISSIONS) has
 * four, from the highest down, and each sector of its map is flown at one of
 * them and ends with its boss (or bosses, together, for a list).
 *
 * Lower is harder and pays more talent points; higher has more to shoot and
 * more perks. Times in seconds.
 */
export const BANDS = [
    {
        id: 'space', short: 'SPACE', label: 'DEEP SPACE', sky: 0, danger: 2, boss: 'warden',
        terrain: { floor: false, ceiling: false },
        reward: { talents: 1, heal: 0, perks: true },
        /** seconds between two perk capsules in this stage */
        capsuleEvery: 11,
        rocks: 1,
        waves: [
            { pattern: 'column', from: 0, weight: 2 },
            { pattern: 'snake', from: 0, weight: 3 },
            { pattern: 'gunner', from: 5, weight: 3 },
            { pattern: 'tank', from: 10, weight: 2 },
        ],
    },
    {
        id: 'belt', short: 'BELT', label: 'ASTEROID BELT', sky: 1, danger: 1, boss: 'hive',
        terrain: { floor: false, ceiling: false },
        reward: { talents: 1, heal: 1, perks: false },
        capsuleEvery: 22,
        rocks: 1.6,
        waves: [
            { pattern: 'single', from: 0, weight: 2 },
            { pattern: 'column', from: 0, weight: 3 },
            { pattern: 'snake', from: 10, weight: 2 },
            { pattern: 'gunner', from: 18, weight: 1 },
        ],
    },
    {
        id: 'surface', short: 'SURFACE', label: 'SURFACE', sky: 2, danger: 2, boss: 'bastion',
        terrain: { floor: true, ceiling: false, hazard: 0.3 },
        reward: { talents: 2, heal: 0, perks: false },
        capsuleEvery: 22,
        rocks: 1.2,
        waves: [
            { pattern: 'single', from: 0, weight: 2 },
            { pattern: 'column', from: 4, weight: 2 },
            { pattern: 'snake', from: 10, weight: 2 },
            { pattern: 'gunner', from: 16, weight: 1 },
        ],
    },
    {
        id: 'caverns', short: 'CAVERNS', label: 'CAVERNS', sky: 3, danger: 3, boss: 'ram',
        terrain: { floor: true, ceiling: true, hazard: 0.35 },
        reward: { talents: 3, heal: 0, perks: false },
        capsuleEvery: 22,
        rocks: 1.2,
        waves: [
            { pattern: 'single', from: 0, weight: 3 },
            { pattern: 'snake', from: 6, weight: 2 },
        ],
    },
    // --- the second mission: out past the core, to the forge of the swarm ---
    {
        id: 'nebula', short: 'NEBULA', label: 'STORM NEBULA', sky: 4, danger: 2, boss: 'tempest',
        terrain: { floor: false, ceiling: false },
        reward: { talents: 1, heal: 0, perks: true },
        capsuleEvery: 12,
        rocks: 1,
        waves: [
            { pattern: 'snake', from: 0, weight: 2 },
            { pattern: 'lancers', from: 0, weight: 3 },
            { pattern: 'splitter', from: 6, weight: 2 },
            { pattern: 'gunner', from: 12, weight: 2 },
        ],
    },
    {
        id: 'wrecks', short: 'WRECKS', label: 'SHIP GRAVEYARD', sky: 5, danger: 1, boss: ['sentry', 'sentry'],
        terrain: { floor: false, ceiling: false },
        reward: { talents: 1, heal: 1, perks: false },
        capsuleEvery: 22,
        rocks: 1.8,
        waves: [
            { pattern: 'column', from: 0, weight: 2 },
            { pattern: 'mines', from: 0, weight: 3 },
            { pattern: 'splitter', from: 8, weight: 2 },
            { pattern: 'lancers', from: 16, weight: 1 },
        ],
    },
    {
        id: 'magma', short: 'MAGMA', label: 'MAGMA FIELDS', sky: 6, danger: 2, boss: 'minelayer',
        terrain: { floor: true, ceiling: false, hazard: 0.35 },
        reward: { talents: 2, heal: 0, perks: false },
        capsuleEvery: 22,
        rocks: 1.3,
        waves: [
            { pattern: 'single', from: 0, weight: 2 },
            { pattern: 'mines', from: 0, weight: 2 },
            { pattern: 'lancers', from: 8, weight: 2 },
            { pattern: 'splitter', from: 14, weight: 1 },
        ],
    },
    {
        id: 'foundry', short: 'FOUNDRY', label: 'FOUNDRY', sky: 7, danger: 3, boss: ['minelayer', 'sentry'],
        terrain: { floor: true, ceiling: true, hazard: 0.4 },
        reward: { talents: 3, heal: 0, perks: false },
        capsuleEvery: 22,
        rocks: 1.3,
        waves: [
            { pattern: 'single', from: 0, weight: 2 },
            { pattern: 'lancers', from: 4, weight: 2 },
            { pattern: 'mines', from: 8, weight: 1 },
        ],
    },
];

export const ROUTE = {
    /** seconds of waves before the boss of a stage comes */
    stageTime: 32,
    /** seconds the ship blinks, safe, when a new stage begins */
    guard: 1.2,
};

/** How each stage is harder than the one before it. */
export const DEPTH = {
    /** enemies are faster by this share each stage */
    pace: 0.1,
    /** seconds taken off the gap between two waves each stage */
    waves: 0.28,
    /** each stage, ground guns are more likely to stand on a free pad */
    guns: 0.05,
};

/**
 * The fork at the end of a stage: a wedge of rock that splits the way in
 * two, flying in from the right. Where the ship is when its tip passes is
 * the way it takes.
 */
export const FORK = {
    /** px/s it comes in at */
    speed: 48,
    /** how far off the right edge it starts */
    ahead: 24,
    length: 120,
    /** half its height, where it is fullest */
    half: 12,
    /** how fast it widens from its tip, px of half height per px of length */
    flare: 0.35,
    /** where it splits the screen */
    y: 80,
};
