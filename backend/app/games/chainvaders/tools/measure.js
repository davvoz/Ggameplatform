// How long runs last for players of different speed: node tools/measure.js
import { Bot } from '../js/app/Bot.js';
import { TICK_RATE } from '../js/config/Tuning.js';
import { Simulation } from '../js/sim/Simulation.js';

const RUNS = 20;
const LIMIT = 15 * 60 * TICK_RATE;

function run(seed, pace) {
    const sim = new Simulation({ seed });
    const bot = new Bot(pace);
    while (!sim.over && sim.tick < LIMIT) {
        bot.play(sim);
        sim.step();
    }
    return sim;
}

const median = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

for (const pace of [60, 45, 32, 22, 14]) {
    const sims = Array.from({ length: RUNS }, (_, i) => run(i + 1, pace));
    const pick = (field) => median(sims.map((sim) => sim[field]));
    console.log(`a tap every ${(pace / TICK_RATE).toFixed(2)}s: ${Math.round(pick('tick') / TICK_RATE)}s, wave ${pick('wave')}, score ${pick('score')}, best chain ${pick('bestChain')}, best combo ${median(sims.map((sim) => sim.combo.best))}`);
}
