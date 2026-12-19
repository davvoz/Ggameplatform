import { C } from '../config/Palette.js';
import { PixelCanvas } from './PixelCanvas.js';
import { mix } from './colors.js';

/** The mothership in pixels: as wide as three columns, as tall as two rows. */
const W = 56;
const H = 34;
const MIDDLE = (W - 1) / 2;
const HULL = { y: 20, rx: 26.5, ry: 8 };
const DOME = { y: 14, rx: 13, ry: 12.5 };
const BELLY = { top: 26, bottom: 31, half: 11, slope: 0.8 };
/** from the middle: where they are rooted, and how far their tips bend */
const HORN = { top: 0, bottom: 15, root: 15, from: 18, to: 25, width: 2.6 };
const FANG = { top: 25, bottom: 32, root: 25, from: 17, to: 13, width: 1.8 };
const HORN_SHADE = '#d9a6c8';
const LAMP_Y = 21;
const LAMPS = [-22, -17, 17, 22];
/** centre of the dome, where the core is, from the centre of the picture */
export const CORE_Y = DOME.y - (H - 1) / 2;

const far = (x, y, { y: centre, rx, ry }) => Math.hypot((x - MIDDLE) / rx, (y - centre) / ry);

/** Steel that takes the light from above. */
function steel(x, y, tint) {
    const depth = (y - HULL.y + HULL.ry) / (HULL.ry * 2);
    const base = mix(tint, C.ink, 0.1 + depth * 0.62);
    const isSeam = Math.abs(Math.abs(x - MIDDLE) - 14) < 0.6;
    return isSeam ? mix(base, C.ink, 0.45) : base;
}

function paintHull(pixels, tint) {
    pixels.each((x, y) => {
        const at = far(x, y, HULL);
        if (at > 1) return;
        const isRim = far(x, y - 1, HULL) > 1 && y < HULL.y;
        pixels.set(x, y, isRim ? mix(tint, C.white, 0.6) : steel(x, y, tint));
        if (Math.abs(y - HULL.y - 1) < 1 && at > 0.6) pixels.set(x, y, mix(tint, C.ink, 0.72));
    });
}

/** The hatch the rows come out of. */
function paintBelly(pixels, tint, glow) {
    for (let y = BELLY.top; y <= BELLY.bottom; y++) {
        const half = BELLY.half - (y - BELLY.top) * BELLY.slope;
        for (let x = Math.ceil(MIDDLE - half); x <= Math.floor(MIDDLE + half); x++) {
            const isMouth = y > BELLY.top + 1 && Math.abs(x - MIDDLE) < half - 2.5;
            pixels.set(x, y, isMouth ? glow : mix(tint, C.ink, 0.5));
        }
    }
}

/** Dark glass with a bright edge: the species that hurts it is drawn inside. */
function paintDome(pixels, glow) {
    pixels.each((x, y) => {
        const at = far(x, y, DOME);
        if (at > 1 || y > HULL.y + 3) return;
        const isEdge = at > 0.86;
        const shine = !isEdge && far(x + 5, y + 5, DOME) < 0.3 && far(x + 3, y + 3, DOME) > 0.22;
        pixels.set(x, y, edgeOrGlass(isEdge, shine, glow));
    });
}

function edgeOrGlass(isEdge, shine, glow) {
    if (isEdge) return glow;
    return shine ? mix(C.night, C.white, 0.3) : C.night;
}

function paintLamps(pixels, [lit, unlit], frame) {
    LAMPS.forEach((at, i) => {
        const color = (i + frame) % 2 ? lit : unlit;
        const x = Math.round(MIDDLE + at);
        for (const dx of [0, 1]) {
            pixels.set(x + dx, LAMP_Y, color);
            pixels.set(x + dx, LAMP_Y + 1, mix(color, C.ink, 0.35));
        }
    });
}

