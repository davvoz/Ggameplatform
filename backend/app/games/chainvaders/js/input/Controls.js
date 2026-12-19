const PRIMARY_BUTTON = 0;

/**
 * Mouse, touch and keyboard, turned into the same few commands.
 * The mouse aims by moving and acts on the press. A finger aims while it
 * slides and acts when it lifts, so a quick tap does both at once.
 */
export class Controls {
    #commands;
    #toColumn;
    #keys;

    /**
     * @param {HTMLElement} surface
     * @param {{aim: (col: number) => void, nudge: (step: number) => void, press: () => void, pause: () => void}} commands
     * @param {(clientX: number) => number} toColumn
     */
    constructor(surface, commands, toColumn) {
        this.#commands = commands;
        this.#toColumn = toColumn;
        const left = () => commands.nudge(-1);
        const right = () => commands.nudge(1);
        const press = (event) => !event.repeat && commands.press();
        const pause = (event) => !event.repeat && commands.pause();
        this.#keys = {
            ArrowLeft: left, KeyA: left, ArrowRight: right, KeyD: right,
            Space: press, Enter: press, ArrowUp: press, KeyW: press, KeyP: pause, Escape: pause,
        };
        surface.addEventListener('pointerdown', (event) => this.#onDown(event));
        surface.addEventListener('pointermove', (event) => this.#aim(event));
        surface.addEventListener('pointerup', (event) => this.#onUp(event));
        surface.addEventListener('contextmenu', (event) => event.preventDefault());
        globalThis.addEventListener('keydown', (event) => this.#onKey(event));
    }

    #aim(event) {
        this.#commands.aim(this.#toColumn(event.clientX));
    }

    #onDown(event) {
        // inside the platform's frame: take the keyboard back from the page
        if (!document.hasFocus()) globalThis.focus();
        this.#aim(event);
        if (event.pointerType === 'mouse' && event.button === PRIMARY_BUTTON) this.#commands.press();
    }

    #onUp(event) {
        if (event.pointerType === 'mouse') return;
        this.#aim(event);
        this.#commands.press();
    }

    #onKey(event) {
        const command = this.#keys[event.code];
        if (!command) return;
        event.preventDefault();
        command(event);
    }
}
