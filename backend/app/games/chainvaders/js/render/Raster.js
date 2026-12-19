import { makeCanvas } from './PixelCanvas.js';

/** A picture written in memory and turned into a canvas at once: painting a new one must not slow a frame. */
export class Raster {
    #w;
    #h;
    #image;
    #pixels;

    constructor(w, h) {
        this.#w = w;
        this.#h = h;
        this.#image = new ImageData(w, h);
        this.#pixels = new Uint32Array(this.#image.data.buffer);
    }

    /** A rectangle of whole pixels; what is outside the picture is left out. */
    rect(x, y, w, h, color) {
        const pixel = toPixel(color);
        const from = Math.max(0, x);
        const to = Math.min(this.#w, x + w);
        if (to <= from) return;
        for (let row = Math.max(0, y); row < Math.min(this.#h, y + h); row++) {
            this.#pixels.fill(pixel, row * this.#w + from, row * this.#w + to);
        }
    }

    toCanvas() {
        const canvas = makeCanvas(this.#w, this.#h);
        canvas.getContext('2d').putImageData(this.#image, 0, 0);
        return canvas;
    }
}

/** '#rrggbb' to an opaque pixel as image data stores it (alpha, blue, green, red). */
function toPixel(hex) {
    const [red, green, blue] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
    return new Uint32Array(new Uint8ClampedArray([red, green, blue, 255]).buffer)[0];
}
