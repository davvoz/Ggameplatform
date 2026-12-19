import { Menu } from './Menu.js';

/**
 * What every screen can use, built in main.js.
 *
 * @typedef {Object} App
 * @property {(name: string, params?: Object) => void} show change screen behind the wipe
 * @property {(name: string, params?: Object) => void} replace change screen at once
 * @property {import('../render/Renderer.js').Renderer} renderer
 * @property {import('../render/Layout.js').Layout} layout
 * @property {import('../render/Sprites.js').Sprites} sprites
 * @property {import('../render/FightOverlay.js').FightOverlay} overlay
 * @property {import('../render/LevelHud.js').LevelHud} levelHud
 * @property {import('../render/ui/Ui.js').Ui} ui
 * @property {import('../render/ui/WorldCard.js').WorldCard} worldCard
 * @property {import('../audio/GameAudio.js').GameAudio} audio
 * @property {import('../platform/PlatformGateway.js').PlatformGateway} platform
 * @property {import('../app/BestScore.js').BestScore} best
 * @property {import('../app/WeeklyTop.js').WeeklyTop} weeklyTop
 * @property {import('../render/ui/RankingTable.js').RankingTable} rankingTable
 * @property {import('../app/Rewards.js').Rewards} rewards
 * @property {import('../sim/Career.js').Career} career
 * @property {import('../app/CareerSync.js').CareerSync} careerSync
 * @property {() => number} newSeed
 * @property {import('../app/Bot.js').Bot | null} bot plays instead of the player: automated checks
 *
 * @typedef {{x: number, y: number, mouse: boolean, travel?: number, climb?: number}} Point game pixels; travel, climb: how far to the side and down a finger went
 */

/** One screen of the game. Only one is shown at a time; each answers only to what it needs. */
export class Screen {
    /** ticks since it was shown */
    age = 0;
    /** 'menu', 'fight' or 'over': which of the page's buttons are there */
    mode = 'menu';
    /** the lanes and the line of a fight, when there is one behind */
    field = true;
    /** the picture and the sound stand still */
    paused = false;

    /** @param {App} app @param {Object} [params] */
    constructor(app, params = {}) {
        this.app = app;
        this.params = params;
    }

    /** @returns {string | null} the song to play */
    get music() {
        return 'title';
    }

    /** Called once, when it becomes the current one. */
    enter() {
        this.app.renderer.clear();
    }

    tick() {
        this.age++;
    }

    /** Everything over the sky, or over the fight: (ctx). */
    draw() {
        // nothing by default: each screen draws its own
    }

    /** The pointer is here: (point). */
    aim() {
        // nothing by default
    }

    /** A click, or a finger lifted: (point). */
    press() {
        // nothing by default
    }

    /** One of left, right, up, down, confirm, back: (action). */
    key() {
        // nothing by default
    }

    /** The finger, or the mouse held down, moved: (game pixels down). */
    drag() {
        // nothing by default: only what is long scrolls
    }

    /** The mouse wheel: (steps down). @returns {boolean} whether the screen scrolls */
    wheel() {
        return false;
    }

    /** The pause button of the page. */
    togglePause() {
        // nothing by default: only a fight can be paused
    }

    /** Nobody is looking any more. */
    suspend() {
        // nothing by default: only a fight has something to stop
    }
}

/** A screen made of buttons. Subclasses lay them out, draw what is behind and answer. */
export class MenuScreen extends Screen {
    menu = new Menu();

    /** @returns {import('../render/ui/Ui.js').Button[]} */
    layout() {
        return [];
    }

    /** What is behind the buttons: (ctx). */
    scene() {
        // nothing by default: each screen draws its own
    }

    /** A button was pressed: (id). */
    action() {
        // nothing by default
    }

    back() {
        // nothing by default: the title has nowhere to go back to
    }

    tick() {
        super.tick();
        this.app.rewards.tick();
    }

    draw(ctx) {
        const { ui, rewards } = this.app;
        this.menu.set(this.layout(), this.age);
        this.scene(ctx);
        this.menu.draw(ctx, ui, this.age);
        if (rewards.current) ui.reward(ctx, rewards.current);
    }

    aim(point) {
        if (point.mouse) this.menu.hover(point);
    }

    press(point) {
        this.#activate(this.menu.press(point, this.age));
    }

    key(action) {
        if (action === 'back') {
            this.app.audio.play('back');
            this.back();
            return;
        }
        const before = this.menu.focus;
        const pressed = this.menu.key(action, this.age);
        if (pressed) this.#activate(pressed);
        else if (this.menu.focus !== before) this.app.audio.play('move');
    }

    #activate(id) {
        if (!id) return;
        this.app.audio.play(id === 'back' ? 'back' : 'confirm');
        this.action(id);
    }
}
