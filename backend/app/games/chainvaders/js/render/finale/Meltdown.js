import { C, RAINBOW, SPECIES_TONES } from '../../config/Palette.js';
import { Blasts } from '../Blasts.js';
import { CORE_Y } from '../bossSprite.js';
import { mix } from '../colors.js';
import { disc, polar } from '../shapes.js';
import { outCubic, progress } from '../ui/ease.js';

const TWO_PI = Math.PI * 2;
const LENGTH = 200;
/** it comes to the middle and grows */
const ENTRY = 45;
const SCALE = 2;
/** the heart beats faster and faster */
const BEAT = { first: 26, last: 7 };
const RAY = { first: 34, every: 13, step: 4, grow: 0.11, turn: 0.012, dark: 0.45 };
const SPARKS = 46;
const WHITE = 22;
const MAX_TREMBLE = 5;
const HEART = ['#ff4fa0', C.gold, C.white];

/** First act: the queen comes apart from inside. Rays of light break out of her, until everything is white. */
export class Meltdown {
    length = LENGTH;
    #ship;
    #from;
    #layout;
    #audio;
    #blasts;
    #age = 0;
    /** ticks to the next beat */
    #wait = 0;
    #pulse = 0;

    /**
     * @param {Object} parts
     * @param {import('../bossSprite.js').Ship} parts.ship
     * @param {{x: number, y: number}} parts.from where she was at the end of the fight
     * @param {import('../../screens/Screen.js').App} parts.app
     */
    constructor({ ship, from, app }) {
        this.#ship = ship;
        this.#from = from;
        this.#layout = app.layout;
        this.#audio = app.audio;
        this.#blasts = new Blasts(app.sprites);
    }

    get #heat() {
        return this.#age / LENGTH;
    }

    get #place() {
        const { w, h } = this.#layout;
        const t = outCubic(progress(this.#age, 0, ENTRY));
        const { x, y } = this.#from;
        return { x: x + (w / 2 - x) * t, y: y + (h * 0.42 - y) * t };
    }

    tick() {
        this.#age++;
        this.#blasts.tick();
        this.#pulse = Math.max(0, this.#pulse - 1);
        if (--this.#wait > 0) return;
        this.#wait = Math.round(BEAT.first + (BEAT.last - BEAT.first) * this.#heat);
        this.#pulse = 4;
        this.#audio.play('meltdown', 1 + Math.floor(this.#heat * 10));
        const { x, y } = this.#place;
        const spread = (reach) => (Math.random() * 2 - 1) * reach;
        const at = { x: x + spread(44), y: y + spread(24) };
        this.#blasts.explode({ kind: 'normal', species: Math.floor(Math.random() * SPECIES_TONES.length) }, at, 1.4);
    }

    draw(ctx) {
        const place = this.#place;
        this.#drawRays(ctx, place);
        this.#drawSparks(ctx, place);
        this.#drawShip(ctx, place);
        this.#blasts.draw(ctx);
        const white = progress(this.#age, LENGTH - WHITE, WHITE);
        if (white === 0) return;
        disc(ctx, place.x, place.y, Math.round(white ** 2 * Math.hypot(this.#layout.w, this.#layout.h)), C.white);
    }

    #drawShip(ctx, { x, y }) {
        const { angry, flash } = this.#ship;
        const picture = this.#pulse > 1 ? flash : angry[Math.floor(this.#age / 5) % 2];
        const scale = 1 + (SCALE - 1) * outCubic(progress(this.#age, 0, ENTRY)) + this.#pulse * 0.03;
        const [w, h] = [picture.width * scale, picture.height * scale].map(Math.round);
        const tremble = () => (Math.random() * 2 - 1) * MAX_TREMBLE * this.#heat;
        ctx.drawImage(picture, Math.round(x - w / 2 + tremble()), Math.round(y - h / 2 + tremble()), w, h);
        this.#drawHeart(ctx, { x, y: y + CORE_Y * scale }, scale);
    }

    /** It burns brighter and brighter behind the glass. */
    #drawHeart(ctx, { x, y }, scale) {
        const radius = (3 + this.#heat * 5 + this.#pulse) * scale;
        HEART.forEach((color, i) => disc(ctx, x, y, Math.round(radius * (1 - i * 0.3)), color));
    }

    /** One more at a time, each of its own colour, wider far from the centre. */
    #drawRays(ctx, at) {
        const count = Math.max(0, Math.floor((this.#age - RAY.first) / RAY.every));
        const far = Math.hypot(this.#layout.w, this.#layout.h) * 0.6;
        for (let i = 0; i < count; i++) {
            const own = this.#age - RAY.first - (i + 1) * RAY.every;
            const reach = Math.min(far, own * 9);
            const angle = i * 2.4 + this.#age * RAY.turn;
            ctx.fillStyle = mix(RAINBOW[i % RAINBOW.length], C.ink, RAY.dark * (1 - this.#heat));
            for (let r = 10; r < reach; r += RAY.step) {
                const { x, y } = polar(at, r, angle);
                const size = 2 + Math.round(r * RAY.grow);
                ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
            }
        }
    }

    /** Everything around is sucked in. */
    #drawSparks(ctx, at) {
        const pull = progress(this.#age, ENTRY, LENGTH - ENTRY);
        if (pull === 0) return;
        for (let i = 0; i < SPARKS; i++) {
            const t = ((this.#age * (0.6 + pull) + i * 17) % 60) / 60;
            const { x, y } = polar(at, 150 * (1 - t) ** 1.5, (i * 2.4) % TWO_PI + t * 1.2);
            ctx.fillStyle = i % 3 === 0 ? C.white : C.gold;
            ctx.fillRect(Math.round(x), Math.round(y), t < 0.5 ? 2 : 1, t < 0.5 ? 2 : 1);
        }
    }
}
