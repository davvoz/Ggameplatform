import { Boss } from './Boss.js';
import { Nucleus } from './Nucleus.js';
import { bossPower } from './threat.js';

/**
 * A boss of this kind: the nucleus is one of its own, the others are all
 * plain bosses told apart by their config.
 * @param {string} kind a key of BOSSES
 * @param {number} level how deep in the run it comes
 * @param {import('./threat.js').BossPower} [power] how tough and quick: by its level unless given
 */
export function makeBoss(kind, x, y, level = 0, power = bossPower(level)) {
    return kind === 'nucleus' ? new Nucleus(x, y, level, power) : new Boss(kind, x, y, level, power);
}
