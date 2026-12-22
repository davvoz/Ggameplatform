import { VIEW_H } from '../config/Tuning.js';

const BANNER_LIFE = 1.1;
const BANNER_TOP = 44;
const BANNER_GAP = 26;
const FLASH_LIFE = 0.25;

const alive = (item) => item.age < item.life;
/** seconds each frame of an explosion, a smoke puff, a muzzle flash stays */
const BLAST_FRAME = 0.055;
const SMOKE_FRAME = 0.12;
const FLASH_FRAME = 0.04;
/** px/s smoke rises and drifts back with the flight */
const SMOKE_RISE = -10;
const SMOKE_DRIFT = -14;

/** Integer zoom of a banner: it lands big and settles, like a stamp. */
function bannerScale(age) {
    if (age < 0.05) return 4;
    if (age < 0.1) return 3;
    return 2;
}

/**
 * Short-lived eye candy: explosions, smoke, muzzle flashes, sparks, debris,
 * rings, rising words, banners across the screen, flashes, screen shake and
 * hit-stop. Pure decoration, so it may use Math.random.
 *
 * While `calm` is on (the demo behind the title) the loud parts are skipped:
 * no banners, no flashes, no hit-stop. The player's options can turn the
 * shake off and soften or stop the flashes.
 */
export class Effects {
    #art;
    /** frame-by-frame animations: explosions, smoke, flashes */
    #clips = [];
    #sparks = [];
    #rings = [];
    #words = [];
    #banners = [];
    #flash = null;
    #later = [];
    shake = 0;
    /** seconds the play should stand still for, to feel a big blow */
    frozen = 0;
    calm = false;
    /** whether the screen shakes at all */
    shaking = true;
    /** how strong the flashes are: 0 for none */
    flashes = 1;

    /** @param {{blasts: Record<string, HTMLCanvasElement[]>, smoke: HTMLCanvasElement[], muzzle: HTMLCanvasElement[]}} art */
    constructor(art) {
        this.#art = art;
    }

    clear() {
        this.#clips = [];
        this.#sparks = [];
        this.#rings = [];
        this.#words = [];
        this.#banners = [];
        this.#flash = null;
        this.#later = [];
        this.shake = 0;
        this.frozen = 0;
    }

