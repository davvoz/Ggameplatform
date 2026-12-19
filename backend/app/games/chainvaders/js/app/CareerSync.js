/**
 * Keeps the career on the server. The game never waits for it: stars count at
 * once, and every save sends them all, so one that fails is made good by the
 * next. Without a server they last for the visit.
 */
export class CareerSync {
    #server;
    #career;
    #queue = Promise.resolve();

    /** @param {import('../platform/LevelsServer.js').LevelsServer} server @param {import('../sim/Career.js').Career} career */
    constructor(server, career) {
        this.#server = server;
        this.#career = career;
    }

    /** Bring the stars won on other visits; the ones won while waiting are sent. */
    async load() {
        const stars = await this.#server.load();
        if (!stars) return;
        const isNews = Object.entries(this.#career.stars).some(([key, count]) => count > (stars[key] ?? 0));
        this.#career.merge(stars);
        if (isNews) await this.save();
    }

    /** One save after the other, or an old one could arrive last. */
    save() {
        this.#queue = this.#queue.then(() => this.#server.save(this.#career.stars));
        return this.#queue;
    }
}
