/**
 * The bosses, facing left. Each body has the sockets of its moving parts in
 * the places the rules use (see the parts in BOSSES): the warden's guns turn on their
 * mount, the hive's drones come out of its maws, the ram's horn leads.
 */
import { BOSSES } from '../../config/Bosses.js';
import { RAMPS } from '../../config/Ramps.js';
import { barrelArt } from './enemies.js';
import { hash } from '../pixels.js';
import { nucleusArt } from './nucleus.js';
import { Raster } from './raster.js';
import { shade } from './shade.js';

/** A part's place in a body picture, from its place relative to the boss centre. */
const spot = (raster, { x, y }) => [Math.floor(raster.w / 2) + x, Math.floor(raster.h / 2) + y];

function warden() {
    const { mounts, eye } = BOSSES.warden;
    const raster = new Raster(38, 34)
        .polygon([[27, 4], [38, 0], [33, 10]], 's')
        .polygon([[27, 30], [38, 34], [33, 24]], 's')
        .ellipse(20, 17, 15, 15, 'o')
        .polygon([[8, 7], [19, 1], [31, 4], [29, 9], [15, 10]], 'a')
        .polygon([[8, 27], [19, 33], [31, 30], [29, 25], [15, 24]], 'a');
    const [ex, ey] = spot(raster, eye);
    const [mx, my] = spot(raster, mounts[1]);
    raster.ellipse(ex + 0.5, ey + 0.5, 6, 5, 'K').ellipse(ex + 0.5, ey + 0.5, 4.5, 3.6, 'E');
    raster.ellipse(mx + 0.5, my + 0.5, 5, 5, 'k');
    for (const y of [12, 17, 22]) raster.set(31, y, 'g').set(32, y, 'g');
    return shade(raster.rows(), {
        o: { ramp: RAMPS.warden, round: 7, tone: 2.6 },
        s: { ramp: RAMPS.warden, round: 2, volume: 'spike', tone: 2 },
        a: { ramp: RAMPS.metal, round: 2, volume: 'plate', z: 1, tone: 2.8, contrast: 5 },
        K: { ramp: RAMPS.metal, round: 2, volume: 'socket', z: 2, tone: 1.4 },
        E: { ramp: RAMPS.eye, round: 3, volume: 'eye', z: 3, tone: 1.3, contrast: 2 },
        k: { ramp: RAMPS.metal, round: 3, volume: 'mount', z: 2, tone: 2.2 },
        g: { ramp: RAMPS.fire, fixed: 3 },
    });
}

/** The cap over a barrel's pivot. */
function hub() {
    return shade(new Raster(5, 5).ellipse(2.5, 2.5, 2.5, 2.5, 'k').set(2, 2, 'r').rows(), {
        k: { ramp: RAMPS.metal, round: 3, tone: 2.6 },
        r: { ramp: RAMPS.plasma, fixed: 2 },
    });
}

function hive() {
    const { maws } = BOSSES.hive;
    const raster = new Raster(36, 38).ellipse(19, 19, 15, 17.5, 'g');
    for (const y of [6, 12, 25, 31]) raster.swap('g', 'G', (_, py) => Math.floor(py) === y);
    for (let y = 3, line = 0; y < 36; y += 5, line++) {
        for (let x = 7 + (line % 2) * 3; x < 33; x += 6) {
            const inside = raster.get(x, y) === 'g' && raster.get(x + 1, y + 1) === 'g';
            if (inside && hash(x, y, 5) > 0.25) raster.set(x, y, 'h').set(x + 1, y, 'h').set(x, y + 1, 'h').set(x + 1, y + 1, 'h');
        }
    }
    for (const maw of maws) {
        const [x, y] = spot(raster, maw);
        raster.ellipse(x + 0.5, y + 0.5, 3.6, 3.6, 'm').ellipse(x + 0.5, y + 0.5, 2.6, 2.6, 'L');
        raster.set(x - 1, y, 'k').set(x, y, 'k').set(x + 1, y, 'k');
    }
    return shade(raster.rows(), {
        g: { ramp: RAMPS.hive, round: 8, tone: 2.6 },
        G: { ramp: RAMPS.hive, round: 8, tone: 1.6 },
        h: { ramp: RAMPS.hive, round: 1, volume: 'cell', concave: true, tone: 1.8 },
        m: { ramp: RAMPS.flesh, round: 1, volume: 'lip', z: 1, tone: 2.4 },
        L: { ramp: RAMPS.flesh, round: 2, volume: 'lid', z: 2, tone: 2.2 },
        k: { color: '#14040e' },
    });
}

