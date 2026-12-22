/**
 * Holds the screen being shown and moves between screens. Every screen gets
 * the same `app`, with `go` added here.
 */
export class Game {
    #screens;
    #screen = null;
    app;

    /**
     * @param {Object} app the shared pieces, see main.js
     * @param {Record<string, (app: Object, params?: Object) => Object>} screens
     */
    constructor(app, screens) {
        this.#screens = screens;
        this.app = { ...app, go: (name, params) => this.go(name, params) };
    }

    get screen() {
        return this.#screen;
    }

    go(name, params = {}) {
        this.app.effects.clear();
        this.app.music.duck(false);
        this.app.music.play('flight');
        this.#screen = this.#screens[name](this.app, params);
    }

    tick() {
        this.#screen?.tick();
    }

    draw(ctx) {
        this.#screen?.draw(ctx);
    }

    down(point) {
        this.app.mixer.unlock();
        this.#screen?.down(point);
    }

    move(point) {
        this.#screen?.move?.(point);
    }

    up(point) {
        this.#screen?.up?.(point);
    }

    key(action) {
        this.app.mixer.unlock();
        this.#screen?.key?.(action);
    }

    keyUp(action) {
        this.#screen?.keyUp?.(action);
    }

    /** The page lost the player's eye: a screen that runs a game may stop it. */
    suspend() {
        this.#screen?.suspend?.();
    }
}
