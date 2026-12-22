/**
 * One finger on the glass, flying the ship from afar: the ship moves by how
 * far the finger slides, times a gain, so the thumb can rest in a corner and
 * never hide the ship or what comes at it.
 *
 * When the ship meets an edge the finger is taken up there on that axis:
 * coming back, the ship answers at once, with no dead slide to undo first.
 */
export class Grip {
    #finger;
    #anchor;

    /**
     * @param {{x: number, y: number}} finger where the finger came down
     * @param {{x: number, y: number}} anchor where the ship was aiming then
     */
    constructor(finger, anchor) {
        this.#finger = { x: finger.x, y: finger.y };
        this.#anchor = { x: anchor.x, y: anchor.y };
    }

    /**
     * The finger is at point: aims the ship.
     * @param {{x: number, y: number}} point
     * @param {number} gain ship pixels for a finger pixel
     * @param {(aim: {x: number, y: number}) => {x: number, y: number}} steer takes the aim, gives back where the ship really aims
     */
    follow(point, gain, steer) {
        const aim = {
            x: this.#anchor.x + (point.x - this.#finger.x) * gain,
            y: this.#anchor.y + (point.y - this.#finger.y) * gain,
        };
        const got = steer(aim);
        for (const axis of ['x', 'y']) {
            if (got[axis] === aim[axis]) continue;
            this.#anchor[axis] = got[axis];
            this.#finger[axis] = point[axis];
        }
    }
}
