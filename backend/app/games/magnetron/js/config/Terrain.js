import { VIEW_H } from './Tuning.js';

/**
 * The ground and the roof of the low stages. Heights are the y of the
 * surface: the floor's top, the ceiling's underside. Lengths in pixels.
 */
export const TERRAIN = {
    /** px/s the ground scrolls by */
    speed: 40,
    /** how far past the right edge the ground is already made */
    ahead: 96,
    /** where the floor's top may be, highest and lowest */
    floor: { high: 104, low: 146 },
    ceiling: { high: 12, low: 50 },
    /** the least open height between floor and ceiling */
    gap: 70,
    /** where floor and ceiling sit while a boss fights, and at the fork: flat and wide */
    calm: { floor: 146, ceiling: 12 },
    /** a surface that is not there sits off screen */
    none: { floor: VIEW_H + 24, ceiling: -24 },
    /** how long a flat stretch is */
    flat: [16, 44],
    /** a slope climbs or falls this many px for each px it runs, at most */
    slope: 0.8,
    /** how fast a surface comes in or goes, px per px */
    rise: 2,
    /** a flat stretch at least this long is a pad, where a ground gun may stand */
    pad: 20,
    /**
     * Spikes: glowing crystal teeth on some stretches, the only ground that
     * hurts; bare rock only pushes the ship back. Each altitude says what
     * share of its stretches grow them (`hazard` in Stages.js); pads never do,
     * nor stretches shorter than `least`. The teeth are part of the heights,
     * one tooth every `period` columns, at most `height` px tall.
     */
    spikes: { least: 12, height: 5, period: 6 },
    /** pixels of terrain kept behind the left edge */
    behind: 32,
};

/**
 * Guns and hangars that stand on the pads of the terrain. Mount and hatch are
 * pixels from the centre, as for a floor gun: on the ceiling they are turned
 * upside down. `base` is how far the centre stands off the surface.
 */
export const GROUND = {
    /** share of the pads that get something, at the first stage */
    gunChance: 0.24,
    /** fewest columns between two of them, floor and ceiling alike, so they never crowd */
    spacing: 130,
    /** share of those that are hangars, not guns */
    hangarShare: 0.3,
};
