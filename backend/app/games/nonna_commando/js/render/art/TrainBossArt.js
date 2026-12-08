import { C, PARTY } from '../../config/Palette.js';
import { frame, hash2 } from './ArtKit.js';

/**
 * The bosses of the train: the ticket inspector and the engine. Drawn facing
 * right; the engine never turns, its cab is on the left, towards Nonna.
 */
export function bakeTrainBosses(bank) {
    bakeConductor(bank);
    bakeLoco(bank);
}

// ------------------------------------------------------------ IL CONTROLLORE

function bakeConductor(bank) {
    const poses = {
        idle: {}, walk0: { step: 0 }, walk1: { step: 1 }, walk2: { step: 2 }, walk3: { step: 3 },
        punch: { arm: 'punch' }, throw: { arm: 'throw' }, whistle: { arm: 'whistle' },
        crouch: { crouch: 6 }, jump: { step: 4, arm: 'punch' }, land: { crouch: 8 },
    };
    for (const [name, p] of Object.entries(poses)) frame(bank, `conductor_${name}`, 52, 64, 22, 62, (pc) => conductor(pc, p));
}

const STRIDES = [[[-6, 0], [6, 0]], [[-3, 2], [4, 0]], [[5, 0], [-5, 0]], [[3, 0], [-2, 2]]];

function conductor(pc, { step = -1, crouch = 0, arm = 'down' }) {
    const g = 61;
    const x = 22;
    const hip = g - 15 + crouch;
    let legs = step < 0 ? [[-5, 0], [5, 0]] : STRIDES[step];
    if (step === 4) legs = [[-5, 5], [6, 3]];
    for (const [i, [fx, lift]] of legs.entries()) {
        pc.stroke(x + (i ? 3 : -3), hip, x + fx, g - 3 - lift, 6, i ? C.uniShade : C.inkSoft);
        pc.rect(x + fx - 3, g - 3 - lift, 9, 3, C.black);
    }
    // a coat over a belly that has punched a lot of tickets
    const sh = hip - 24;
    pc.ellipse(x + 2, hip - 9, 14, 15, C.uni);
    pc.ellipse(x + 5, hip - 12, 8, 9, C.uniLight);
    pc.rect(x - 12, hip - 1, 28, 4, C.uniShade);
    for (let k = 0; k < 4; k++) pc.circle(x + 9, sh + 8 + k * 5, 1.2, C.gold);
    // the ticket bag on its strap
    pc.stroke(x - 6, sh + 2, x + 12, hip - 4, 2, C.woodDark);
    pc.rect(x - 14, hip - 10, 8, 8, C.wood);
    pc.rect(x - 14, hip - 10, 8, 2, C.woodLight);
    // back arm
    pc.stroke(x - 9, sh + 4, x - 11, hip - 8, 4, C.uniShade);
    // head: round glasses, a grey moustache, the cap
    const hy = sh;
    pc.circle(x + 3, hy - 6, 7, C.skin);
    pc.rect(x - 3, hy - 3, 4, 3, C.skinShade);
    pc.circle(x + 7, hy - 7, 2.5, C.ink);
    pc.circle(x + 7, hy - 7, 1.5, C.glass);
    pc.rect(x + 4, hy - 8, 2, 1, C.ink);
    pc.rect(x + 5, hy - 3, 7, 2, C.hairShade);
    pc.rect(x - 4, hy - 17, 15, 6, C.uniShade);
    pc.rect(x - 4, hy - 13, 15, 2, C.gold);
    pc.rect(x + 7, hy - 11, 8, 2, C.ink);
    pc.px(x + 3, hy - 15, C.goldLight);
    frontArm(pc, x, sh, hip, hy, arm);
}

