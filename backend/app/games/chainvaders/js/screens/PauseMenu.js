import { C } from '../config/Palette.js';
import { Menu } from './Menu.js';

const BUTTON = { w: 92, h: 20, gap: 6 };

/** The menu over a fight that stands still. What it offers depends on the mission. */
export class PauseMenu {
    #app;
    #mission;
    #menu = new Menu();
    #age = 0;

    /** @param {import('./Screen.js').App} app @param {import('../app/missions.js').Mission} mission */
    constructor(app, mission) {
        this.#app = app;
        this.#mission = mission;
    }

    tick() {
        this.#age++;
    }

    aim(point) {
        if (point.mouse) this.#menu.hover(point);
    }

    /** @returns {string | null} the button pressed */
    press(point) {
        return this.#menu.press(point, this.#age);
    }

    key(action) {
        return this.#menu.key(action, this.#age);
    }

    draw(ctx) {
        const { ui, layout } = this.#app;
        const { centerX, h } = layout;
        const options = [{ id: 'resume', label: 'RESUME', kind: 'primary' }, ...this.#mission.exits];
        const top = Math.round(h / 2 - 20);
        this.#menu.set(options.map((option, i) => ({
            ...option, x: centerX - BUTTON.w / 2, y: top + i * (BUTTON.h + BUTTON.gap), w: BUTTON.w, h: BUTTON.h,
        })), this.#age);
        ui.veil(ctx, 0.75);
        ui.text(ctx, 'PAUSED', centerX, top - 52, { scale: 3 });
        ui.text(ctx, this.#mission.name, centerX, top - 21, { color: C.gold });
        this.#menu.draw(ctx, ui, this.#age);
    }
}
