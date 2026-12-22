/**
 * The small enemies, facing left. Parts that move on their own (eyes, gun
 * barrels, tentacles) are not in the body: the views draw them on top.
 */
import { RAMPS } from '../../config/Ramps.js';
import { Raster } from './raster.js';
import { shade } from './shade.js';

/** steps of a turning gun barrel round a full circle */
export const BARREL_STEPS = 32;

/** A one-eyed pod: the eye looks at the ship, fins at the back. */
function drone() {
    const rows = new Raster(15, 13)
        .polygon([[9, 2], [14, 0], [13, 4]], 'f')
        .polygon([[9, 11], [14, 13], [13, 9]], 'f')
        .ellipse(7, 6.5, 6, 5, 'b')
        .rect(13, 5, 2, 3, 'n')
        .ellipse(5, 6.5, 2.6, 2.6, 'E')
        .rows();
    return shade(rows, {
        b: { ramp: RAMPS.drone, round: 4, z: 1, tone: 2.6 },
        f: { ramp: RAMPS.drone, round: 1, volume: 'fin', tone: 1.8 },
        n: { ramp: RAMPS.metal, round: 1, volume: 'jet', tone: 2.4 },
        E: { ramp: RAMPS.eye, round: 2, volume: 'eye', z: 2, tone: 1.2, contrast: 2 },
    });
}

/** A jelly: a dome with a frilled rim; its tentacles are drawn moving. */
function waver() {
    const rows = new Raster(13, 9)
        .ellipse(6.5, 6, 6.5, 6, 'p')
        .rect(0, 7, 13, 2, '.')
        .rect(1, 6, 11, 2, 'P')
        .set(3, 4, 'k').set(7, 4, 'k').set(3, 3, 'g').set(7, 3, 'g')
        .rows();
    return shade(rows, {
        p: { ramp: RAMPS.waver, round: 4, z: 1, tone: 2.8 },
        P: { ramp: RAMPS.waver, round: 1, volume: 'frill', tone: 1.8 },
        k: { color: '#1a0618' },
        g: { color: '#ffffff' },
    });
}

/** A gun pod: an armoured shell and a glass dome; the barrel turns apart. */
function gunner() {
    const rows = new Raster(15, 13)
        .polygon([[10, 1], [15, 2], [12, 5]], 'f')
        .polygon([[10, 12], [15, 11], [12, 8]], 'f')
        .ellipse(7.5, 6.5, 6.5, 5.5, 'o')
        .rect(1, 6, 13, 2, 'a')
        .ellipse(9, 4, 2.5, 2, 'd')
        .ellipse(4, 6.5, 2.5, 2.5, 'k')
        .rows();
    return shade(rows, {
        o: { ramp: RAMPS.gunner, round: 4, z: 1, tone: 2.6 },
        f: { ramp: RAMPS.gunner, round: 1, volume: 'fin', tone: 1.6 },
        a: { ramp: RAMPS.metal, round: 1, volume: 'band', z: 2, tone: 2.6 },
        d: { ramp: RAMPS.glass, round: 2, volume: 'dome', z: 3, tone: 2.6, contrast: 5 },
        k: { ramp: RAMPS.metal, round: 2, volume: 'mount', z: 4, tone: 2 },
    });
}

/** The big one: a core under armour plates, a visor, and twin jets. */
function tank(cracked) {
    const raster = new Raster(23, 19)
        .rect(19, 5, 4, 3, 'n').rect(19, 11, 4, 3, 'n')
        .ellipse(11, 9.5, 10, 8.5, 't')
        .polygon([[3, 4], [10, 0], [19, 2], [19, 6], [8, 6]], 'a')
        .polygon([[3, 15], [10, 19], [19, 17], [19, 13], [8, 13]], 'a')
        .rect(2, 8, 7, 3, 'v');
    if (cracked) {
        for (const [x, y] of [[11, 2], [12, 3], [12, 4], [13, 5], [6, 15], [7, 14], [8, 14], [15, 16], [15, 15]]) raster.set(x, y, 'x');
        raster.set(13, 4, 'e').set(8, 15, 'e');
    }
    return shade(raster.rows(), {
        t: { ramp: RAMPS.tank, round: 5, tone: 2.4 },
        a: { ramp: RAMPS.tank, round: 2, volume: 'plate', z: 1, tone: 3, contrast: 5 },
        v: { ramp: RAMPS.plasma, round: 1, volume: 'visor', z: 2, tone: 2.6 },
        n: { ramp: RAMPS.metal, round: 1, volume: 'jet', tone: 2.2 },
        x: { ramp: RAMPS.tank, fixed: 0 },
        e: { ramp: RAMPS.fire, fixed: 3 },
    });
}

/** A sea mine: a dark round shell, eight spikes, a lamp in the middle that blinks (drawn by the view). */
function mine() {
    const raster = new Raster(15, 15).ellipse(7.5, 7.5, 5, 5, 'm');
    for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        for (let r = 5; r <= 7; r++) raster.set(Math.round(7 + Math.cos(angle) * r), Math.round(7 + Math.sin(angle) * r), 's');
    }
    raster.ellipse(7.5, 7.5, 2, 2, 'k');
    return shade(raster.rows(), {
        m: { ramp: RAMPS.mine, round: 4, z: 1, tone: 2.4 },
        s: { ramp: RAMPS.metal, round: 1, volume: 'spike', tone: 3 },
        k: { ramp: RAMPS.metal, round: 1, volume: 'lamp', z: 2, tone: 1.4 },
    });
}