/** A maw half open and wide open: flesh round a dark throat, a glow inside. */
function mawArt(open) {
    const r = open ? 3.4 : 2.4;
    const size = 9;
    const raster = new Raster(size, size).ellipse(4.5, 4.5, r + 0.9, r + 0.9, 'm').ellipse(4.5, 4.5, r, r, 'k');
    if (open) raster.ellipse(4.5, 4.5, 1.4, 1.4, 'y');
    return shade(raster.rows(), {
        m: { ramp: RAMPS.flesh, round: 1, tone: 3 },
        k: { color: '#14040e' },
        y: { ramp: RAMPS.drone, fixed: 3 },
    });
}

function ram() {
    const raster = new Raster(40, 30)
        .rect(35, 7, 5, 6, 'n').rect(35, 17, 5, 6, 'n')
        .polygon([[10, 8], [26, 2], [36, 6], [38, 15], [36, 24], [26, 28], [10, 22]], 't')
        .polygon([[0, 15], [15, 8], [15, 22]], 's')
        .polygon([[14, 7], [26, 3], [34, 7], [24, 10]], 'a')
        .polygon([[14, 23], [26, 27], [34, 23], [24, 20]], 'a')
        .rect(18, 14, 7, 2, 'E');
    for (const x of [4, 8, 12]) raster.swap('s', 'S', (px) => Math.floor(px) === x);
    return shade(raster.rows(), {
        t: { ramp: RAMPS.ram, round: 5, tone: 2.6 },
        s: { ramp: RAMPS.bone, round: 3, volume: 'horn', z: 1, tone: 2.6, contrast: 5 },
        S: { ramp: RAMPS.bone, fixed: 1 },
        a: { ramp: RAMPS.ram, round: 2, volume: 'plate', z: 1, tone: 3.2, contrast: 5 },
        n: { ramp: RAMPS.metal, round: 1, volume: 'jet', tone: 2.2 },
        E: { ramp: RAMPS.plasma, fixed: 2 },
    });
}

/** The tempest's eye: a round storm core with a dark pupil; its vanes are drawn turning by the view. */
function tempest() {
    const raster = new Raster(30, 30)
        .ellipse(15, 15, 11, 11, 'o')
        .ellipse(15, 15, 7, 7, 'r')
        .ellipse(15, 15, 4, 4, 'E')
        .ellipse(15, 15, 1.6, 1.6, 'k');
    for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 + 0.3;
        raster.set(Math.round(15 + Math.cos(angle) * 9), Math.round(15 + Math.sin(angle) * 9), 'g');
    }
    return shade(raster.rows(), {
        o: { ramp: RAMPS.tempest, round: 6, tone: 2.4 },
        r: { ramp: RAMPS.tempest, round: 3, volume: 'ring', z: 1, tone: 3.2, contrast: 5 },
        E: { ramp: RAMPS.eye, round: 2, volume: 'eye', z: 2, tone: 1.3, contrast: 2 },
        k: { color: '#14040e' },
        g: { ramp: RAMPS.plasma, fixed: 3 },
    });
}

/** A sentry: an armoured pod with a visor and two fins; its gun turns on its own. */
function sentry() {
    const { mount } = BOSSES.sentry;
    const raster = new Raster(26, 24)
        .polygon([[14, 2], [24, 0], [20, 7]], 'f')
        .polygon([[14, 22], [24, 24], [20, 17]], 'f')
        .ellipse(13, 12, 11, 10, 'o')
        .polygon([[4, 6], [12, 2], [21, 5], [19, 8], [9, 9]], 'a')
        .polygon([[4, 18], [12, 22], [21, 19], [19, 16], [9, 15]], 'a')
        .rect(16, 10, 6, 4, 'v');
    const [mx, my] = spot(raster, mount);
    raster.ellipse(mx + 0.5, my + 0.5, 4, 4, 'k');
    return shade(raster.rows(), {
        o: { ramp: RAMPS.sentry, round: 6, tone: 2.6 },
        f: { ramp: RAMPS.sentry, round: 1, volume: 'fin', tone: 1.8 },
        a: { ramp: RAMPS.metal, round: 2, volume: 'plate', z: 1, tone: 2.8, contrast: 5 },
        v: { ramp: RAMPS.plasma, round: 1, volume: 'visor', z: 2, tone: 2.6 },
        k: { ramp: RAMPS.metal, round: 3, volume: 'mount', z: 2, tone: 2.2 },
    });
}

