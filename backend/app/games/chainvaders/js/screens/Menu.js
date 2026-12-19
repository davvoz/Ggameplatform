import { outBack, progress } from '../render/ui/ease.js';

const PRESS_TICKS = 9;
const APPEAR = { start: 4, stagger: 3, length: 16 };
const DIRECTIONS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

const hits = ({ x, y, w, h }, point) => point.x >= x && point.x < x + w && point.y >= y && point.y < y + h;

/** How far a button is from another going one way; Infinity when it is not that way. */
function distance(from, to, [dx, dy]) {
    const ax = to.x + to.w / 2 - (from.x + from.w / 2);
    const ay = to.y + to.h / 2 - (from.y + from.h / 2);
    const along = ax * dx + ay * dy;
    return along <= 0 ? Infinity : along + (Math.abs(ax * dy) + Math.abs(ay * dx)) * 2;
}

/**
 * A set of buttons with a focus. The arrows move it to the nearest button that
 * way, the mouse by passing over; a press sinks the button for a moment.
 */
export class Menu {
    /** @type {import('../render/ui/Ui.js').Button[]} */
    buttons = [];
    /** a finger chooses and presses at once: the focus shows only for mouse and keys */
    showFocus = false;
    #focus = null;
    #pressed = { id: null, at: -Infinity };
    #shownAt = 0;

    /** The buttons laid out for this frame: they rise into place when they come out of nothing. */
    set(buttons, age) {
        if (this.buttons.length === 0) this.#shownAt = age;
        this.buttons = buttons;
    }

    get focus() {
        const usable = this.buttons.filter((button) => !button.disabled);
        return usable.some(({ id }) => id === this.#focus) ? this.#focus : usable[0]?.id ?? null;
    }

    setFocus(id) {
        this.#focus = id;
    }

    /** @returns {string | null} the button pressed, if any */
    press(point, age) {
        this.showFocus = point.mouse;
        const button = this.buttons.find((each) => !each.disabled && hits(each, point));
        return button ? this.#activate(button.id, age) : null;
    }

    /** The mouse is here. */
    hover(point) {
        const button = this.buttons.find((each) => !each.disabled && each.hover !== false && hits(each, point));
        if (!button) return;
        this.showFocus = true;
        this.#focus = button.id;
    }

    /** @returns {string | null} the button pressed, if any */
    key(action, age) {
        this.showFocus = true;
        if (action === 'confirm') return this.focus === null ? null : this.#activate(this.focus, age);
        if (DIRECTIONS[action]) this.#move(DIRECTIONS[action]);
        return null;
    }

    draw(ctx, ui, age) {
        this.buttons.forEach((button, i) => {
            if (button.custom) return;
            ui.button(ctx, button, {
                focused: this.showFocus && button.id === this.focus,
                pressed: this.#pressed.id === button.id && age - this.#pressed.at < PRESS_TICKS,
                appear: outBack(progress(age - this.#shownAt, APPEAR.start + i * APPEAR.stagger, APPEAR.length)),
                age,
            });
        });
    }

    #move(direction) {
        const from = this.buttons.find(({ id }) => id === this.focus);
        if (!from) return;
        const [nearest] = this.buttons
            .filter((button) => !button.disabled)
            .map((button) => ({ button, far: distance(from, button, direction) }))
            .filter(({ far }) => far < Infinity)
            .sort((a, b) => a.far - b.far);
        if (nearest) this.#focus = nearest.button.id;
    }

    #activate(id, age) {
        this.#focus = id;
        this.#pressed = { id, at: age };
        return id;
    }
}
