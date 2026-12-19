import { Ev } from '../sim/Events.js';
import { Simulation } from '../sim/Simulation.js';
import { Example } from './Example.js';
import { Rewards } from './Rewards.js';

const COUNTDOWN_TICKS = 78;
const INVADED_TICKS = 110;
/** taps of the lost fight must not skip the results */
const RESTART_DELAY = 45;
/** the server needs a moment to put the run on the leaderboard */
const LEADER_DELAY = 150;
/** the fight holds its breath for a moment on the best explosions */
const CHAIN_FREEZE = 4;
const TIER_FREEZE = 9;

/**
 * Coordinates the game: title, countdown, fight, defeat and results. The rules
 * are in the simulation, the drawing in the renderer.
 *
 * @typedef {Object} GameParts
 * @property {import('../render/Renderer.js').Renderer} renderer
 * @property {import('../render/Screens.js').Screens} screens
 * @property {import('../audio/GameAudio.js').GameAudio} audio
 * @property {import('./BestScore.js').BestScore} best
 * @property {import('../platform/PlatformGateway.js').PlatformGateway} platform
 * @property {() => number} newSeed
 * @property {(mode: string) => void} onMode
 */
export class Game {
    #parts;
    #state = 'title';
    #age = 0;
    #paused = false;
    /** the page is hidden, or the platform asked for a pause */
    #away = false;
    /** @type {Simulation | null} */
    #sim = null;
    /** @type {Example | null} */
    #example = null;
    #banner = null;
    #freeze = 0;
    #shownScore = 0;
    #results = null;
    #seed = 0;
    #leader = null;
    #rewards = new Rewards();
    /** plays instead of the player: automated checks */
    #bot = null;

