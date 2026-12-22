import { weekLeft } from './week.js';

const MAX_NAME = 10;

/** This week's ranking of SURVIVOR, as last seen. */
export class WeeklyTop {
    /** @type {import('../platform/RankingServer.js').Ranking | null} */
    ranking = null;
    /** whether nobody answered the last time */
    offline = false;
    #server;
    #now;

    /** @param {import('../platform/RankingServer.js').RankingServer} server */
    constructor(server, now = () => Date.now()) {
        this.#server = server;
        this.#now = now;
    }

    get leader() {
        return this.ranking?.entries[0] ?? null;
    }

    /** The first and the score to beat, when known. */
    get leaderLine() {
        return this.leader && `1. ${this.leader.name.toUpperCase().slice(0, MAX_NAME)} ${this.leader.score}`;
    }

    get endLine() {
        return `ENDS IN ${weekLeft(this.#now())}`;
    }

    /** Asks again; until the answer comes, and without one, the last seen stays. */
    async refresh() {
        const ranking = await this.#server.load();
        this.offline = ranking === null;
        this.ranking = ranking ?? this.ranking;
    }
}
