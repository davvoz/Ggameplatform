import { Ev } from '../sim/Events.js';
import { PauseMenu } from './PauseMenu.js';
import { Screen } from './Screen.js';

const OVER_TICKS = 110;
/** each line of advice stays a little after the fight has begun */
const HINT_TICKS = 200;
/** the fight holds its breath for a moment on the best explosions */
const CHAIN_FREEZE = 4;
const TIER_FREEZE = 9;

/** an invasion makes its own noise */
const VERDICT_SOUNDS = { won: 'win', shots: 'lost' };
const KEYS = { left: -1, right: 1 };

/**
 * A fight: countdown, play, verdict. The rules are in the simulation; what is
 * at stake (the weekly ranking, or a level) is in the mission.
 */
export class FightScreen extends Screen {
    mode = 'fight';
    #mission;
    /** @type {import('../sim/Simulation.js').Simulation} */
    #sim;
    /** 'countdown', 'play' or a verdict: see missions.js */
    #phase = 'countdown';
    /** ticks since the phase began */
    #phaseAge = 0;
    /** @type {PauseMenu | null} */
    #pause = null;
    #banner = null;
    #freeze = 0;
    #shownScore = 0;

    #ticks = {
        countdown: () => this.#tickCountdown(),
        play: () => this.#tickPlay(),
    };

    /** @param {import('./Screen.js').App} app @param {{mission: import('../app/missions.js').Mission}} params */
    constructor(app, params) {
        super(app, params);
        this.#mission = params.mission;
    }

    get sim() {
        return this.#sim;
    }

    get phase() {
        return this.#phase;
    }

    get music() {
        return this.#fighting ? 'battle' : null;
    }

    get #fighting() {
        return this.#phase === 'play' || this.#phase === 'countdown';
    }

    enter() {
        const { renderer, audio } = this.app;
        this.#sim = this.#mission.start();
        renderer.attach(this.#sim, { theme: this.#mission.theme });
        audio.setMood({ danger: false, heat: 0 });
        audio.play('ready');
    }

    // ---- the player

    aim(point) {
        if (this.#pause) this.#pause.aim(point);
        else if (this.#fighting) this.#sim.moveTo(this.app.layout.colAt(point.x));
    }

    press(point) {
        if (this.#pause) this.#choose(this.#pause.press(point));
        else if (this.#phase === 'play') this.#sim.act();
    }

    key(action) {
        if (action === 'back') this.togglePause();
        else if (this.#pause) this.#choose(this.#pause.key(action));
        else if (KEYS[action]) this.#nudge(KEYS[action]);
        else if (action !== 'down' && this.#phase === 'play') this.#sim.act();
    }

    #nudge(step) {
        if (this.#fighting) this.#sim.moveTo(this.#sim.shipCol + step);
    }

    /** Only a fight can be paused. */
    togglePause() {
        if (this.paused) this.#resume();
        else this.suspend();
    }

    suspend() {
        if (!this.#fighting || this.paused) return;
        this.#pause = new PauseMenu(this.app, this.#mission);
        this.paused = true;
    }

    #resume() {
        this.#pause = null;
        this.paused = false;
    }

    /** @param {string | null} id a button of the pause menu */
    #choose(id) {
        if (id === 'resume') this.#resume();
        else if (id) this.#mission.leave(id, this.#sim);
    }

    // ---- time

    tick() {
        if (this.#pause) {
            this.#pause.tick();
            return;
        }
        super.tick();
        this.#phaseAge++;
        if (this.#fighting) this.#ticks[this.#phase]();
        else this.#tickOver();
    }

    #enterPhase(phase) {
        this.#phase = phase;
        this.#phaseAge = 0;
        this.mode = this.#fighting ? 'fight' : 'over';
    }

    #tickCountdown() {
        if (this.#phaseAge < this.#mission.countdown) return;
        this.#enterPhase('play');
        this.app.audio.play('go');
    }

    #tickPlay() {
        if (this.#freeze > 0) {
            this.#freeze--;
            return;
        }
        const { renderer, audio, bot } = this.app;
        const sim = this.#sim;
        bot?.play(sim);
        sim.step();
        const events = sim.drain();
        this.#mission.observe(events);
        renderer.handle(events, { words: !this.#bannerShown });
        audio.handle(events);
        audio.setMood({ danger: sim.inDanger || Boolean(sim.boss?.isAngry), heat: sim.combo.tier });
        this.#freeze = freezeFor(events);
        this.#countScore(sim.score);
        this.#tickBanner();
        const wave = events.find((event) => event.type === Ev.WAVE);
        if (wave) this.#banner = { ...wave, age: 0 };
        const verdict = this.#mission.verdict(sim);
        if (verdict) this.#end(verdict);
    }

    /** The news of a wave wait for the name of a combo tier to leave the same place. */
    #tickBanner() {
        if (this.#banner && (this.#banner.age > 0 || !this.app.renderer.splashing)) this.#banner.age++;
    }

    get #bannerShown() {
        return this.#banner !== null && this.#banner.age > 0 && this.app.overlay.bannerOpen(this.#banner);
    }

    /** @param {import('../app/missions.js').Verdict} verdict */
    #end(verdict) {
        this.#shownScore = this.#sim.score;
        this.#enterPhase(verdict);
        const { renderer, audio } = this.app;
        if (verdict === 'won') renderer.celebrate();
        if (VERDICT_SOUNDS[verdict]) audio.play(VERDICT_SOUNDS[verdict]);
    }

    #tickOver() {
        if (this.#phaseAge >= OVER_TICKS) this.#mission.finish(this.#sim, this.#phase);
    }

    /** The score on screen runs after the real one. */
    #countScore(score) {
        const gap = score - this.#shownScore;
        this.#shownScore += gap > 8 ? Math.ceil(gap / 8) : gap;
    }

    // ---- picture

    draw(ctx) {
        this.#drawHud(ctx);
        this.#drawMessage(ctx);
        this.#pause?.draw(ctx);
    }

    #drawHud(ctx) {
        const { overlay, levelHud } = this.app;
        const status = this.#mission.status(this.#sim);
        overlay.bar(ctx, this.#sim.rowProgress);
        if (status) levelHud.draw(ctx, status);
        else overlay.score(ctx, { score: this.#shownScore, wave: this.#sim.wave });
    }

    #drawMessage(ctx) {
        const { overlay } = this.app;
        const { countdown, brief, hint } = this.#mission;
        const phase = this.#phase;
        const isNew = phase === 'countdown' || (phase === 'play' && this.#phaseAge < HINT_TICKS * hint.length);
        if (isNew && hint.length > 0) overlay.hint(ctx, hint);
        if (phase === 'countdown') overlay.countdown(ctx, { left: countdown - this.#phaseAge, brief });
        else if (phase !== 'play') overlay.verdict(ctx, phase, this.#phaseAge);
        else if (this.#banner?.age > 0) overlay.banner(ctx, this.#banner);
    }
}

function freezeFor(events) {
    const matches = events.filter((event) => event.type === Ev.MATCH);
    if (matches.some((match) => match.tierUp)) return TIER_FREEZE;
    return matches.some((match) => match.chain > 1) ? CHAIN_FREEZE : 0;
}
