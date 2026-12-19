const PRIMARY_BUTTON = 0;

const KEYS = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    Space: 'confirm', Enter: 'confirm', Escape: 'back', KeyP: 'pause',
};
/** held down, these go on; the others act once */
const REPEATED = new Set(['left', 'right', 'up', 'down']);

/**
 * Mouse, touch and keyboard, turned into the same few commands.
 * The mouse aims by moving and acts on the press. A finger aims while it
 * slides and acts when it lifts, so a quick tap does both at once.
 */
export class Controls {
    #commands;
    #toPoint;
    /** where the finger came down, and where it was last */
    #down = { x: 0, y: 0 };
    #lastY = 0;

    /**
     * @param {HTMLElement} surface
     * @param {{aim: (point: Object) => void, press: (point: Object) => void, key: (action: string) => void, pause: () => void, drag: (dy: number) => void, wheel: (steps: number) => boolean}} commands
     * @param {(clientX: number, clientY: number) => {x: number, y: number}} toPoint from the page to the game's pixels
     */
    constructor(surface, commands, toPoint) {
        this.#commands = commands;
        this.#toPoint = toPoint;
        surface.addEventListener('pointerdown', (event) => this.#onDown(event));
        surface.addEventListener('pointermove', (event) => this.#onMove(event));
        surface.addEventListener('pointerup', (event) => this.#onUp(event));
        surface.addEventListener('wheel', (event) => this.#onWheel(event), { passive: false });
        surface.addEventListener('contextmenu', (event) => event.preventDefault());
        globalThis.addEventListener('keydown', (event) => this.#onKey(event));
    }

    #pointOf({ clientX, clientY, pointerType }) {
        return { ...this.#toPoint(clientX, clientY), mouse: pointerType === 'mouse' };
    }

    #onDown(event) {
        // inside the platform's frame: take the keyboard back from the page
        if (!document.hasFocus()) globalThis.focus();
        const point = this.#pointOf(event);
        this.#down = point;
        this.#lastY = point.y;
        this.#commands.aim(point);
        if (point.mouse && event.button === PRIMARY_BUTTON) this.#commands.press(point);
    }

    #onMove(event) {
        const point = this.#pointOf(event);
        this.#commands.aim(point);
        if (event.buttons !== 0) this.#commands.drag(point.y - this.#lastY);
        this.#lastY = point.y;
    }

    /** Where there is nothing to scroll, the wheel is left to the page around. */
    #onWheel(event) {
        if (event.deltaY !== 0 && this.#commands.wheel(Math.sign(event.deltaY))) event.preventDefault();
    }

    #onUp(event) {
        const point = this.#pointOf(event);
        if (point.mouse) return;
        this.#commands.aim(point);
        this.#commands.press({ ...point, travel: point.x - this.#down.x, climb: point.y - this.#down.y });
    }

    #onKey(event) {
        const action = KEYS[event.code];
        if (!action) return;
        event.preventDefault();
        if (event.repeat && !REPEATED.has(action)) return;
        if (action === 'pause') this.#commands.pause();
        else this.#commands.key(action);
    }
}