    /**
     * @param {{x: number, y: number, count: number, colors: string[], speed?: number, life?: number, size?: number, gravity?: number}} burst
     * size 3 and some gravity make falling debris
     */
    burst({ x, y, count, colors, speed = 60, life = 0.5, size = 2, gravity = 0 }) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const pace = speed * (0.3 + Math.random() * 0.7);
            this.#sparks.push({
                x, y, vx: Math.cos(angle) * pace - speed * 0.3, vy: Math.sin(angle) * pace - gravity * 0.25,
                life: life * (0.6 + Math.random() * 0.4), age: 0, color: colors[i % colors.length], size, gravity,
            });
        }
    }

    /**
     * An explosion: a fireball that swells, burns out and breaks into smoke.
     * @param {'small'|'medium'|'large'} size
     */
    explode(x, y, size = 'small') {
        this.#clip(this.#art.blasts[size], x, y, BLAST_FRAME);
    }

    /** A puff of smoke that rises and drifts back. */
    puff(x, y) {
        this.#clip(this.#art.smoke, x, y, SMOKE_FRAME, { vx: SMOKE_DRIFT, vy: SMOKE_RISE });
    }

    /** The flash at a gun's muzzle as a shot leaves it, and a wisp of smoke. */
    muzzle(x, y) {
        this.#clip(this.#art.muzzle, x, y, FLASH_FRAME);
        this.#clip(this.#art.smoke, x, y, SMOKE_FRAME * 0.6, { vx: SMOKE_DRIFT, vy: SMOKE_RISE });
    }

    #clip(frames, x, y, step, { vx = 0, vy = 0 } = {}) {
        this.#clips.push({ frames, x, y, vx, vy, step, age: 0, life: frames.length * step });
    }

    /** A circle that grows and fades; thick and slow for shock waves. */
    ring(x, y, color, size = 14, { life = 0.35, thick = 1 } = {}) {
        this.#rings.push({ x, y, color, size, age: 0, life, thick });
    }

    /** A word that rises and fades; scale 2 for the big ones. */
    word(x, y, text, color, scale = 1) {
        this.#words.push({ x, y, text, color, scale, age: 0, life: 0.8 + scale * 0.2 });
    }

    /**
     * Big words across the middle of the screen, on a band. One band for each
     * `slot`: a new banner takes the place of the last one in the same slot.
     */
    banner(text, color, slot = 'main') {
        if (this.calm) return;
        const banner = { text, color, slot, age: 0, life: BANNER_LIFE };
        const at = this.#banners.findIndex((one) => one.slot === slot);
        if (at >= 0) this.#banners[at] = banner;
        else this.#banners.push(banner);
    }

    /** The whole screen lights up in a colour and fades. */
    flash(color, strength = 0.5) {
        if (this.calm || this.flashes <= 0) return;
        this.#flash = { color, strength: strength * this.flashes, age: 0, life: FLASH_LIFE };
    }

    /** Hit-stop: the play holds still for a moment. */
    freeze(seconds) {
        if (!this.calm) this.frozen = Math.max(this.frozen, seconds);
    }

    /** Runs `show` a little later: blasts that follow one another. */
    after(seconds, show) {
        this.#later.push({ at: seconds, show });
    }

    kick(amount) {
        if (this.shaking) this.shake = Math.max(this.shake, amount);
    }

    update(dt) {
        for (const spark of this.#sparks) {
            spark.age += dt;
            spark.vy += spark.gravity * dt;
            spark.x += spark.vx * dt;
            spark.y += spark.vy * dt;
        }
        for (const clip of this.#clips) {
            clip.x += clip.vx * dt;
            clip.y += clip.vy * dt;
        }
        for (const list of [this.#clips, this.#rings, this.#words, this.#banners]) for (const item of list) item.age += dt;
        this.#clips = this.#clips.filter(alive);
        this.#sparks = this.#sparks.filter(alive);
        this.#rings = this.#rings.filter(alive);
        this.#words = this.#words.filter(alive);
        this.#banners = this.#banners.filter(alive);
        if (this.#flash) this.#flash.age += dt;
        if (this.#flash && !alive(this.#flash)) this.#flash = null;
        this.#runLater(dt);
        this.shake = Math.max(0, this.shake - dt * 14);
        this.frozen = Math.max(0, this.frozen - dt);
    }

    #runLater(dt) {
        const due = [];
        for (const item of this.#later) {
            item.at -= dt;
            if (item.at <= 0) due.push(item);
        }
        this.#later = this.#later.filter((item) => item.at > 0);
        for (const item of due) item.show();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {import('./Font.js').Font} font
     * @param {number} width of the view: words stay inside it
     */
    draw(ctx, font, width) {
        this.#drawClips(ctx);
        this.#drawRings(ctx);
        this.#drawSparks(ctx);
        this.#drawWords(ctx, font, width);
        this.#drawBanners(ctx, font, width);
        this.#drawFlash(ctx, width);
        ctx.globalAlpha = 1;
    }

    #drawClips(ctx) {
        for (const clip of this.#clips) {
            const image = clip.frames[Math.min(clip.frames.length - 1, Math.floor(clip.age / clip.step))];
            ctx.drawImage(image, Math.round(clip.x - image.width / 2), Math.round(clip.y - image.height / 2));
        }
    }

    #drawRings(ctx) {
        for (const ring of this.#rings) {
            const share = ring.age / ring.life;
            ctx.globalAlpha = 1 - share;
            ctx.strokeStyle = ring.color;
            ctx.lineWidth = ring.thick;
            ctx.beginPath();
            ctx.arc(Math.round(ring.x), Math.round(ring.y), 2 + ring.size * share, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.lineWidth = 1;
        ctx.globalAlpha = 1;
    }

    #drawSparks(ctx) {
        for (const spark of this.#sparks) {
            ctx.fillStyle = spark.color;
            const size = spark.age < spark.life * 0.5 ? spark.size : Math.max(1, spark.size - 1);
            ctx.fillRect(Math.round(spark.x), Math.round(spark.y), size, size);
        }
    }

    #drawWords(ctx, font, width) {
        for (const word of this.#words) {
            const rise = Math.min(1, word.age / 0.3) * 10;
            ctx.globalAlpha = Math.min(1, (word.life - word.age) * 4);
            const half = font.measure(word.text, word.scale) / 2 + 2;
            const x = Math.min(width - half, Math.max(half, word.x));
            font.draw(ctx, word.text, x, word.y - rise, { color: word.color, align: 'center', scale: word.scale });
        }
        ctx.globalAlpha = 1;
    }

    /** A dark band opens from the middle, the words land on it, then all fades. */
    #drawBanners(ctx, font, width) {
        this.#banners.forEach((banner, i) => {
            const y = BANNER_TOP + i * BANNER_GAP;
            const open = Math.min(1, banner.age / 0.12);
            const span = Math.round(width * open);
            ctx.globalAlpha = Math.min(1, (banner.life - banner.age) * 4);
            ctx.fillStyle = 'rgba(7, 6, 26, 0.45)';
            ctx.fillRect(Math.round((width - span) / 2), y - 4, span, 22);
            ctx.fillStyle = banner.color;
            ctx.fillRect(Math.round((width - span) / 2), y - 5, span, 1);
            ctx.fillRect(Math.round((width - span) / 2), y + 18, span, 1);
            let scale = bannerScale(banner.age);
            while (scale > 1 && font.measure(banner.text, scale) > width - 8) scale -= 1;
            const top = y + 7 - Math.round((7 * scale) / 2);
            font.draw(ctx, banner.text, width / 2, top, { color: banner.color, align: 'center', scale });
        });
        ctx.globalAlpha = 1;
    }

    #drawFlash(ctx, width) {
        if (!this.#flash) return;
        const { color, strength, age, life } = this.#flash;
        ctx.globalAlpha = strength * (1 - age / life);
        ctx.fillStyle = color;
        ctx.fillRect(-8, -8, width + 16, VIEW_H + 16);
        ctx.globalAlpha = 1;
    }
}
