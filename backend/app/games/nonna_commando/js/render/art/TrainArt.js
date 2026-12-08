import { C } from '../../config/Palette.js';
import { DECK, ROOF } from '../../sim/levels/train.js';
import { PixelCanvas } from '../PixelCanvas.js';
import { bands, frame, hash2 } from './ArtKit.js';

/**
 * The train at dawn: the backdrop (sky, mountains, fields rushing by), the
 * cars as the street of the mission, and the running gear the renderer spins.
 * The cars never move in the world; everything around them does.
 */

const SKY_W = 384;
const SKY_H = 216;
const FAR_W = 768;
const MID_W = 1024;
/** rails, where the wheels run */
export const RAIL_Y = 205;
/** bottom of the car bodies */
const BODY_BOTTOM = 196;
const CONTAINERS = [[C.contRed, C.contRedShade], [C.contBlue, C.contBlueShade], [C.contGreen, C.contGreenShade], [C.contYellow, C.contYellowShade]];

// ================================================================ BACKDROP

export function trainSky() {
    const pc = new PixelCanvas(SKY_W, SKY_H);
    bands(pc, [C.dawn0, C.dawn1, C.dawn2, C.dawn3, C.dawn4, C.dawn5], 0, 150);
    pc.rect(0, 150, SKY_W, 66, C.dawn5);
    // the last stars
    for (let i = 0; i < 40; i++) pc.px(Math.floor(hash2(i, 61) * SKY_W), Math.floor(hash2(i, 62) * 50), i % 5 ? C.dawn2 : C.snow);
    // the sun coming up
    pc.circle(300, 120, 22, C.dawn4);
    pc.circle(300, 120, 17, C.fireWhite);
    // thin clouds lit from below
    for (const [x, y, w] of [[30, 44, 80], [150, 26, 54], [220, 66, 70], [80, 84, 44], [310, 40, 50]]) {
        pc.rect(x, y, w, 2, C.dawn2);
        pc.rect(x + 6, y + 2, w - 14, 1, C.dawn4);
    }
    return pc;
}

/** A closed outline of peaks across the width, the same height at both ends so it tiles. */
function range(pc, base, peaks, color, snow) {
    const step = pc.w / peaks.length;
    const points = [[0, base]];
    peaks.forEach((h, i) => {
        points.push([i * step, base - h * 0.55], [i * step + step / 2, base - h]);
    });
    points.push([pc.w, base - peaks[0] * 0.55], [pc.w, base]);
    pc.poly(points, color);
    if (!snow) return;
    peaks.forEach((h, i) => {
        const px = i * step + step / 2;
        const top = base - h;
        if (h > 50) pc.poly([[px - 9, top + 12], [px, top], [px + 9, top + 12], [px + 4, top + 9], [px, top + 13], [px - 4, top + 9]], snow);
    });
}

export function trainFar() {
    const pc = new PixelCanvas(FAR_W, SKY_H);
    range(pc, 150, [58, 74, 46, 66, 82, 52, 70, 60], C.peak, C.snow);
    range(pc, 150, [30, 22, 36, 26, 40, 24, 32, 28, 34, 20, 38, 26], C.peakShade, null);
    // far villages on the slopes
    for (let i = 0; i < 18; i++) {
        const x = Math.floor(hash2(i, 64) * FAR_W);
        const y = 134 + Math.floor(hash2(i, 65) * 10);
        pc.rect(x, y, 3, 2, C.dawn3);
    }
    return pc;
}

export function trainMid() {
    const pc = new PixelCanvas(MID_W, SKY_H);
    countryside(pc);
    farms(pc);
    catenary(pc);
    return pc;
}

/** Rolling hills and fields. */
function countryside(pc) {
    for (let x = 0; x < MID_W; x++) {
        const top = Math.round(132 + Math.sin((x / MID_W) * Math.PI * 6) * 7 + Math.sin((x / MID_W) * Math.PI * 14) * 3);
        pc.rect(x, top, 1, SKY_H - top, C.hill);
        for (let y = top + 6; y < SKY_H; y += 5) if ((x + y * 2) % 9 === 0) pc.px(x, y, C.hillShade);
    }
    pc.rect(0, 160, MID_W, SKY_H - 160, C.field);
    for (let y = 162; y < SKY_H; y += 4) {
        for (let x = 0; x < MID_W; x += 2) if ((x + y) % 6 === 0) pc.px(x, y, C.fieldShade);
    }
}

