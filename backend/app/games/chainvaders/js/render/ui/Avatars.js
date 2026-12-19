import { C, SPECIES_TONES } from '../../config/Palette.js';
import { makeCanvas } from '../PixelCanvas.js';

/** Where a Steem avatar is served, as the platform shows them. */
export const avatarUrl = (steem) => `https://steemitimages.com/u/${encodeURIComponent(steem)}/avatar/small`;

/** The same player always gets the same colour. */
export function toneOf(name) {
    let sum = 0;
    for (const letter of name) sum = (sum * 31 + letter.codePointAt(0)) % 9973;
    return SPECIES_TONES[sum % SPECIES_TONES.length];
}

function loadImage(url) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(`no avatar at ${url}`));
        image.src = url;
    });
}

/** Smoothly made as small as a few game pixels: blown up with the rest, it is pixel art. */
function shrink(image, size) {
    const canvas = makeCanvas(size, size);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, size, size);
    return canvas;
}

/**
 * The players' Steem avatars as tiny portraits, each loaded once when it is
 * first needed. Until then, and for who has none, a tile with the initial.
 * They come from another site: the picture of the game cannot be read back
 * once one is drawn, which the game never does.
 */
export class Avatars {
    /** Steem name -> portrait, null while there is none */
    #portraits = new Map();
    #font;
    #size;
    #load;
    #shrink;

    /**
     * @param {{font: import('../Font.js').Font, size?: number, load?: (url: string) => Promise<Object>, shrink?: (image: Object, size: number) => Object}} parts
     *   load, shrink: the tests bring their own
     */
    constructor({ font, size = 9, load = loadImage, shrink: shrinkImage = shrink }) {
        this.#font = font;
        this.#size = size;
        this.#load = load;
        this.#shrink = shrinkImage;
    }

    get size() {
        return this.#size;
    }

    /** @param {string | null} steem */
    portrait(steem) {
        if (!steem) return null;
        if (!this.#portraits.has(steem)) this.#fetch(steem);
        return this.#portraits.get(steem);
    }

    #fetch(steem) {
        this.#portraits.set(steem, null);
        this.#load(avatarUrl(steem))
            .then((image) => this.#portraits.set(steem, this.#shrink(image, this.#size)))
            .catch(() => { /* no avatar: the tile stays */ });
    }

    /** @param {{name: string, steem: string | null}} player */
    draw(ctx, { name, steem }, x, y) {
        const size = this.#size;
        ctx.fillStyle = C.ink;
        ctx.fillRect(x - 1, y - 1, size + 2, size + 2);
        const portrait = this.portrait(steem);
        if (portrait) {
            ctx.drawImage(portrait, x, y);
            return;
        }
        const { main, dark } = toneOf(name);
        ctx.fillStyle = dark;
        ctx.fillRect(x, y, size, size);
        ctx.fillStyle = main;
        ctx.fillRect(x, y, size, size - 2);
        this.#font.draw(ctx, name.slice(0, 1).toUpperCase(), x + size / 2, y + 1, { align: 'center' });
    }
}