/** Only the queen has them: two horns up, curved like a crown, and two fangs down. */
function paintHorns(pixels) {
    pixels.each((x, y) => {
        const far = Math.abs(x - MIDDLE);
        for (const spike of [HORN, FANG]) {
            const off = far - middleOf(spike, y);
            if (y >= spike.top && y <= spike.bottom && Math.abs(off) <= halfOf(spike, y)) pixels.set(x, y, off < 0 ? C.white : HORN_SHADE);
        }
    });
}

/** 0 at the root of a spike, 1 at its tip. */
const alongOf = ({ root, top, bottom }, y) => Math.abs(y - root) / (bottom - top);
const middleOf = (spike, y) => spike.from + (spike.to - spike.from) * alongOf(spike, y) ** 2;
const halfOf = (spike, y) => 0.5 + spike.width * (1 - alongOf(spike, y));

function paintShip({ tint, glow, lamps, horned = false }, frame) {
    const pixels = new PixelCanvas(W, H);
    if (horned) paintHorns(pixels);
    paintBelly(pixels, tint, glow);
    paintHull(pixels, tint);
    paintDome(pixels, glow);
    paintLamps(pixels, lamps, frame);
    return pixels.outline(C.ink, true);
}

/** the iron that closes the dome: as wide and tall as its glass */
const SHUTTER = { w: 24, h: 24, r: 11.8, rib: 4 };

/** Two halves of ribbed iron, darker than the hull. @param {string} [hull] @returns {PixelCanvas} */
export function bakeShutter(hull = LOOKS.calm.tint) {
    const { w, h, r, rib } = SHUTTER;
    const pixels = new PixelCanvas(w, h);
    const middle = (w - 1) / 2;
    const distance = (x, y) => Math.hypot(x - middle, y - middle);
    pixels.each((x, y) => {
        if (distance(x, y) > r) return;
        const isSeam = Math.abs(x - middle) < 1;
        const shade = 0.22 + (y / h) * 0.4 + (y % rib === 0 ? 0.25 : 0);
        const isLit = distance(x, y - 1) > r || y % rib === 1;
        pixels.set(x, y, isSeam ? C.ink : ironTone(hull, shade, isLit));
    });
    return pixels;
}

const ironTone = (hull, shade, isLit) => mix(mix(C.steel, hull, 0.35), isLit ? C.white : C.ink, isLit ? 0.25 : Math.min(0.8, shade));

const LOOKS = {
    calm: { tint: C.steel, glow: C.cyan, lamps: [C.gold, '#7a5a1c'] },
    angry: { tint: '#e0a0b4', glow: C.red, lamps: [C.white, C.red] },
};
const QUEEN_LOOKS = {
    calm: { tint: '#ffc93c', glow: '#ff4fa0', lamps: [C.white, '#ff4fa0'], horned: true },
    angry: { tint: '#ff4a5c', glow: C.gold, lamps: [C.gold, C.white], horned: true },
};

/** The pictures of a mothership. @typedef {{calm: HTMLCanvasElement[], angry: HTMLCanvasElement[], flash: HTMLCanvasElement, chunks: {x: number, y: number, color: string}[]}} Ship */

/** @param {string} [hull] its colour while it is calm @returns {Ship} two frames for each mood */
export const bakeBoss = (hull = LOOKS.calm.tint) => bake({ ...LOOKS, calm: { ...LOOKS.calm, tint: hull } });

/** What the last mothership really is. @returns {Ship} */
export const bakeQueen = () => bake(QUEEN_LOOKS);

function bake({ calm, angry }) {
    const frames = (look) => [0, 1].map((frame) => paintShip(look, frame));
    const [first] = frames(calm);
    const flash = new PixelCanvas(W, H);
    const chunks = [];
    first.each((x, y, color) => {
        if (!color) return;
        flash.set(x, y, C.white);
        if (color !== C.ink && x % 2 === 0 && y % 2 === 0) chunks.push({ x: x - W / 2, y: y - H / 2, color });
    });
    return {
        calm: frames(calm).map((pixels) => pixels.toCanvas()),
        angry: frames(angry).map((pixels) => pixels.toCanvas()),
        flash: flash.toCanvas(),
        chunks,
    };
}
