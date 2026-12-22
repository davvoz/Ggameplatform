/** The best SURVIVOR score of the player: the platform keeps it, the game knows it at once. */
export class Best {
    score = 0;

    /** What the platform kept, from other visits. */
    known(score) {
        this.score = Math.max(this.score, Number(score) || 0);
    }

    /** @returns {{best: number, isNew: boolean}} */
    record(score) {
        const isNew = score > this.score;
        if (isNew) this.score = score;
        return { best: this.score, isNew };
    }
}
