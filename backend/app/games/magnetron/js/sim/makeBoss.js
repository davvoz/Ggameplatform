import { Boss } from './Boss.js';
import { Nucleus } from './Nucleus.js';

/**
 * A boss of this kind: the nucleus is one of its own, the others are all
 * plain bosses told apart by their config.
 * @param {string} kind a key of BOSSES
 * @param {number} level how deep in the run it comes
 */
export function makeBoss(kind, x, y, level = 0) {
    return kind === 'nucleus' ? new Nucleus(x, y, level) : new Boss(kind, x, y, level);
}
