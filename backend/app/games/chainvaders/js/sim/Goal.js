import { Kind } from './Alien.js';
import { Ev } from './Events.js';
import { isRocket } from './Grid.js';

/** How a player calls the species, in their order. */
const NAMES = ['REDS', 'BLUES', 'GREENS', 'YELLOWS', 'PURPLES'];

const isBomb = ({ alien }) => alien.kind === Kind.BOMB;
const isArmor = ({ alien }) => alien.kind === Kind.ARMOR;
const hasRocket = ({ alien }) => isRocket(alien);
const isOf = (species) => ({ alien }) => species === undefined || (alien.species === species && alien.kind !== Kind.BOMB);

/** Every alien there is, also on the ship and in the air. */
const everyone = ({ grid, held, shots }) => [...grid.cols.flat(), ...held, ...shots.flatMap(({ aliens }) => aliens)];

/**
 * The things a level can ask. `gain` says how much of it an event is worth;
 * what is measured on the fight instead of counted has a `left`.
 *
 * @typedef {Object} Task
 * @property {string} kind one of the keys below
 * @property {number} [count] how many
 * @property {number} [species] only aliens of this species
 * @property {number} [size] links of a chain, or how many go off or break together
 */
const KINDS = {
    kills: {
        text: ({ count, species }) => `${count} ${NAMES[species] ?? 'ALIENS'}`,
        verb: 'BLAST ',
        label: () => 'ALIENS',
        gain: ({ species }, event) => (event.type === Ev.BURST ? event.spots.filter(isOf(species)).length : 0),
    },
    chains: {
        text: ({ count, size }) => (count === 1 ? 'A CHAIN' : `${count} CHAINS`) + (size ? ` X${size}` : ''),
        verb: 'MAKE ',
        label: ({ size }) => (size ? `CHAIN X${size}` : 'CHAINS'),
        gain: ({ size = 2 }, event) => Number(event.type === Ev.MATCH && event.chain === size),
    },
    bombs: {
        text: ({ count }) => `${count} BOMBS`,
        verb: 'SET OFF ',
        label: () => 'BOMBS',
        kind: Kind.BOMB,
        gain: (_, event) => (event.type === Ev.BURST ? event.spots.filter(isBomb).length : 0),
    },
    booms: {
        text: ({ count, size }) => `${size} BOMBS AT ONCE, X${count}`,
        verb: '',
        label: ({ size }) => `${size} AT ONCE`,
        gain: ({ size }, event) => Number(event.type === Ev.MATCH && event.spots.filter(isBomb).length >= size),
    },
    groups: {
        text: ({ count, size }) => `${size} AT ONCE, X${count}`,
        verb: 'BLAST ',
        label: ({ size }) => `${size} AT ONCE`,
        gain: ({ size }, event) => Number(event.type === Ev.MATCH && event.spots.length >= size),
    },
    // a bomb burns an armour with what is inside: it is broken all the same
    cracks: {
        text: ({ count }) => `${count} ARMOURS`,
        verb: 'BREAK ',
        label: () => 'ARMOURS',
        kind: Kind.ARMOR,
        gain: (_, event) => {
            if (event.type === Ev.BURST) return event.spots.filter(isArmor).length;
            return Number(event.type === Ev.CRACK);
        },
    },
    smashes: {
        text: ({ count, size }) => `${size} AT ONCE, X${count}`,
        verb: 'BREAK ',
        label: ({ size }) => `${size} AT ONCE`,
        gain: ({ size }, event) => Number(event.type === Ev.MATCH && event.cracks + event.spots.filter(isArmor).length >= size),
    },
    iron: {
        text: () => 'ALL THE IRON',
        verb: 'BREAK ',
        label: () => 'ARMOURS',
        left: (_, sim) => sim.grid.spots.filter(isArmor).length,
    },
    rockets: {
        text: ({ count }) => `${count} ROCKETS`,
        verb: 'LAUNCH ',
        label: () => 'ROCKETS',
        kind: Kind.ROCKET,
        gain: (_, event) => (event.type === Ev.BURST ? event.spots.filter(hasRocket).length : 0),
    },
    volleys: {
        text: ({ count, size }) => `${size} ROCKETS AT ONCE, X${count}`,
        verb: '',
        label: ({ size }) => `${size} AT ONCE`,
        gain: ({ size }, event) => Number(event.type === Ev.MATCH && event.spots.filter(hasRocket).length >= size),
    },
    liftoff: {
        text: () => 'ALL ROCKETS',
        verb: 'LAUNCH ',
        label: () => 'ROCKETS',
        left: (_, sim) => everyone(sim).filter(isRocket).length,
    },
    combo: {
        text: ({ count }) => `A COMBO OF ${count}`,
        verb: 'MAKE ',
        label: () => 'COMBO',
        left: ({ count }, sim) => (sim.combo.best >= count ? 0 : count - sim.combo.count),
    },
    rows: {
        text: ({ count }) => `${count} ROWS`,
        verb: 'SURVIVE ',
        label: () => 'ROWS',
        gain: (_, event) => Number(event.type === Ev.ROW),
    },
    clear: {
        text: () => 'THEM ALL',
        verb: 'BLAST ',
        label: () => 'ALIENS',
        left: (_, sim) => everyone(sim).length,
    },
    boss: {
        text: () => 'THE MOTHERSHIP',
        verb: 'BEAT ',
        label: () => 'MOTHERSHIP',
        left: (_, sim) => sim.boss.hp,
    },
};

/** What a level asks: one task, or two together. It follows the fight through its events. */
export class Goal {
    /** @type {Task[]} */
    #tasks;
    /** how much of each task is done, for the ones that are counted */
    #done;

    /** @param {Task[]} tasks */
    constructor(tasks) {
        this.#tasks = tasks;
        this.#done = tasks.map(() => 0);
    }

    get text() {
        const texts = this.#tasks.map((task) => KINDS[task.kind].text(task));
        // two tasks fill the line: no room for the verb
        return texts.length > 1 ? texts.join(' + ') : KINDS[this.#tasks[0].kind].verb + texts[0];
    }

    /** @param {Object[]} events */
    observe(events) {
        this.#tasks.forEach((task, i) => {
            const { gain } = KINDS[task.kind];
            if (gain) this.#done[i] += events.reduce((sum, event) => sum + gain(task, event), 0);
        });
    }

    /**
     * What is still to do, task by task.
     * @param {import('./Simulation.js').Simulation} sim
     * @returns {{left: number, label: string, species?: number, kind?: string}[]} species and kind: the alien to show
     */
    parts(sim) {
        return this.#tasks.map((task, i) => {
            const { left, label, kind } = KINDS[task.kind];
            return { left: left ? left(task, sim) : Math.max(0, task.count - this.#done[i]), label: label(task), species: task.species, kind };
        });
    }

    /** Done, with every explosion over. */
    isReached(sim) {
        return sim.still && this.parts(sim).every(({ left }) => left === 0);
    }
}
