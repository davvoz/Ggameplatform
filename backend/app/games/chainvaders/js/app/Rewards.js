const LIFE = 200;

/** XP and levels won, shown one at a time. They wait while nobody is there to read them. */
export class Rewards {
    #queue = [];
    #age = 0;

    /** @param {string[]} lines */
    add(lines) {
        this.#queue.push(lines);
    }

    /** @returns {{lines: string[], age: number} | null} */
    get current() {
        return this.#queue.length > 0 ? { lines: this.#queue[0], age: this.#age } : null;
    }

    tick() {
        if (this.#queue.length === 0 || ++this.#age < LIFE) return;
        this.#queue.shift();
        this.#age = 0;
    }
}
