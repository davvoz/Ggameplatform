/**
 * Fire and smoke, painted once as frames: explosions that swell, burn out
 * and break into smoke; muzzle flashes; smoke puffs; enemy plasma shots.
 */
import { RAMPS } from '../../config/Ramps.js';
import { hash, makeCanvas, paint } from '../pixels.js';

const FIRE = RAMPS.fire;
const SMOKE = RAMPS.smoke;

/** Lumpy noise in blocks of two pixels, so fire looks chunky, not grainy. */
const lump = (x, y, salt) => hash(Math.floor(x / 2), Math.floor(y / 2), salt) * 0.6 + hash(x, y, salt + 1) * 0.4;

/** The colour of one pixel of a blast, or null where it has burnt through. */
function blastPixel(d, noise, t, keep) {
    if (d + (noise - 0.5) * 0.55 > 1) return null;
    if (t > 0.45 && d < (t - 0.45) * 1.7 + (noise - 0.5) * 0.3) return null;
    if (t > 0.55 && keep < (t - 0.55) * 2.2) return null;
    const heat = (1 - d) * 1.5 * (1 - t) ** 1.2 + (noise - 0.5) * 0.35;
    if (heat > 0.95) return FIRE[5];
    if (heat > 0.7) return FIRE[4];
    if (heat > 0.48) return FIRE[3];
    if (heat > 0.3) return FIRE[2];
    if (heat > 0.16) return FIRE[1];
    return SMOKE[Math.min(SMOKE.length - 1, 1 + Math.floor(noise * 3))];
}

function paintFrame(size, t, salt, pixel) {
    const canvas = makeCanvas(size, size);
    const ctx = canvas.getContext('2d');
    const middle = size / 2;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const color = pixel(Math.hypot(x + 0.5 - middle, y + 0.5 - middle), x, y, t, salt);
            if (!color) continue;
            ctx.fillStyle = color;
            ctx.fillRect(x, y, 1, 1);
        }
    }
    return canvas;
}

/**
 * An explosion: a white core, a swelling fireball, a ring that opens, smoke.
 * @param {number} size pixels across at its widest
 * @param {number} count frames
 */
export function blastFrames(size, count, salt = 0) {
    return Array.from({ length: count }, (_, f) => {
        const t = f / (count - 1);
        const radius = (size / 2) * (0.3 + 0.7 * (1 - (1 - t) ** 2.5));
        return paintFrame(size, t, salt + f, (distance, x, y) => blastPixel(distance / radius, lump(x, y, salt), t, hash(x, y, salt + 9)));
    });
}

/** A puff of smoke that grows and thins out. */
export function smokeFrames(size, count, salt = 50) {
    return Array.from({ length: count }, (_, f) => {
        const t = f / (count - 1);
        const radius = (size / 2) * (0.45 + 0.55 * t);
        return paintFrame(size, t, salt, (distance, x, y) => {
            const noise = lump(x, y, salt);
            if (distance / radius + (noise - 0.5) * 0.6 > 1 || hash(x, y, salt + f) < t * 0.75) return null;
            const lit = (x + y) / size < 0.9 ? 1 : 0;
            return SMOKE[Math.min(SMOKE.length - 1, 1 + lit + (t < 0.3 ? 1 : 0))];
        });
    });
}

/** A muzzle flash: a hot star that fades to a spark. */
export function flashFrames() {
    const inks = { W: FIRE[5], y: FIRE[4], o: FIRE[3] };
    return [
        ['..y..', '.yWy.', 'yWWWy', '.yWy.', '..y..'],
        ['.....', '..o..', '.oyo.', '..o..', '.....'],
    ].map((rows) => paint(rows, inks));
}

/** An enemy plasma shot, two frames that throb: a white heart in a red glow. */
export function plasmaFrames() {
    const inks = { d: RAMPS.plasma[1], r: RAMPS.plasma[2], W: RAMPS.plasma[4] };
    return [
        ['.ddd.', 'drrrd', 'drWrd', 'drrrd', '.ddd.'],
        ['..d..', '.rrr.', 'drWWd', '.rrr.', '..d..'],
    ].map((rows) => paint(rows, inks));
}