    #ticks = {
        title: () => this.#tickTitle(),
        countdown: () => this.#tickCountdown(),
        play: () => this.#tickPlay(),
        invaded: () => this.#tickInvaded(),
        results: () => this.#tickResults(),
    };

    #overlays = {
        title: (ctx) => this.#drawTitle(ctx),
        countdown: (ctx) => {
            this.#drawHud(ctx);
            this.#parts.screens.countdown(ctx, COUNTDOWN_TICKS - this.#age);
        },
        play: (ctx) => {
            this.#drawHud(ctx);
            if (this.#banner?.age > 0) this.#parts.screens.banner(ctx, this.#banner);
        },
        invaded: (ctx) => {
            this.#drawHud(ctx);
            this.#parts.screens.invaded(ctx, this.#age);
        },
        results: (ctx) => {
            const { screens } = this.#parts;
            screens.results(ctx, { ...this.#results, leader: this.#leader, age: this.#age, canRestart: this.#canRestart });
            if (this.#rewards.current) screens.reward(ctx, this.#rewards.current);
        },
    };

    /** @param {GameParts} parts */
    constructor(parts) {
        this.#parts = parts;
    }

    get state() {
        return this.#state;
    }

    get sim() {
        return this.#sim;
    }

    open() {
        this.#restartExample();
        this.#enter('title');
        this.#parts.audio.playMusic('title');
        this.#loadLeader();
    }

    /** XP or a level won: shown with the results. */
    reward(lines) {
        this.#rewards.add(lines);
    }

    /** Let a bot play: its runs never reach the platform. */
    autoplay(bot) {
        this.#bot = bot;
        this.#startRun();
    }

    /** The player points at a column. */
    aim(col) {
        if (!this.#paused && this.#fighting) this.#sim.moveTo(col);
    }

    /** Move the ship by some columns (keyboard). */
    nudge(step) {
        if (this.#fighting) this.aim(this.#sim.shipCol + step);
    }

    /** The only button of the game. */
    press() {
        this.#parts.audio.unlock();
        if (this.#paused) this.setPaused(false);
        else if (this.#state === 'play') this.#sim.act();
        else if (this.#state === 'title' || this.#canRestart) this.#startRun();
    }

    togglePause() {
        this.setPaused(!this.#paused);
    }

    /** Only a fight can be paused. */
    setPaused(paused) {
        this.#paused = paused && this.#fighting;
        this.#updateSound();
    }

    /** Nobody is looking: a fight stops, and waits for a tap to go on. */
    setAway(away) {
        this.#away = away;
        if (away) this.setPaused(true);
        else this.#updateSound();
    }

    tick() {
        if (this.#paused) return;
        this.#age++;
        this.#ticks[this.#state]();
        this.#parts.renderer.tick();
    }

    draw() {
        const { renderer, screens } = this.#parts;
        const overlay = (ctx) => {
            this.#overlays[this.#state](ctx);
            if (this.#paused) screens.paused(ctx);
        };
        renderer.draw(overlay, { field: this.#state !== 'title' });
    }

    get #fighting() {
        return this.#state === 'play' || this.#state === 'countdown';
    }

    get #canRestart() {
        return this.#state === 'results' && this.#age > RESTART_DELAY;
    }

    #updateSound() {
        this.#parts.audio.setSuspended(this.#paused || this.#away);
    }

    // ---- states

    #enter(state) {
        this.#state = state;
        this.#age = 0;
        this.#parts.onMode(state);
    }

    #restartExample() {
        this.#example = new Example();
        this.#parts.renderer.attach(this.#example.sim, { example: true });
    }

    #startRun() {
        this.#seed = this.#parts.newSeed();
        this.#sim = new Simulation({ seed: this.#seed });
        if (!this.#bot) this.#parts.platform.startRun();
        this.#parts.renderer.attach(this.#sim);
        this.#banner = null;
        this.#freeze = 0;
        this.#shownScore = 0;
        this.#enter('countdown');
        this.#parts.audio.play('ready');
        this.#parts.audio.playMusic('battle');
    }

    #tickTitle() {
        this.#example.tick();
        this.#parts.renderer.handle(this.#example.sim.drain());
        if (this.#example.done) this.#restartExample();
    }

    #tickCountdown() {
        if (this.#age < COUNTDOWN_TICKS) return;
        this.#enter('play');
        this.#parts.audio.play('go');
    }

    #tickPlay() {
        if (this.#freeze > 0) {
            this.#freeze--;
            return;
        }
        const sim = this.#sim;
        this.#bot?.play(sim);
        sim.step();
        const events = sim.drain();
        this.#parts.renderer.handle(events, { words: !this.#bannerShown });
        this.#parts.audio.handle(events);
        this.#parts.audio.setMood({ danger: sim.inDanger, heat: sim.combo.tier });
        this.#freeze = freezeFor(events);
        this.#countScore(sim.score);
        this.#tickBanner();
        const wave = events.find((event) => event.type === Ev.WAVE);
        if (wave) this.#banner = { ...wave, age: 0 };
        if (sim.over) this.#lose();
    }

    /** The news of a wave wait for the name of a combo tier to leave the same place. */
    #tickBanner() {
        if (this.#banner && (this.#banner.age > 0 || !this.#parts.renderer.splashing)) this.#banner.age++;
    }

    get #bannerShown() {
        return this.#banner !== null && this.#banner.age > 0 && this.#parts.screens.bannerOpen(this.#banner);
    }

    #lose() {
        this.#shownScore = this.#sim.score;
        this.#parts.audio.stopMusic();
        this.#enter('invaded');
    }

    #tickInvaded() {
        if (this.#age < INVADED_TICKS) return;
        const { score, wave, kills, bestChain, combo, tick } = this.#sim;
        const { best } = this.#parts;
        const isNewBest = best.submit(score);
        const result = { score, wave, kills, bestChain, bestCombo: combo.best };
        this.#results = { result, best: best.value, isNewBest };
        if (!this.#bot) this.#report({ ...result, ticks: tick, seed: this.#seed }, isNewBest);
        this.#enter('results');
        this.#parts.audio.playMusic('title');
    }

    #report(report, isNewBest) {
        const { platform } = this.#parts;
        platform.finishRun(report);
        if (isNewBest) platform.saveBest(report.score);
    }

    #tickResults() {
        this.#rewards.tick();
        if (this.#age === LEADER_DELAY) this.#loadLeader();
    }

    async #loadLeader() {
        this.#leader = (await this.#parts.platform.loadLeader()) ?? this.#leader;
    }

    /** The score on screen runs after the real one. */
    #countScore(score) {
        const gap = score - this.#shownScore;
        this.#shownScore += gap > 8 ? Math.ceil(gap / 8) : gap;
    }

    #drawTitle(ctx) {
        const { caption, finger } = this.#example;
        this.#parts.screens.title(ctx, { age: this.#age, best: this.#parts.best.value, leader: this.#leader, caption, finger });
    }

    #drawHud(ctx) {
        this.#parts.screens.hud(ctx, this.#sim, this.#shownScore);
    }
}

function freezeFor(events) {
    const matches = events.filter((event) => event.type === Ev.MATCH);
    if (matches.some((match) => match.tierUp)) return TIER_FREEZE;
    return matches.some((match) => match.chain > 1) ? CHAIN_FREEZE : 0;
}
