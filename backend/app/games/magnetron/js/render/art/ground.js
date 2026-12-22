/**
 * What stands on the ground: the guns, the hangars, the bastion, and the
 * wedge of the fork. Each is drawn standing on a floor; the ones that hang
 * from a ceiling are the same mask turned upside down and shaded again, so
 * the light still comes from the top left.
 *
 * Sockets sit where the rules put the parts (mount, hatch, mounts): the
 * barrels and the hatch are drawn there, and shots and drones leave from there.
 */
import { BOSSES } from '../../config/Bosses.js';
import { ENEMIES } from '../../config/Enemies.js';
import { RAMPS } from '../../config/Ramps.js';
import { FORK } from '../../config/Stages.js';
import { Journey } from '../../sim/Journey.js';
import { Raster } from './raster.js';
import { shade } from './shade.js';

/** A part's place in a mask, from its place relative to the centre. */
const spot = (raster, { x, y }) => [Math.floor(raster.w / 2) + x, Math.floor(raster.h / 2) + y];

/** Both ways up: standing on the floor, and hanging from the ceiling. */
const bothWays = (rows, materials) => ({
    floor: shade(rows, materials),
    ceiling: shade([...rows].reverse(), materials),
});

const TURRET_MATERIALS = {
    b: { ramp: RAMPS.metal, round: 1, volume: 'base', tone: 2.2 },
    s: { ramp: RAMPS.hazard, fixed: 2 },
    d: { ramp: RAMPS.gunner, round: 3, z: 1, tone: 2.4 },
    k: { ramp: RAMPS.metal, round: 2, volume: 'mount', z: 2, tone: 2 },
    g: { ramp: RAMPS.plasma, fixed: 3 },
};

/** A gun on a pad: a striped base plate and an armoured dome; the barrel turns on the socket. */
function turret() {
    const raster = new Raster(13, ENEMIES.turret.base * 2);
    const [mx, my] = spot(raster, ENEMIES.turret.mount);
    raster.ellipse(6.5, 6, 5, 5, 'd')
        .polygon([[0, 8], [1, 5], [12, 5], [13, 8]], 'b')
        .set(2, 7, 's').set(4, 7, 's').set(8, 7, 's').set(10, 7, 's')
        .ellipse(mx + 0.5, my + 0.5, 2.2, 2.2, 'k')
        .set(10, 3, 'g');
    return bothWays(raster.rows(), TURRET_MATERIALS);
}

const HANGAR_MATERIALS = {
    w: { ramp: RAMPS.metal, round: 3, tone: 2.4 },
    r: { ramp: RAMPS.gunner, round: 1, volume: 'roof', z: 1, tone: 2.6, contrast: 5 },
    s: { ramp: RAMPS.hazard, fixed: 2 },
    h: { ramp: RAMPS.metal, round: 1, volume: 'hatch', z: 2, tone: 3 },
    o: { color: '#07061a' },
    O: { ramp: RAMPS.plasma, fixed: 1 },
    g: { ramp: RAMPS.drone, fixed: 4 },
};

/** A bunker with a hatch in its roof: shut, and slid open with a glow inside. */
function hangar(open) {
    const raster = new Raster(19, ENEMIES.hangar.base * 2);
    const [hx] = spot(raster, ENEMIES.hangar.hatch);
    raster.polygon([[0, 12], [2, 3], [17, 3], [19, 12]], 'w')
        .rect(2, 2, 15, 2, 'r')
        .rect(0, 11, 19, 1, 's')
        .swap('s', 'w', (x) => Math.floor(x) % 3 === 0)
        .set(14, 6, 'g').set(15, 6, 'g');
    if (open) raster.rect(hx - 2, 1, 5, 3, 'O').rect(hx - 1, 2, 3, 2, 'o').rect(hx + 3, 0, 4, 2, 'h');
    else raster.rect(hx - 2, 0, 5, 2, 'h');
    return bothWays(raster.rows(), HANGAR_MATERIALS);
}

/** The bastion: a fortress on treads, two domes on its roof, each with a cannon socket. */
function bastion() {
    const { mounts, base } = BOSSES.bastion;
    const raster = new Raster(40, base * 2)
        .polygon([[2, 22], [6, 11], [35, 9], [39, 22]], 'h')
        .rect(1, 21, 38, 7, 'T');
    const [front, back] = mounts.map((mount) => spot(raster, mount));
    raster.ellipse(back[0] + 0.5, back[1] + 2, 7, 6, 'd').ellipse(front[0] + 0.5, front[1] + 2, 6, 5, 'd');
    for (const [x, y] of [front, back]) raster.ellipse(x + 0.5, y + 0.5, 2.6, 2.6, 'k');
    for (let x = 3; x < 38; x += 4) raster.rect(x, 23, 2, 3, 'w');
    for (const x of [8, 14, 20, 26, 32]) raster.rect(x, 16, 3, 1, 'g');
    raster.polygon([[4, 19], [7, 13], [12, 13], [10, 19]], 'a');
    return shade(raster.rows(), {
        h: { ramp: RAMPS.bastion, round: 5, tone: 2.6 },
        a: { ramp: RAMPS.bastion, round: 1, volume: 'plate', z: 1, tone: 3.4, contrast: 5 },
        T: { ramp: RAMPS.metal, round: 2, volume: 'tread', tone: 1.6 },
        w: { ramp: RAMPS.metal, round: 1, volume: 'wheel', z: 1, tone: 2.6 },
        d: { ramp: RAMPS.bastion, round: 4, volume: 'dome', z: 2, tone: 3 },
        k: { ramp: RAMPS.metal, round: 2, volume: 'mount', z: 3, tone: 2 },
        g: { ramp: RAMPS.fire, fixed: 3 },
    });
}

/** where the lamps sit along the wedge, px from its tip */
export const FORK_LAMPS = [24, 54, 84, 110];

/**
 * The wedge of the fork, tip on the left, drawn from the very shape the rules
 * test (Journey.forkHalf): a plated hull with a hazard-striped nose and a row
 * of lamps along its middle.
 */
function wedge() {
    const height = FORK.half * 2 + 1;
    const middle = FORK.half;
    const raster = new Raster(FORK.length, height);
    raster.fill((x, y) => Math.abs(y - middle - 0.5) < Journey.forkHalf(x), 'p');
    raster.swap('p', 's', (x, y) => x < 16 && Math.floor((Math.floor(x) + Math.floor(y)) / 3) % 2 === 0);
    raster.swap('p', 'q', (x) => Math.floor(x) >= 30 && (Math.floor(x) - 30) % 18 === 0);
    for (const x of FORK_LAMPS) raster.set(x, middle, 'L');
    return shade(raster.rows(), {
        p: { ramp: RAMPS.steel, round: 5, tone: 2.2, grain: 0.15 },
        q: { ramp: RAMPS.steel, fixed: 1 },
        s: { ramp: RAMPS.hazard, round: 2, volume: 'nose', tone: 1.6 },
        L: { ramp: RAMPS.metal, fixed: 0 },
    });
}

/** Every picture of the ground things. */
export function groundArt() {
    return {
        turret: turret(),
        hangar: { shut: hangar(false), open: hangar(true) },
        bastion: bastion(),
        wedge: wedge(),
    };
}