function frontArm(pc, x, sh, hip, hy, arm) {
    switch (arm) {
        case 'punch':
            // the punch raised, jaws open
            pc.stroke(x + 10, sh + 4, x + 16, sh - 8, 4, C.uni);
            pc.rect(x + 13, sh - 14, 8, 5, C.metal);
            pc.poly([[x + 21, sh - 14], [x + 26, sh - 17], [x + 21, sh - 11]], C.metalLight);
            break;
        case 'throw':
            pc.stroke(x + 10, sh + 4, x + 22, sh + 6, 4, C.uni);
            pc.rect(x + 22, sh + 3, 6, 4, C.metal);
            pc.rect(x + 29, sh + 2, 6, 4, C.white);
            pc.px(x + 31, sh + 3, C.ink);
            break;
        case 'whistle':
            pc.stroke(x + 10, sh + 4, x + 11, hy - 2, 4, C.uni);
            pc.rect(x + 10, hy - 4, 6, 2, C.metalLight);
            pc.circle(x + 6, hy - 4, 2, C.pink);
            break;
        default:
            pc.stroke(x + 10, sh + 4, x + 13, hip - 6, 4, C.uni);
            pc.rect(x + 11, hip - 7, 9, 4, C.metal);
            break;
    }
}

// ------------------------------------------------------------ SUPREMO EXPRESS

/** the roof line inside the frame: the engine's y */
const R = 80;

function bakeLoco(bank) {
    const poses = {
        idle0: { turn: 0, smoke: 0 }, idle1: { turn: 1, smoke: 1 },
        whistle: { whistle: true }, chimney: { fire: true }, steam: { steam: true },
        gunOut: { gun: 1 }, gunFire: { gun: 2 }, door: { door: true },
        brake0: { turn: 0, sparks: true }, brake1: { turn: 1, sparks: true },
    };
    for (const damaged of [0, 1]) {
        for (const [name, p] of Object.entries(poses)) {
            frame(bank, `loco${damaged}_${name}`, 168, 140, 82, R, (pc) => loco(pc, { ...p, damaged }));
        }
    }
}

function loco(pc, opts) {
    runningGear(pc, opts);
    cab(pc, opts);
    boiler(pc, opts);
    effects(pc, opts);
}

function runningGear(pc, { turn = 0, sparks = false }) {
    pc.rect(28, R + 10, 126, 10, C.inkSoft);
    pc.rect(28, R + 10, 126, 2, C.metalDark);
    // cylinder and buffer beam at the front, the cowcatcher under it
    pc.rect(128, R + 18, 24, 12, C.metalDark);
    pc.rect(130, R + 20, 20, 2, C.metal);
    pc.rect(150, R + 4, 6, 16, C.crimsonShade);
    pc.poly([[146, R + 30], [160, R + 30], [166, R + 54], [140, R + 54]], C.metalDark);
    for (let k = 0; k < 4; k++) pc.line(146 + k * 5, R + 32, 142 + k * 7, R + 53, C.metal);
    // three big red drivers and a coupling rod
    const wy = R + 40;
    for (const wx of [56, 86, 116]) {
        pc.circle(wx, wy, 14, C.ink);
        pc.circle(wx, wy, 12, C.crimson);
        pc.circle(wx, wy, 9, C.crimsonShade);
        for (let k = 0; k < 4; k++) {
            const a = ((k + turn * 0.5) / 4) * Math.PI;
            pc.line(Math.round(wx - Math.cos(a) * 9), Math.round(wy - Math.sin(a) * 9), Math.round(wx + Math.cos(a) * 9), Math.round(wy + Math.sin(a) * 9), C.crimson);
        }
        pc.circle(wx, wy, 2.5, C.gold);
    }
    const rod = turn ? 4 : -4;
    pc.rect(52, wy + rod - 1, 68, 3, C.metalLight);
    pc.rect(116, wy + rod - 1, 20, 2, C.metal);
    pc.circle(144, R + 46, 8, C.ink);
    pc.circle(144, R + 46, 6, C.crimsonShade);
    if (sparks) {
        for (let k = 0; k < 10; k++) pc.px(40 + Math.floor(hash2(k, turn) * 90), R + 53 + Math.floor(hash2(k, 5 + turn) * 3), k % 3 ? C.fireYellow : C.fireWhite);
    }
}

