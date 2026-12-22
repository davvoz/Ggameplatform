import { OPTIONS } from '../config/Options.js';

const KEY = 'magnetron.settings.v1';

/** The storage of the page, or none where the browser refuses it (private modes, sandboxed frames). */
function pageStorage() {
    try {
        return globalThis.localStorage ?? null;
    } catch {
        return null;
    }
}

/**
 * The player's options (see OPTIONS), kept on this device. Nothing else is
 * kept here: progress belongs to the backend. A storage that fails or holds
 * nonsense leaves the starting choices.
 */
export class Settings {
    #storage;
    /** @type {Record<string, number>} the index of the choice of each option */
    #chosen;
    #listeners = [];

    /** @param {Storage | null} [storage] */
    constructor(storage = pageStorage()) {
        this.#storage = storage;
        this.#chosen = Object.fromEntries(OPTIONS.map(({ id, start }) => [id, start]));
        this.#load();
    }

    static #option(id) {
        const option = OPTIONS.find((each) => each.id === id);
        if (!option) throw new Error(`no option ${id}`);
        return option;
    }

    index(id) {
        return this.#chosen[id];
    }

    value(id) {
        return Settings.#option(id).values[this.#chosen[id]];
    }

    name(id) {
        return Settings.#option(id).names[this.#chosen[id]];
    }

    /** Sets an option to one of its choices; out of range is clamped. */
    set(id, index) {
        const { values } = Settings.#option(id);
        this.#chosen[id] = Math.max(0, Math.min(values.length - 1, Math.round(index)));
        this.#save();
        for (const listener of this.#listeners) listener(this);
    }

    /** The next choice, or the one before; past either end it goes round. */
    step(id, by = 1) {
        const count = Settings.#option(id).values.length;
        this.set(id, (((this.#chosen[id] + by) % count) + count) % count);
    }

    /** Calls `listener` now and on every change. */
    watch(listener) {
        this.#listeners.push(listener);
        listener(this);
    }

    #load() {
        let saved;
        try {
            saved = JSON.parse(this.#storage?.getItem(KEY) ?? 'null');
        } catch {
            return;
        }
        if (!saved || typeof saved !== 'object') return;
        for (const { id, values } of OPTIONS) {
            const index = saved[id];
            if (Number.isInteger(index) && index >= 0 && index < values.length) this.#chosen[id] = index;
        }
    }

    #save() {
        try {
            this.#storage?.setItem(KEY, JSON.stringify(this.#chosen));
        } catch {
            // a full or refused storage only means the choice is not kept
        }
    }
}
