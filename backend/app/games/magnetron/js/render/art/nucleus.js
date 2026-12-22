/**
 * The last boss: a casing of dark gunmetal round a window, a core of light
 * that shows through it (at rest, glowing before a pulse, melting down), the
 * cracks that open in the casing in the meltdown, and the plates of its
 * shield, one picture for each way a plate can face.
 */
import { BOSSES } from '../../config/Bosses.js';
import { RAMPS } from '../../config/Ramps.js';
import { hash } from '../pixels.js';
import { Raster } from './raster.js';
import { shade } from './shade.js';

const SIZE = 36;
const MIDDLE = SIZE / 2;
const CORE_SIZE = 23;
/** turning steps of a plate: one picture each */
export const PLATE_STEPS = 32;
const RIVETS = 12;
const RIVET_RING = 14;

/** The casing: a ball of plates, a clamp at each corner, a vent housing at each pole, a round window in the middle. */
function casing() {
    const raster = new Raster(SIZE, SIZE).ellipse(MIDDLE, MIDDLE, 16, 16, 'c');
    for (const y of [9, 27]) raster.swap('c', 'C', (_, py) => Math.floor(py) === y);
    for (const x of [9, 27]) raster.swap('c', 'C', (px) => Math.floor(px) === x);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const cx = MIDDLE + sx * 11.5;
        const cy = MIDDLE + sy * 11.5;
        raster.polygon([[cx - 4 * sx, cy], [cx, cy - 4 * sy], [cx + 3 * sx, cy + 3 * sy]], 'a');
    }
    for (const { y } of BOSSES.nucleus.vents) {
        const top = y < 0 ? 0 : SIZE - 6;
        raster.rect(MIDDLE - 5, top, 10, 6, 'v');
        raster.rect(MIDDLE - 3, y < 0 ? 1 : SIZE - 3, 6, 2, 'k');
    }
    raster.ellipse(MIDDLE, MIDDLE, 12.2, 12.2, 'K');
    for (let i = 0; i < RIVETS; i++) {
        const angle = (i / RIVETS) * Math.PI * 2 + 0.26;
        const x = Math.floor(MIDDLE + Math.cos(angle) * RIVET_RING);
        const y = Math.floor(MIDDLE + Math.sin(angle) * RIVET_RING);
        if (raster.get(x, y) === 'c' || raster.get(x, y) === 'C') raster.set(x, y, 'r');
    }
    return shade(raster.rows(), {
        c: { ramp: RAMPS.casing, round: 7, tone: 2.4 },
        C: { ramp: RAMPS.casing, round: 7, tone: 1.4 },
        a: { ramp: RAMPS.casing, round: 2, volume: 'clamp', z: 1, tone: 3.4, contrast: 5 },
        v: { ramp: RAMPS.casing, round: 2, volume: 'vent', z: 1, tone: 3, contrast: 4 },
        k: { color: '#07061a' },
        K: { ramp: RAMPS.casing, round: 2, volume: 'window', concave: true, z: 2, tone: 1 },
        r: { ramp: RAMPS.casing, fixed: 5 },
    });
}

/** The core in its window: a ball of light with a swirl, lit from the top left. */
function core(ramp) {
    const c = CORE_SIZE / 2;
    const raster = new Raster(CORE_SIZE, CORE_SIZE).ellipse(c, c, 10.6, 10.6, 'o');
    for (let i = 0; i < 3; i++) {
        const turn = (i / 3) * Math.PI * 2;
        for (let t = 0; t < 1; t += 0.04) {
            const angle = turn + t * 2.6;
            const r = 2 + t * 7;
            raster.set(Math.floor(c + Math.cos(angle) * r), Math.floor(c + Math.sin(angle) * r), 'O');
        }
    }
    return shade(raster.rows(), {
        o: { ramp, round: 7, tone: 3.2, contrast: 4 },
        O: { ramp, round: 7, tone: 4.2, contrast: 4 },
    });
}

/** Cracks over the casing, from the window out: drawn glowing in the meltdown. */
function cracks() {
    const raster = new Raster(SIZE, SIZE);
    for (let i = 0; i < 6; i++) {
        let angle = (i / 6) * Math.PI * 2 + hash(i, 3, 9) * 0.8;
        let r = 12;
        while (r < 16) {
            raster.set(Math.floor(MIDDLE + Math.cos(angle) * r), Math.floor(MIDDLE + Math.sin(angle) * r), 'x');
            angle += (hash(i, Math.floor(r * 4), 4) - 0.5) * 0.35;
            r += 0.5;
        }
    }
    return shade(raster.rows(), { x: { ramp: RAMPS.melt, fixed: 3 } });
}

/** a plate's picture: square, its centre the plate's place on the ring */
const PLATE_BOX = 17;
/** half the plate's thickness across the ring, and half the angle it spans along it */
const PLATE_DEPTH = 3.2;
const PLATE_SPAN = 0.3;

/**
 * A plate of the shield facing this way: a piece of the ring itself, cut
 * between two radii and two angles round the nucleus, so that it bends with
 * the ring at any angle. A bright rim on its outer face, a dark one inside,
 * and an emitter in the middle of the outer face.
 */
function plateMask(facing) {
    const { ring } = BOSSES.nucleus.shield;
    const half = PLATE_BOX / 2;
    const cx = half - Math.cos(facing) * ring;
    const cy = half - Math.sin(facing) * ring;
    const raster = new Raster(PLATE_BOX, PLATE_BOX);
    raster.fill((x, y) => {
        const r = Math.hypot(x - cx, y - cy);
        const off = Math.abs(Math.atan2(Math.sin(Math.atan2(y - cy, x - cx) - facing), Math.cos(Math.atan2(y - cy, x - cx) - facing)));
        return Math.abs(r - ring) <= PLATE_DEPTH && off <= PLATE_SPAN;
    }, 'p');
    raster.swap('p', 't', (x, y) => Math.hypot(x - cx, y - cy) > ring + PLATE_DEPTH - 1.2);
    raster.swap('p', 'i', (x, y) => Math.hypot(x - cx, y - cy) < ring - PLATE_DEPTH + 1);
    const ex = Math.floor(half + Math.cos(facing) * 1.5);
    const ey = Math.floor(half + Math.sin(facing) * 1.5);
    return raster.set(ex, ey, 'e').set(ex + 1, ey, 'e').set(ex, ey + 1, 'e').set(ex + 1, ey + 1, 'e').rows();
}

/** The plate for each way it can face. */
function plates() {
    return Array.from({ length: PLATE_STEPS }, (_, step) => shade(plateMask((step / PLATE_STEPS) * Math.PI * 2), {
        p: { ramp: RAMPS.casing, round: 2, tone: 3, contrast: 4 },
        t: { ramp: RAMPS.casing, round: 2, tone: 4.4, contrast: 4 },
        i: { ramp: RAMPS.casing, round: 2, tone: 1.6, contrast: 4 },
        e: { ramp: RAMPS.core, fixed: 4 },
    }));
}

/** Which of the plate pictures faces this way. */
export function plateStep(angle) {
    const turn = angle / (Math.PI * 2);
    return ((Math.round(turn * PLATE_STEPS) % PLATE_STEPS) + PLATE_STEPS) % PLATE_STEPS;
}

export function nucleusArt() {
    return {
        body: casing(),
        core: { calm: core(RAMPS.core), hot: core(RAMPS.coreHot), melt: core(RAMPS.melt) },
        cracks: cracks(),
        plates: plates(),
    };
}
