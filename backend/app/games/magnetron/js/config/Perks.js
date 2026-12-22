/**
 * What a perk capsule can hold. Timed perks last `duration` seconds and work
 * on what happens while they last; the others act at once.
 */
export const PERKS = {
    pierce: { label: 'PIERCE', duration: 8, weight: 3 },
    triple: { label: 'TRIPLE', duration: 8, weight: 3 },
    homing: { label: 'HOMING', duration: 8, weight: 3 },
    magnet: { label: 'MEGA MAGNET', duration: 10, weight: 2 },
    slow: { label: 'SLOW-MO', duration: 6, weight: 2 },
    shield: { label: 'SHIELD', weight: 2 },
    nova: { label: 'NOVA', weight: 1 },
};

/** How strong each perk is. */
export const PERK_POWER = {
    /** px/s up and down added to the side rocks of a triple volley */
    tripleSpread: 75,
    /** how fast a homing rock turns, px/s per second */
    homingTurn: 900,
    homingMaxVy: 220,
    magnetRange: 1.7,
    magnetPull: 1.6,
    /** share of the speed left to enemies and their shots */
    slow: 0.45,
};