/** A needle: a long nose pointing left, a slit eye, fins and a nozzle at the back. */
function lancer() {
    const raster = new Raster(19, 11)
        .polygon([[12, 1], [18, 0], [16, 4]], 'f')
        .polygon([[12, 10], [18, 11], [16, 7]], 'f')
        .polygon([[0, 5.5], [8, 2.5], [17, 3.5], [17, 7.5], [8, 8.5]], 'b')
        .rect(17, 4, 2, 3, 'n')
        .rect(6, 5, 4, 1, 'E');
    return shade(raster.rows(), {
        b: { ramp: RAMPS.lancer, round: 2, z: 1, tone: 2.8, contrast: 5 },
        f: { ramp: RAMPS.lancer, round: 1, volume: 'fin', tone: 1.8 },
        n: { ramp: RAMPS.metal, round: 1, volume: 'jet', tone: 2.4 },
        E: { ramp: RAMPS.plasma, fixed: 3 },
    });
}

/** A jelly of two lobes with a seam down the middle: it splits along it. Two eyes, one a lobe. */
function splitter() {
    const raster = new Raster(19, 17)
        .ellipse(9.5, 5.5, 8, 5, 'p')
        .ellipse(9.5, 11.5, 8, 5, 'P')
        .rect(2, 8, 16, 1, 'z')
        .set(5, 5, 'k').set(5, 11, 'k').set(5, 4, 'g').set(5, 10, 'g');
    return shade(raster.rows(), {
        p: { ramp: RAMPS.splitter, round: 4, z: 1, tone: 2.8, volume: 'top' },
        P: { ramp: RAMPS.splitter, round: 4, z: 1, tone: 2.6, volume: 'bottom' },
        z: { ramp: RAMPS.splitter, fixed: 1 },
        k: { color: '#0c1404' },
        g: { color: '#ffffff' },
    });
}

/** A splitter's young: a small lobe with one eye. */
function mite() {
    const raster = new Raster(9, 7).ellipse(4.5, 3.5, 4, 3, 'p').set(2, 3, 'k').set(2, 2, 'g');
    return shade(raster.rows(), {
        p: { ramp: RAMPS.splitter, round: 2, tone: 3 },
        k: { color: '#0c1404' },
        g: { color: '#ffffff' },
    });
}

const LIGHT_FROM = [-0.62, -0.78];
const BARREL_MATERIALS = {
    l: { ramp: RAMPS.metal, fixed: 4 },
    m: { ramp: RAMPS.metal, fixed: 3 },
    d: { ramp: RAMPS.metal, fixed: 1 },
    M: { ramp: RAMPS.bone, fixed: 3 },
};

/** The letter of one pixel of a barrel pointing along (cos, sin), or '.' off it. */
function barrelLetter(dx, dy, cos, sin, length, thick) {
    const along = dx * cos + dy * sin;
    const across = -dx * sin + dy * cos;
    const muzzle = along > length - 2;
    if (along < -1 || along > length || Math.abs(across) > thick / 2 + (muzzle ? 0.8 : 0)) return '.';
    if (muzzle) return 'M';
    if (Math.abs(across) < 0.5) return 'm';
    const facing = Math.sign(across) * (-sin * LIGHT_FROM[0] + cos * LIGHT_FROM[1]);
    return facing > 0 ? 'l' : 'd';
}

/**
 * A gun barrel turned to every step of a circle, drawn straight at each angle
 * (a turned picture would break up): a lit side, a dark side, a bright muzzle.
 * Its pivot is the centre of each picture, its muzzle `length` pixels away.
 * @param {number} length
 * @param {number} thick
 */
export function barrelArt(length, thick = 3) {
    const size = length * 2 + 3;
    const middle = size / 2;
    return Array.from({ length: BARREL_STEPS }, (_, i) => {
        const angle = (i / BARREL_STEPS) * Math.PI * 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const rows = Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => barrelLetter(x + 0.5 - middle, y + 0.5 - middle, cos, sin, length, thick)).join(''));
        return shade(rows, BARREL_MATERIALS);
    });
}

/** Which of the barrel pictures points along an angle. */
export function barrelStep(angle) {
    const turn = ((angle / (Math.PI * 2)) % 1 + 1) % 1;
    return Math.round(turn * BARREL_STEPS) % BARREL_STEPS;
}

/**
 * Each enemy's body, and where its moving parts go, in pixels of the mask
 * (the picture has a one-pixel outline round it).
 */
export function enemyArt() {
    return {
        drone: { body: drone(), eye: { x: 4, y: 5 }, jet: { x: 14, y: 6 } },
        waver: { body: waver(), tentacles: { y: 8, xs: [2, 5, 8, 11] } },
        gunner: { body: gunner() },
        tank: { body: tank(false), cracked: tank(true), jets: [{ x: 22, y: 6 }, { x: 22, y: 12 }] },
        mine: { body: mine(), lamp: { x: 7, y: 7 } },
        lancer: { body: lancer(), jet: { x: 19, y: 5 } },
        splitter: { body: splitter() },
        mite: { body: mite() },
    };
}