/** Farmhouses and rows of cypresses on the hills. */
function farms(pc) {
    for (let i = 0; i < 8; i++) {
        const x = 40 + i * 128 + Math.floor(hash2(i, 66) * 60);
        const y = 138 + Math.floor(hash2(i, 67) * 8);
        if (i % 2 === 0) {
            pc.rect(x, y - 10, 18, 12, C.plasterShade);
            pc.poly([[x - 2, y - 10], [x + 9, y - 17], [x + 20, y - 10]], C.terracottaShade);
            pc.rect(x + 4, y - 6, 3, 3, C.dawn4);
        }
        for (let k = 0; k < 4; k++) pc.ellipse(x + 30 + k * 8, y - 8, 2.5, 11, C.cypress);
    }
}

/** The catenary: masts whipping past, wire sagging between them. */
function catenary(pc) {
    for (let x = 64; x < MID_W; x += 256) {
        pc.rect(x, 34, 3, SKY_H - 34, C.metalDark);
        pc.rect(x - 2, 40, 26, 2, C.metalDark);
        pc.rect(x + 20, 42, 2, 5, C.metal);
    }
    for (let x = 0; x < MID_W; x++) {
        const sag = Math.round(Math.sin((((x - 64 + 1024) % 256) / 256) * Math.PI) * 5);
        pc.px(x, 47 + sag, C.metal);
    }
}

// ================================================================ THE CARS

/**
 * Paints the train for the street chunks: car bodies under the roof line,
 * couplings, cargo on the flat wagons and luggage on the roofs. The track bed
 * is painted here; sleepers and wheels move, so the renderer draws them.
 */
export class TrainPainter {
    #cars;
    #level;
    #terrain;

    constructor(level, terrain) {
        this.#cars = level.cars;
        this.#level = level;
        this.#terrain = terrain;
    }

