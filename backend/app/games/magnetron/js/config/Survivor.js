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
    /** hearts mended at a checkpoint */
    heal: 1,
};
