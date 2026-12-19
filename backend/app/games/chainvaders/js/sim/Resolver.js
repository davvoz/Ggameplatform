import { MATCH, POP_TICKS, SETTLE_TICKS, blastPoints } from '../config/Tuning.js';
import { Kind } from './Alien.js';
import { Ev } from './Events.js';
import { isBomb } from './Grid.js';

/**
 * Explosions: finds the groups, burns them, pulls up what is left and looks
 * again. Every round that follows from another one is a link of the chain.
 */
export class Resolver {
    #grid;
    #emit;
    #combo;
    #settle = 0;
    #burning = 0;
    chain = 0;
    bestChain = 0;
    kills = 0;
    score = 0;

    /**
     * @param {import('./Grid.js').Grid} grid
     * @param {(event: Object) => void} emit
     * @param {import('./Combo.js').Combo} combo
     */
    constructor(grid, emit, combo) {
        this.#grid = grid;
        this.#emit = emit;
        this.#combo = combo;
    }

    /** True while something is exploding or moving up. */
    get busy() {
        return this.#burning > 0 || this.#settle > 0;
    }

    /** A shot has just reached the formation: its lowest alien is at this spot. */
    landed(spot) {
        if (isBomb(spot.alien)) this.#ignite([spot]);
        else this.#igniteGroups();
        if (!this.busy) this.chain = 0;
    }

    step() {
        if (this.#burning > 0) this.#burn();
        if (this.#settle > 0 && --this.#settle === 0) {
            this.#igniteGroups();
            if (!this.busy) this.chain = 0;
        }
    }

    #burn() {
        const burst = [];
        for (const spot of this.#grid.spots) {
            if (spot.alien.pop > 0 && --spot.alien.pop === 0) burst.push(spot);
        }
        if (burst.length === 0) return;
        this.#burning -= burst.length;
        this.kills += burst.length;
        this.#grid.remove(new Set(burst.map(({ alien }) => alien.id)));
        this.#settle = SETTLE_TICKS;
        this.#emit({ type: Ev.BURST, spots: burst, chain: this.chain });
    }

    #igniteGroups() {
        const groups = this.#grid.groups(MATCH);
        if (groups.length > 0) this.#ignite(groups.flat());
    }

    /** Set some aliens on fire, with the bombs and the armour around them. */
    #ignite(seeds) {
        const queue = [...seeds];
        const spots = [];
        for (const spot of queue) {
            if (spot.alien.pop > 0) continue;
            spot.alien.pop = POP_TICKS;
            spots.push(spot);
            if (isBomb(spot.alien)) queue.push(...this.#grid.square(spot));
            else queue.push(...this.#grid.neighbours(spot).filter(({ alien }) => isBomb(alien)));
        }
        if (spots.length === 0) return;
        this.#crackAround(spots);
        this.#burning += spots.length;
        this.chain++;
        this.bestChain = Math.max(this.bestChain, this.chain);
        const tierUp = this.#combo.hit();
        const { count, tier, multiplier } = this.#combo;
        const points = blastPoints(spots.length, this.chain) * multiplier;
        this.score += points;
        const bomb = spots.some(({ alien }) => isBomb(alien));
        this.#emit({ type: Ev.MATCH, spots, points, chain: this.chain, bomb, combo: count, tier, tierUp });
    }

    #crackAround(spots) {
        for (const near of spots.flatMap((spot) => this.#grid.neighbours(spot))) {
            if (near.alien.kind !== Kind.ARMOR || near.alien.pop > 0) continue;
            near.alien.kind = Kind.NORMAL;
            this.#emit({ type: Ev.CRACK, spot: near });
        }
    }
}
