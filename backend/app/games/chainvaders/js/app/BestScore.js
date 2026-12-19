const KEY = 'chainvaders.best';

/** The record, kept on this device too: it shows at once and without a server. */
export class BestScore {
    value = read();

    /** @returns {boolean} true when the score is a new record */
    submit(score) {
        if (score <= this.value) return false;
        this.value = score;
        try {
            globalThis.localStorage.setItem(KEY, String(score));
        } catch {
            // private browsing: the record lasts for this visit
        }
        return true;
    }
}

function read() {
    try {
        return Number(globalThis.localStorage.getItem(KEY)) || 0;
    } catch {
        return 0;
    }
}
