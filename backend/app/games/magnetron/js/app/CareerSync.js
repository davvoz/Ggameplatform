/**
 * Keeps the missions on the server. The game never waits for it: a mission
 * won opens the next at once, and every save sends them all, so one that
 * fails is made good by the next. Without a server they last for the visit.
 */
export class CareerSync {
    #server;
    #career;
    #queue = Promise.resolve();

    /** @param {import('../platform/MissionsServer.js').MissionsServer} server @param {import('../sim/Career.js').Career} career */
    constructor(server, career) {
        this.#server = server;
        this.#career = career;
    }

    /** Brings what was won on other visits; what was won while waiting is sent. */
    async load() {
        const missions = await this.#server.load();
        if (!missions) return;
        if (this.#career.merge(missions)) await this.save();
    }

    /** One save after the other, or an old one could arrive last. */
    save() {
        this.#queue = this.#queue.then(() => this.#server.save(this.#career.missions));
        return this.#queue;
    }
}
