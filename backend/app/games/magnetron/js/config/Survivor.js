/**
 * SURVIVOR, the endless run of the weekly ranking. There is no map: it flies
 * the worlds of the missions (see MISSIONS) one after the other, round and
 * round, CHECKPOINT.every stages in each. At the end of every stage the fork
 * takes the ship a row up or down the world's altitudes; the row is kept
 * from one world to the next. A world added to MISSIONS joins by itself.
 *
 * Talent points are won by every stage, as in the missions, but they can be
 * spent only at a checkpoint: the last stage of each world.
 */
export const CHECKPOINT = {
    /** stages flown in each world; the last one ends at the checkpoint */
    every: 3,
};

/**
 * How SURVIVOR gets harder, stage after stage, so that a good run ends in
 * 10 to 15 minutes and only a great one goes past 20. Each line grows by
 * `per` each stage from stage `from` (0 the first), up to `max`. The talent
 * tree is all learned by stage 12 or so: from there the run must keep
 * pressing on its own.
 */
export const THREAT = {
    /** enemies faster: twice as fast by stage 17, at most 2.2 times */
    pace: { per: 0.06, max: 1.2 },
    /** seconds off the gap between waves: as thick as the missions' thickest by stage 9 */
    waves: { per: 0.25 },
    /** then the shortest gap goes on shrinking, from 1 s to 0.55 s by stage 24 */
    crowd: { per: 0.03, from: 8, max: 0.45 },
    /** from stage 10 a wave may bring a second group with it: one in two by stage 17, every one by stage 24 */
    twin: { per: 0.07, from: 9, max: 1 },
    /** the enemies' guns reload quicker: twice as quick by stage 17, at most three and a half times */
    fire: { per: 0.08, from: 4, max: 2.5 },
    /** an extra hit point on every enemy at stage 16, two at stage 21, three at stage 26 */
    armor: { per: 0.2, from: 10 },
    /** more guns on the pads */
    guns: { per: 0.04, max: 0.4 },
    /** bosses hit sooner much more than they last longer */
    boss: { hp: { per: 0.07 }, pace: { per: 0.1, max: 2 } },
    /** a missing heart comes later and later: twice as late at stage 11, at most four times */
    heart: { per: 0.1, max: 3 },
    heal: {
        /** hearts mended at a checkpoint, in the first lap of the worlds only */
        checkpoint: 1,
        checkpointLaps: 1,
        /** the stages that mend a heart stop doing it after the second lap */
        bandLaps: 2,
    },
};

/** From the second lap of the worlds a lone flying boss comes with an escort. */
export const ESCORT = {
    fromLap: 1,
    boss: 'sentry',
    joins: ['warden', 'hive', 'tempest', 'minelayer'],
};
