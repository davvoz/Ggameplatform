/**
 * A train as level geometry. The cars stand still in the world and Nonna runs
 * along their roofs from the last car to the engine; the speed is in the
 * scenery, which the renderer rushes past.
 *
 * Coaches are walked on their roofs. A flat wagon is lower: its deck is a pit
 * between two coaches, with solid car ends at both sides (jump out of it;
 * soldiers hop out), and the containers it carries are platforms.
 */

/** Roof of the cars: the street of a train mission. */
export const ROOF = 150;
/** Deck of a flat wagon. */
export const DECK = 176;
/** Couplings between cars. */
const GAP = 12;

/**
 * @param {number} x0 where the last car starts
 * @param {[string, number][]} list kind and length of each car, back to front
 * @returns {{cars: {kind: string, x: number, w: number}[], ground: number[][], walls: {x: number, y: number, w: number, h: number, climb: boolean, only: number}[]}}
 */
export function train(x0, list) {
    const cars = [];
    let x = x0;
    for (const [kind, w] of list) {
        cars.push({ kind, x, w });
        x += w + GAP;
    }
    const ground = [[x0 - 400, ROOF]];
    const walls = [];
    for (const car of cars) {
        if (car.kind !== 'flat') continue;
        // the pit runs from the end of the car behind to the start of the one ahead
        const lo = car.x - GAP;
        const hi = car.x + car.w + GAP;
        ground.push([lo, ROOF], [lo + 1, DECK], [hi - 1, DECK], [hi, ROOF]);
        // one-way: they keep bodies in the pit, never push back one walking off a roof into it
        walls.push(
            { x: lo - 3, y: ROOF, w: 4, h: DECK - ROOF, climb: true, only: -1 },
            { x: hi - 1, y: ROOF, w: 4, h: DECK - ROOF, climb: true, only: 1 },
        );
    }
    ground.push([x + 400, ROOF]);
    return { cars, ground, walls };
}
