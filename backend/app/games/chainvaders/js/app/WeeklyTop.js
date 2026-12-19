import { weekLeft } from './week.js';

const MAX_NAME = 9;

/** This week's ranking, as last seen. */
export class WeeklyTop {
    /** @type {import('../platform/RankingServer.js').Ranking | null} */
    ranking = null;
    /** the last time nobody answered */
    offline = false;
    #server;

    /** @param {import('../platform/RankingServer.js').RankingServer} server */
    constructor(server) {
        this.#server = server;
    }

    get leader() {
        return this.ranking?.entries[0] ?? null;
    }

    /** The first and the score to beat, when known. */
    get leaderLine() {
        return this.leader && `1. ${this.leader.name.toUpperCase().slice(0, MAX_NAME)} ${this.leader.score}`;
    }

    get endLine() {
        return `ENDS IN ${weekLeft(Date.now())}`;
    }

    get prizeLine() {
        return this.ranking && `TOP ${this.ranking.paid} WIN`;
    }

    /** Ask again; until the answer comes, and without one, the last seen stays. */
    async refresh() {
        const ranking = await this.#server.load();
        this.offline = ranking === null;
        this.ranking = ranking ?? this.ranking;
    }
}