    /** @param {PixelCanvas} pc  @param {number} x0 world x of the chunk */
    paint(pc, x0) {
        const x1 = x0 + pc.w;
        pc.rect(0, RAIL_Y, pc.w, SKY_H - RAIL_Y, C.ballast);
        this.#cars.forEach((car, i) => {
            const next = this.#cars[i + 1];
            if (car.x > x1 + 16 || (next ? next.x : car.x + car.w) < x0 - 16) return;
            this.#car(pc, car, car.x - x0);
            if (next) this.#coupling(pc, car, next, x0);
        });
        for (const p of this.#level.platforms ?? []) {
            if (p.x + p.w < x0 - 4 || p.x > x1 + 4) continue;
            this.#cargo(pc, p, p.x - x0);
        }
    }

    #car(pc, car, x) {
        switch (car.kind) {
            case 'flat': return this.#flat(pc, x, car.w);
            case 'tender': return this.#tender(pc, x, car.w);
            case 'loco': return undefined;
            default: return this.#coach(pc, x, car.w, car.kind);
        }
    }

    #underframe(pc, x, w, top) {
        pc.rect(x + 6, top, w - 12, BODY_BOTTOM + 4 - top, C.inkSoft);
        for (const bx of [x + 18, x + w - 52]) {
            pc.rect(bx, BODY_BOTTOM, 34, 7, C.metalDark);
            pc.rect(bx + 4, BODY_BOTTOM + 1, 26, 1, C.metal);
        }
    }

    #coach(pc, x, w, kind) {
        this.#underframe(pc, x, w, BODY_BOTTOM - 2);
        // a rounded roof: the street of this mission
        pc.rect(x + 1, ROOF, w - 2, 2, C.roofLight);
        pc.rect(x, ROOF + 2, w, 4, C.roof);
        pc.rect(x, ROOF + 5, w, 1, C.roofShade);
        for (let k = 10; k < w - 10; k += 40) pc.rect(x + k, ROOF + 1, 8, 1, C.roofShade);
        // the Supremo's livery: purple, a gold line
        pc.rect(x, ROOF + 6, w, BODY_BOTTOM - ROOF - 6, C.coach);
        pc.rect(x, ROOF + 6, w, 2, C.coachLight);
        pc.rect(x, BODY_BOTTOM - 9, w, 2, C.gold);
        pc.rect(x, BODY_BOTTOM - 7, w, 7, C.coachShade);
        // doors at both ends
        for (const dx of [x + 4, x + w - 14]) {
            pc.rect(dx, ROOF + 10, 10, BODY_BOTTOM - ROOF - 12, C.coachShade);
            pc.rect(dx + 2, ROOF + 13, 6, 8, C.paneDark);
        }
        if (kind === 'mail') this.#mailSide(pc, x, w);
        else this.#windows(pc, x, w, kind === 'dining');
    }

    #windows(pc, x, w, dining) {
        const ww = dining ? 22 : 14;
        for (let wx = x + 20; wx < x + w - 20 - ww; wx += ww + 8) {
            const lit = hash2(wx + x, 7) < 0.6;
            pc.rect(wx - 1, ROOF + 11, ww + 2, 16, C.coachShade);
            pc.rect(wx, ROOF + 12, ww, 14, lit ? C.pane : C.paneDark);
            pc.rect(wx, ROOF + 12, ww, 2, lit ? C.dawn5 : C.inkSoft);
            if (dining) {
                // a table lamp and a white tablecloth
                pc.rect(wx + 2, ROOF + 22, ww - 4, 4, C.clownWhite);
                pc.rect(wx + ww / 2 - 1, ROOF + 17, 2, 5, C.gold);
                pc.px(wx + ww / 2, ROOF + 16, C.fireYellow);
            } else if (lit && hash2(wx, 9) < 0.5) {
                // a passenger's head
                pc.circle(wx + ww / 2, ROOF + 22, 3, C.uniShade);
            }
        }
    }

    #mailSide(pc, x, w) {
        for (let k = 18; k < w - 18; k += 6) pc.rect(x + k, ROOF + 10, 1, BODY_BOTTOM - ROOF - 20, C.coachShade);
        const cx = x + Math.floor(w / 2);
        pc.circle(cx, ROOF + 22, 9, C.goldShade);
        pc.circle(cx, ROOF + 22, 7, C.gold);
        pc.rect(cx - 3, ROOF + 19, 6, 6, C.coach);
        pc.rect(cx - 20, ROOF + 34, 40, 5, C.coachShade);
    }

    #tender(pc, x, w) {
        this.#underframe(pc, x, w, BODY_BOTTOM - 2);
        // a heap of coal up to the roof line
        for (let k = 0; k < w; k += 3) {
            const bump = Math.round(hash2(k, 31) * 3);
            pc.rect(x + k, ROOF - 1 + bump, 3, 8 - bump, hash2(k, 32) < 0.3 ? C.metalDark : C.black);
        }
        pc.rect(x, ROOF + 6, w, BODY_BOTTOM - ROOF - 6, C.coachShade);
        pc.rect(x, ROOF + 6, w, 2, C.coach);
        pc.rect(x, BODY_BOTTOM - 9, w, 2, C.gold);
        pc.rect(x + Math.floor(w / 2) - 10, ROOF + 16, 20, 12, C.goldShade);
        pc.rect(x + Math.floor(w / 2) - 8, ROOF + 18, 16, 8, C.coach);
    }

    #flat(pc, x, w) {
        this.#underframe(pc, x, w, DECK + 6);
        // a plank deck with stakes along the edge
        pc.rect(x, DECK, w, 6, C.wood);
        pc.rect(x, DECK, w, 1, C.woodLight);
        for (let k = 0; k < w; k += 9) pc.px(x + k, DECK + 3, C.woodDark);
        for (let k = 6; k < w; k += 40) pc.rect(x + k, DECK - 6, 2, 6, C.woodDark);
    }

    #coupling(pc, car, next, x0) {
        const gx = car.x + car.w - x0;
        const gw = next.x - car.x - car.w;
        // couplers between the buffer beams
        pc.rect(gx - 2, BODY_BOTTOM - 4, gw + 4, 3, C.metalDark);
        pc.rect(gx, BODY_BOTTOM - 6, 2, 7, C.metal);
        pc.rect(gx + gw - 2, BODY_BOTTOM - 6, 2, 7, C.metal);
        if (car.kind === 'flat' || next.kind === 'flat' || next.kind === 'loco') return;
        // a gangway bellows, its top a plate to walk across
        pc.rect(gx, ROOF, gw, 2, C.roofShade);
        pc.rect(gx + 1, ROOF + 2, gw - 2, BODY_BOTTOM - ROOF - 10, C.inkSoft);
        for (let y = ROOF + 4; y < BODY_BOTTOM - 10; y += 3) pc.rect(gx + 1, y, gw - 2, 1, C.black);
    }

    /** What a platform is on a train: a container, or luggage roped to a roof. */
    #cargo(pc, p, x) {
        const below = this.#terrain.surfaceBelow(p.x + p.w / 2, p.y + 2);
        const h = below - p.y;
        if (below === ROOF && this.#terrain.groundY(p.x + p.w / 2) === ROOF) {
            this.#luggage(pc, p, x, h);
            return;
        }
        const [c, sh] = CONTAINERS[Math.floor(hash2(p.x, 3) * CONTAINERS.length)];
        pc.rect(x, p.y, p.w, h, sh);
        for (let k = 2; k < p.w - 1; k += 3) pc.rect(x + k, p.y + 2, 1, h - 4, c);
        pc.rect(x, p.y, p.w, 2, c);
        pc.rect(x + 2, p.y + h - 2, p.w - 4, 1, C.black);
    }

    #luggage(pc, p, x, h) {
        const half = Math.floor(h / 2);
        pc.rect(x, p.y + half, p.w, h - half, C.woodDark);
        pc.rect(x + 1, p.y + half, p.w - 2, 2, C.wood);
        pc.rect(x + 5, p.y, p.w - 10, half, C.bootShade);
        pc.rect(x + 6, p.y, p.w - 12, 2, C.boot);
        pc.rect(x + Math.floor(p.w / 2) - 1, p.y, 2, h, C.ink);
        pc.rect(x + 2, p.y + half + 4, p.w - 4, 1, C.ink);
    }
}

