const PRIMARY_BUTTON = 0;

const KEYS = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    Space: 'fire', Enter: 'confirm', Escape: 'back', KeyP: 'pause', KeyR: 'retry',
};

/**
 * Touch, mouse and keyboard. Only one finger counts: it comes down, drags,
 * and lifts; a second finger is ignored until the first one lifts. Keys
 * report both going down and coming up, since holding means something.
 */
export class Controls {
    #surface;
    #commands;
    #toPoint;
    #finger = null;
    #keysDown = new Set();

    /**
     * @param {HTMLElement} surface
     * @param {{down: Function, move: Function, up: Function, key: (action: string) => void, keyUp: (action: string) => void}} commands
     *        each pointer command gets a point in game pixels
     * @param {(clientX: number, clientY: number) => {x: number, y: number}} toPoint from the page to the game's pixels
     */
    constructor(surface, commands, toPoint) {
        this.#surface = surface;
        this.#commands = commands;
        this.#toPoint = toPoint;
        surface.addEventListener('pointerdown', (event) => this.#onDown(event));
        surface.addEventListener('pointermove', (event) => this.#onMove(event));
        surface.addEventListener('pointerup', (event) => this.#onUp(event));
        surface.addEventListener('pointercancel', (event) => this.#onUp(event));
        surface.addEventListener('contextmenu', (event) => event.preventDefault());
        globalThis.addEventListener('keydown', (event) => this.#onKey(event));
        globalThis.addEventListener('keyup', (event) => this.#onKeyUp(event));
        // a key let go while the page had no focus never sends keyup
        globalThis.addEventListener('blur', () => this.#liftAllKeys());
    }

    #point(event) {
        return this.#toPoint(event.clientX, event.clientY);
    }

    #onDown(event) {
        if (event.pointerType === 'mouse' && event.button !== PRIMARY_BUTTON) return;
        event.preventDefault();
        if (this.#finger !== null) return;
        // inside the platform's frame: take the keyboard back from the page
        if (!document.hasFocus()) globalThis.focus();
        this.#finger = event.pointerId;
        this.#surface.setPointerCapture?.(event.pointerId);
        this.#commands.down(this.#point(event));
    }

    #onMove(event) {
        if (event.pointerId !== this.#finger) return;
        this.#commands.move(this.#point(event));
    }

    #onUp(event) {
        if (event.pointerId !== this.#finger) return;
        this.#finger = null;
        this.#commands.up(this.#point(event));
    }

    #onKey(event) {
        const action = KEYS[event.code];
        if (!action) return;
        event.preventDefault();
        if (event.repeat || this.#keysDown.has(event.code)) return;
        this.#keysDown.add(event.code);
        this.#commands.key(action);
    }

    #onKeyUp(event) {
        const action = KEYS[event.code];
        if (!action || !this.#keysDown.delete(event.code)) return;
        event.preventDefault();
        this.#commands.keyUp(action);
    }

    #liftAllKeys() {
        for (const code of this.#keysDown) this.#commands.keyUp(KEYS[code]);
        this.#keysDown.clear();
    }
}
