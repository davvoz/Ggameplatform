import { C } from '../../config/Palette.js';

const BLOCK = 12;
const HALF = 15;

/**
 * The change of screen: big pixels close from the edges to the middle, the
 * screen behind is swapped, then they open from the middle out.
 */
export class Wipe {
    #age = 0;
    #phase = 'idle';
    #onCovered = null;

    get busy() {
        return this.#phase !== 'idle';
    }

    /** @param {() => void} onCovered called when nothing of the old screen shows */
    cover(onCovered) {
        this.#phase = 'closing';
        this.#age = 0;
        this.#onCovered = onCovered;
    }

    tick() {
        if (!this.busy || ++this.#age < HALF) return;
        this.#age = 0;
        if (this.#phase === 'opening') {
            this.#phase = 'idle';
            return;
        }
        this.#phase = 'opening';
        this.#onCovered();
    }

    draw(ctx, { w, h }) {
        if (!this.busy) return;
        const part = this.#age / HALF;
        const cover = this.#phase === 'closing' ? part : 1 - part;
        const reach = Math.hypot(w, h) / 2;
        ctx.fillStyle = C.ink;
        for (let y = 0; y < h; y += BLOCK) {
            for (let x = 0; x < w; x += BLOCK) {
                const far = Math.hypot(x + BLOCK / 2 - w / 2, y + BLOCK / 2 - h / 2) / reach;
                const size = Math.round(Math.min(1, Math.max(0, cover * 2 - 1 + far)) * BLOCK);
                const inset = Math.floor((BLOCK - size) / 2);
                if (size > 0) ctx.fillRect(x + inset, y + inset, size, size);
            }
        }
    }
}