// ================================================================ SPRITES

/** Wheels in four turns and the low bridge. */
export function bakeTrain(bank) {
    for (let i = 0; i < 4; i++) {
        frame(bank, `wheel${i}`, 14, 14, 7, 13, (pc) => {
            pc.circle(7, 7, 6, C.metalDark);
            pc.circle(7, 7, 4, C.inkSoft);
            const a = (i / 4) * Math.PI;
            pc.line(Math.round(7 - Math.cos(a) * 4), Math.round(7 - Math.sin(a) * 4), Math.round(7 + Math.cos(a) * 4), Math.round(7 + Math.sin(a) * 4), C.metal);
            pc.circle(7, 7, 1.5, C.metalLight);
        });
    }
    frame(bank, 'bridge', 84, 62, 42, 61, bridgeArt);
}

/** A road bridge seen from the side, rushing overhead: deck, railing, a lamp, warning stripes underneath. */
function bridgeArt(pc) {
    const deckTop = 38;
    pc.rect(2, deckTop, 80, 20, C.concreteShade);
    pc.rect(2, deckTop, 80, 3, C.concrete);
    for (let k = 4; k < 80; k += 10) pc.rect(k, deckTop + 6, 6, 10, C.night2);
    // black and yellow under the deck: the edge that hits
    for (let k = 2; k < 82; k += 8) {
        pc.rect(k, deckTop + 17, 4, 4, C.yellow);
        pc.rect(k + 4, deckTop + 17, 4, 4, C.ink);
    }
    // railing and a lamp post on the road above
    pc.rect(2, deckTop - 8, 80, 1, C.metal);
    for (let k = 4; k < 82; k += 6) pc.rect(k, deckTop - 8, 1, 8, C.metal);
    pc.rect(60, 6, 2, deckTop - 6, C.metalDark);
    pc.rect(52, 6, 10, 2, C.metalDark);
    pc.rect(52, 8, 4, 2, C.lamp);
    // a sign: low clearance
    pc.rect(16, deckTop - 22, 20, 14, C.white);
    pc.rect(17, deckTop - 21, 18, 12, C.fireRed);
    pc.rect(19, deckTop - 18, 14, 6, C.white);
    pc.rect(25, deckTop - 8, 2, 8, C.metalDark);
}
