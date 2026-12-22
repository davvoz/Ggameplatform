const DIRECTIONS = {
    left: [-1, 0],
    right: [1, 0],
    up: [0, -1],
    down: [0, 1],
};

/** The arrow keys held right now, as one direction of length 1 (or 0). */
export class KeyPad {
    #held = new Set();

    /** @returns {boolean} whether the action is a direction */
    static isDirection(action) {
        return action in DIRECTIONS;
    }

    press(action) {
        if (KeyPad.isDirection(action)) this.#held.add(action);
    }

    lift(action) {
        this.#held.delete(action);
    }

    get moving() {
        return this.#held.size > 0;
    }

    /** Opposite keys cancel out; diagonals are as fast as straight lines. */
    get direction() {
        let x = 0;
        let y = 0;
        for (const action of this.#held) {
            x += DIRECTIONS[action][0];
            y += DIRECTIONS[action][1];
        }
        const length = Math.hypot(x, y);
        return length === 0 ? { x: 0, y: 0 } : { x: x / length, y: y / length };
    }
}