function cab(pc, { gun = 0, door = false }) {
    // the cab, towards Nonna
    pc.rect(30, R - 54, 36, 66, C.coach);
    pc.rect(30, R - 54, 4, 66, C.coachShade);
    pc.rect(30, R - 12, 36, 2, C.gold);
    pc.rect(26, R - 60, 44, 6, C.ink);
    pc.rect(26, R - 60, 44, 1, C.goldShade);
    // the window and a fireman with a party hat
    pc.rect(40, R - 46, 16, 14, C.coachShade);
    pc.rect(41, R - 45, 14, 12, C.pane);
    pc.circle(48, R - 36, 4, C.skin);
    pc.rect(44, R - 39, 9, 2, C.helmet);
    pc.poly([[46, R - 41], [50, R - 41], [48, R - 47]], C.pink);
    if (door) {
        pc.rect(31, R - 30, 11, 30, C.black);
        pc.rect(33, R - 22, 6, 8, C.uniShade);
        pc.circle(36, R - 25, 3, C.skin);
    } else {
        pc.rect(32, R - 30, 9, 28, C.coachShade);
        pc.px(39, R - 16, C.gold);
    }
    // the gun port at chest height
    pc.rect(28, R - 22, 6, 6, C.metalDark);
    if (gun > 0) {
        pc.rect(14, R - 20, 16, 3, C.metalDark);
        pc.rect(14, R - 20, 16, 1, C.metal);
    }
    if (gun > 1) {
        pc.circle(9, R - 19, 5, C.fireYellow);
        pc.circle(9, R - 19, 2.5, C.fireWhite);
    }
}

function boiler(pc, { damaged = 0, whistle = false }) {
    const top = R - 44;
    pc.rect(64, top, 72, 44, C.coach);
    pc.rect(64, top, 72, 4, C.coachLight);
    pc.rect(64, top + 36, 72, 8, C.coachShade);
    for (const bx of [82, 104, 126]) pc.rect(bx, top, 2, 44, C.gold);
    // the skirt over the wheels
    pc.rect(62, R, 90, 10, C.coachShade);
    pc.rect(62, R, 90, 1, C.gold);
    // smokebox, chimney, dome, headlamp, whistle
    pc.rect(134, top - 2, 14, 48, C.ink);
    pc.rect(134, top - 2, 14, 2, C.inkSoft);
    pc.rect(124, top - 20, 11, 18, C.ink);
    pc.rect(121, top - 24, 17, 5, C.inkSoft);
    pc.ellipse(100, top - 2, 8, 5, C.gold);
    pc.rect(140, top - 10, 7, 7, C.lamp);
    pc.rect(66, top - 10, 3, 10, C.brass);
    // the birthday boy on a gold medallion
    pc.circle(94, top + 20, 10, C.gold);
    pc.circle(94, top + 20, 8, C.goldShade);
    pc.circle(94, top + 19, 5, C.skin);
    pc.rect(90, top + 21, 9, 2, C.ink);
    pc.rect(91, top + 17, 7, 1, C.inkSoft);
    // bunting along the top
    for (let k = 0; k < 66; k += 6) pc.poly([[66 + k, top + 4], [71 + k, top + 4], [68 + k, top + 9]], PARTY[(k / 6) % PARTY.length]);
    if (damaged) {
        pc.line(70, top + 10, 80, top + 24, C.ink);
        pc.line(80, top + 24, 76, top + 34, C.ink);
        pc.line(110, top + 6, 116, top + 20, C.ink);
        pc.rect(76, top + 26, 3, 2, C.fireOrange);
        pc.rect(113, top + 16, 3, 2, C.fireOrange);
        pc.circle(78, top - 2, 4, C.smokeLight);
        pc.circle(116, top + 2, 3, C.smokeLight);
    }
    if (whistle) {
        pc.circle(67, top - 15, 4, C.clownWhite);
        pc.circle(63, top - 21, 5, C.clownWhite);
    }
}

function effects(pc, { smoke = 0, fire = false, steam = false }) {
    const top = R - 44;
    if (fire) {
        pc.circle(129, top - 30, 7, C.fireOrange);
        pc.circle(129, top - 30, 4, C.fireYellow);
        pc.circle(125, top - 34, 3, C.smoke);
    } else {
        pc.circle(128 - smoke * 3, top - 28 - smoke * 2, 5 + smoke, C.smokeLight);
        pc.circle(121 - smoke * 4, top - 33, 4, C.smoke);
    }
    if (steam) {
        for (let k = 0; k < 6; k++) pc.circle(8 + k * 7, R + 40 - (k % 2) * 4, 6 - k * 0.6, k % 2 ? C.clownWhite : C.smokeLight);
    }
}
