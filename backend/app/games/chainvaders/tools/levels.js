// Plays every level with players of different speed, to set the stars and to
// prove that all of them can be won: node tools/levels.js [world, from 1]
import { pathToFileURL } from 'node:url';
import { Bot } from '../js/app/Bot.js';
import { WORLDS, levelName } from '../js/config/Worlds.js';
import { TICK_RATE } from '../js/config/Tuning.js';
import { Kind } from '../js/sim/Alien.js';
import { LevelRun } from '../js/sim/LevelRun.js';
import { columnsOf } from '../js/sim/board.js';
import { BossBot } from './BossBot.js';
import { hasNoIron, hasNoRocket, solve } from './solver.js';

const PACES = [24, 34, 45, 60, 80, 110];
const LIMIT = 5 * 60 * TICK_RATE;
/** how much a bot wants to break an armour, where there are some, and to launch a rocket, when they are the goal */
const IRON_TASTE = 4;
const ROCKET_TASTE = 3;
/** when a still level is done, if it is not enough to clear it */
const DONE = { iron: hasNoIron, liftoff: hasNoRocket };

/** A bot that plays a level as a person would. */
function playerFor({ boss, rows, goal }, pace) {
    if (boss) return new BossBot(pace);
    const brings = (kind) => rows?.specials?.some((special) => special.kind === kind);
    const wants = (...kinds) => goal.some(({ kind }) => kinds.includes(kind));
    return new Bot(pace, { iron: brings(Kind.ARMOR) ? IRON_TASTE : 0, rockets: wants('rockets', 'volleys') ? ROCKET_TASTE : 0 });
}

/** One attempt by a bot. @returns {LevelRun} */
export function attempt(level, pace) {
    const run = new LevelRun(level);
    const bot = playerFor(level, pace);
    while (run.verdict === null && run.sim.tick < LIMIT) {
        bot.play(run.sim);
        run.sim.step();
        run.observe(run.sim.drain());
    }
    return run;
}

/** Play a list of moves, each when the one before has ended. @returns {LevelRun} */
export function replay(level, moves) {
    const run = new LevelRun(level);
    const { sim } = run;
    const settle = () => {
        do {
            sim.step();
            run.observe(sim.drain());
        } while (!sim.still);
    };
    for (const move of moves) {
        for (const col of move) {
            sim.moveTo(col);
            sim.act();
            settle();
        }
    }
    return run;
}

/** The fewest shots that win a still level. @param {{width?: number}} [limits] see solve: a narrow search is quick, and may miss the shortest way */
export function solution({ board, goal: [{ kind }] }, limits) {
    return solve(columnsOf(board), { isDone: DONE[kind], ...limits });
}

function report(level) {
    if (level.board) {
        const { moves, chain, exact } = solution(level) ?? { moves: [] };
        return `${moves.length} shots${exact ? '' : ' or less'}, chain ${chain}: ${JSON.stringify(moves)}`;
    }
    return PACES.map((pace) => `${(pace / TICK_RATE).toFixed(1)}s ${outcome(attempt(level, pace))}`.padEnd(17)).join(' | ');
}

function outcome({ verdict, stars, sim }) {
    const seconds = `${Math.round(sim.tick / TICK_RATE)}s`;
    return verdict === 'won' ? `${seconds} ${'*'.repeat(stars.count(sim))}` : `LOST at ${seconds}`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    const only = Number(process.argv[2]) || null;
    WORLDS.forEach(({ levels }, world) => {
        if (only && only !== world + 1) return;
        levels.forEach((level, i) => console.log(levelName({ world, level: i }).padEnd(5), report(level)));
    });
}