/** The minelayer: a long freighter, cargo stripes, a bay at the bow, engines astern, a gun on its back. */
function minelayer() {
    const { bay, mount } = BOSSES.minelayer;
    const raster = new Raster(42, 30)
        .rect(36, 8, 6, 5, 'n').rect(36, 17, 6, 5, 'n')
        .polygon([[2, 15], [8, 6], [36, 5], [38, 15], [36, 25], [8, 24]], 'h')
        .polygon([[10, 7], [34, 6], [34, 10], [10, 10]], 'a')
        .polygon([[10, 20], [34, 20], [34, 24], [10, 23]], 'a');
    for (const x of [14, 20, 26, 32]) raster.swap('h', 'c', (px, py) => Math.floor(px) >= x && Math.floor(px) < x + 3 && py > 11 && py < 19);
    const [bx, by] = spot(raster, bay);
    raster.rect(bx - 1, by - 4, 4, 8, 'K');
    const [mx, my] = spot(raster, mount);
    raster.ellipse(mx + 0.5, my + 0.5, 3.6, 3.6, 'k');
    return shade(raster.rows(), {
        h: { ramp: RAMPS.minelayer, round: 5, tone: 2.6 },
        c: { ramp: RAMPS.hazard, round: 1, volume: 'stripe', z: 1, tone: 1.6 },
        a: { ramp: RAMPS.minelayer, round: 2, volume: 'plate', z: 1, tone: 3.2, contrast: 5 },
        n: { ramp: RAMPS.metal, round: 1, volume: 'jet', tone: 2.2 },
        K: { ramp: RAMPS.metal, round: 1, volume: 'bay', z: 2, tone: 1 },
        k: { ramp: RAMPS.metal, round: 3, volume: 'mount', z: 2, tone: 2.2 },
    });
}

/** The forge: an iron furnace with a molten mouth, two chimneys and a gun under the mouth. */
function forge(hot) {
    const { mount } = BOSSES.forge;
    const raster = new Raster(46, 42)
        .rect(28, 0, 6, 10, 'c').rect(37, 2, 5, 9, 'c')
        .polygon([[4, 12], [12, 6], [42, 8], [46, 21], [42, 36], [12, 38], [4, 30]], 'i')
        .polygon([[8, 13], [16, 9], [40, 10], [40, 14], [14, 15]], 'a')
        .polygon([[8, 31], [16, 34], [40, 33], [40, 29], [14, 28]], 'a')
        .ellipse(16, 20.5, 8, 6, 'm')
        .ellipse(15, 20.5, 5.5, 3.6, 'L');
    for (const y of [18, 24]) for (let x = 26; x < 40; x += 4) raster.set(x, y, 'r').set(x + 1, y, 'r');
    const [mx, my] = spot(raster, mount);
    raster.ellipse(mx + 0.5, my + 6.5, 3.6, 3.6, 'k');
    return shade(raster.rows(), {
        i: { ramp: RAMPS.forge, round: 6, tone: 2.6 },
        a: { ramp: RAMPS.forge, round: 2, volume: 'plate', z: 1, tone: 3.4, contrast: 5 },
        c: { ramp: RAMPS.forge, round: 2, volume: 'chimney', tone: 2 },
        m: { ramp: RAMPS.metal, round: 2, volume: 'mouth', z: 1, tone: 1.2 },
        L: { ramp: hot ? RAMPS.coreHot : RAMPS.melt, round: 3, volume: 'fire', z: 2, tone: 3.4, contrast: 2 },
        r: { ramp: RAMPS.fire, fixed: 2 },
        k: { ramp: RAMPS.metal, round: 3, volume: 'mount', z: 2, tone: 2.2 },
    });
}

export function bossArt() {
    return {
        warden: { body: warden(), hub: hub(), barrels: barrelArt(BOSSES.warden.mounts[0].length, 3) },
        hive: { body: hive(), maw: { half: mawArt(false), open: mawArt(true) } },
        ram: { body: ram() },
        nucleus: nucleusArt(),
        tempest: { body: tempest() },
        sentry: { body: sentry(), barrels: barrelArt(BOSSES.sentry.mount.length, 3), hub: hub() },
        minelayer: { body: minelayer(), barrels: barrelArt(BOSSES.minelayer.mount.length, 3), hub: hub() },
        forge: { body: forge(false), hot: forge(true), barrels: barrelArt(BOSSES.forge.mount.length, 4), hub: hub() },
    };
}
