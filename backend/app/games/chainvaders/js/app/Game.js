import { Wipe } from '../render/ui/Wipe.js';

/**
 * The flow of the game: one screen at a time, changed behind a wipe. It hands
 * the ticks, the pointer and the keys to the screen shown, and follows it with
 * the music and with the buttons of the page.
 *
 *     title > survivor fight > results > ranking
 *     title > ranking > survivor fight
 *     title > worlds > map > level fight > stars > next level
 *     last level > finale > stars
 */
export class Game {
    #app;
    #screens;
    #onMode;
    #wipe = new Wipe();
    /** @type {import('../screens/Screen.js').Screen} */
    #screen;
    #name = null;
    #mode = null;
    #music = null;
    /** the page is hidden, or the platform asked for a pause */
    #away = false;

    /**
     * @param {Object} parts
     * @param {Object} parts.app what the screens can use; the ways to change screen are added here
     * @param {Record<string, (app: import('../screens/Screen.js').App, params: Object) => import('../screens/Screen.js').Screen>} parts.screens
     * @param {(mode: string) => void} parts.onMode
     */
    constructor({ app, screens, onMode }) {
        this.#app = Object.assign(app, {
            show: (name, params) => this.show(name, params),
            replace: (name, params) => this.replace(name, params),
        });
        this.#screens = screens;
        this.#onMode = onMode;
    }

    get screenName() {
        return this.#name;
    }

    get screen() {
        return this.#screen;
    }

    get changing() {
        return this.#wipe.busy;
    }

    /** Change screen behind the wipe. A second call during the wipe is ignored. */
    show(name, params) {
        if (this.#wipe.busy) return;
        this.#app.audio.play('wipe');
        this.#wipe.cover(() => this.replace(name, params));
    }

    /** Change screen at once. */
    replace(name, params = {}) {
        this.#name = name;
        this.#screen = this.#screens[name](this.#app, params);
        this.#screen.enter();
        this.#follow();
    }

    // ---- commands

    aim(point) {
        this.#screen.aim(point);
    }

    press(point) {
        this.#app.audio.unlock();
        if (!this.#wipe.busy) this.#answer(() => this.#screen.press(point));
    }

    key(action) {
        this.#app.audio.unlock();
        if (!this.#wipe.busy) this.#answer(() => this.#screen.key(action));
    }

    /** The finger, or the mouse held down, went this far down. */
    drag(dy) {
        if (!this.#wipe.busy) this.#screen.drag(dy);
    }

    /** @param {number} steps down, or up when negative @returns {boolean} whether the screen had something to scroll */
    wheel(steps) {
        return !this.#wipe.busy && this.#screen.wheel(steps);
    }

    togglePause() {
        if (!this.#wipe.busy) this.#answer(() => this.#screen.togglePause());
    }

    /** Nobody is looking: a fight stops, and waits for the player to go on. */
    setAway(away) {
        this.#away = away;
        if (away) this.#screen.suspend();
        this.#follow();
    }

    // ---- time

    tick() {
        this.#wipe.tick();
        this.#screen.tick();
        if (!this.#screen.paused) this.#app.renderer.tick();
        this.#follow();
    }

    draw() {
        const { renderer, layout } = this.#app;
        renderer.draw((ctx) => {
            this.#screen.draw(ctx);
            this.#wipe.draw(ctx, layout);
        }, { field: this.#screen.field });
    }

    /** The sound of a pause must change with the command, not a tick later. */
    #answer(command) {
        command();
        this.#follow();
    }

    /** Music, silence and page buttons are always those of the screen shown. */
    #follow() {
        const { audio } = this.#app;
        const { mode, music, paused } = this.#screen;
        if (mode !== this.#mode) this.#onMode(mode);
        if (music !== this.#music) audio.playMusic(music);
        this.#mode = mode;
        this.#music = music;
        audio.setSuspended(paused || this.#away);
    }
}
