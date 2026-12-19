import { C, SPECIES_TONES } from '../config/Palette.js';
import { disc, line, polar, ring } from './shapes.js';

const TWO_PI = Math.PI * 2;
const around = (count, turn = 0) => Array.from({ length: count }, (_, i) => turn + (i / count) * TWO_PI);
const between = (from, to) => from + Math.random() * (to - from);
/** fast at the start, then slower */
const easeOut = (t) => 1 - (1 - t) ** 3;

/**
 * How something explodes. Each style must be told apart by its shape alone,
 * even in the middle of ten others.
 * @typedef {Object} BlastStyle
 * @property {number} life ticks of the figure
 * @property {string} light colour it throws on the field
 * @property {() => Object[]} bits the small drawings it throws (see Blasts)
 * @property {(ctx: CanvasRenderingContext2D, at: {x: number, y: number}, t: number, power: number) => void} draw
 *     the figure, t from 0 to 1
 */

/** Red: a ball of fire that opens and leaves flames going up. */
const fire = {
    life: 20,
    light: C.orange,
    bits: () => [-7, -2, 3, 7].map((x) => ({
        name: 'flame', x, y: between(-4, 4), vx: x * 0.06, vy: between(-1.5, -0.7), life: between(22, 36),
    })),
    draw(ctx, at, t, power) {
        const radius = 13 * power * easeOut(t);
        const hole = t < 0.3 ? -1 : radius * easeOut((t - 0.3) / 0.7);
        if (t < 0.75) ring(ctx, { ...at, radius: radius + 1, hole: hole < 0 ? hole : hole - 1 }, C.ink);
        ring(ctx, { ...at, radius, hole }, t < 0.15 ? C.white : C.red);
        if (t > 0.15 && t < 0.75) ring(ctx, { ...at, radius: radius * 0.85, hole }, C.orange);
        if (t > 0.15 && t < 0.5) ring(ctx, { ...at, radius: radius * 0.62, hole }, C.gold);
    },
};

/** Blue: crystals shot straight out in eight directions. */
const ice = {
    life: 20,
    light: SPECIES_TONES[1].main,
    bits: () => around(4, Math.PI / 4).map((angle) => ({
        name: 'shard', x: 0, y: 0, vx: Math.cos(angle) * 3, vy: Math.sin(angle) * 3, drag: 0.9, life: between(20, 28),
    })),
    draw(ctx, at, t, power) {
        const { main, light } = SPECIES_TONES[1];
        around(8).forEach((angle, i) => {
            const reach = (i % 2 ? 13 : 20) * power * easeOut(Math.min(1, t * 2));
            const from = polar(at, reach * Math.max(0, t * 2 - 1), angle);
            const tip = polar(at, reach, angle);
            const middle = polar(at, reach * 0.65, angle);
            line(ctx, from, middle, { color: C.ink, thick: 6 });
            line(ctx, from, middle, { color: main, thick: 4 });
            line(ctx, from, tip, { color: t < 0.2 ? C.white : light, thick: 2 });
        });
    },
};

/** Green: a blob that splashes on the glass and drips. */
const slime = {
    life: 27,
    light: SPECIES_TONES[2].main,
    bits: () => [-2.2, -1.2, 0.2, 1.3, 2.3].map((vx) => ({
        name: 'drop', x: vx * 2, y: -2, vx, vy: between(-3.2, -1.8), gravity: 0.2, life: between(28, 38),
    })),
    draw(ctx, at, t, power) {
        const { main, light, dark } = SPECIES_TONES[2];
        const size = easeOut(Math.min(1, t * 4)) * power * (t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1);
        const lobes = around(6, 0.4).map((angle, i) => ({ ...polar(at, 9 * size, angle), radius: (i % 2 ? 3 : 4.5) * size }));
        const drips = [-5, 1, 6].map((x, i) => ({ x: Math.round(at.x + x * size), length: Math.round((8 + i * 4) * Math.max(0, t - 0.15) * 2 * size) }));
        const paint = (grow, color, lift = 0) => {
            disc(ctx, at.x, at.y - lift, 8 * size + grow, color);
            for (const { x, y, radius } of lobes) disc(ctx, x, y - lift, radius + grow, color);
            for (const { x, length } of drips) ctx.fillRect(x - 1 - grow, Math.round(at.y), 3 + grow * 2, Math.max(0, Math.round(7 * size) + length + grow));
        };
        paint(1, C.ink);
        paint(0, dark);
        paint(-1, t < 0.1 ? C.white : main, 1);
        disc(ctx, at.x - 4 * size, at.y - 5 * size, 2 * size, light);
        disc(ctx, at.x + 3 * size, at.y - 6 * size, size, light);
    },
};

/** Yellow: a treasure, a sparkle and a fountain of coins. */
const treasure = {
    life: 14,
    light: C.gold,
    bits: () => [-2, -1.2, -0.4, 0.4, 1.2, 2].map((vx, i) => ({
        name: 'coin', x: vx * 2, y: 0, vx: vx * 0.8, vy: -2.6 - (i % 3) * 0.7, gravity: 0.17, loop: 3, life: between(32, 44),
    })),
    draw(ctx, at, t, power) {
        const reach = 19 * power * Math.sin(t * Math.PI);
        for (const [thick, size, color] of [[7, 0.45, C.gold], [3, 0.75, C.gold], [1, 1, C.white], [3, 0.35, C.white]]) {
            around(4).forEach((angle) => line(ctx, at, polar(at, reach * size, angle), { color, thick }));
        }
    },
};

/** Purple: a whirl that swallows itself and goes out with a ring. */
const whirl = {
    life: 30,
    light: SPECIES_TONES[4].main,
    bits: () => around(3, 0.5).map((angle) => ({
        name: 'spark', x: 0, y: 0, vx: Math.cos(angle) * 1.6, vy: Math.sin(angle) * 1.6, drag: 0.95, delay: 18, life: 24,
    })),
    draw(ctx, at, t, power) {
        const { main, light, dark } = SPECIES_TONES[4];
        if (t > 0.65) {
            const radius = 15 * power * easeOut((t - 0.65) / 0.35);
            ring(ctx, { ...at, radius, hole: radius - 2 }, light);
            return;
        }
        const size = 20 * power * (1 - t / 0.65);
        disc(ctx, at.x, at.y, size * 0.4 + 1, dark);
        disc(ctx, at.x, at.y, size * 0.4, C.ink);
        for (const arm of around(3, t * 14)) {
            for (let i = 9; i >= 0; i--) {
                const { x, y } = polar(at, size * (0.4 + i * 0.07), arm - i * 0.22);
                disc(ctx, x, y, 2.4 - i * 0.2, i < 3 ? light : main);
            }
        }
    },
};

const PUFFS = around(8, 0.2).map((angle, i) => ({ angle, far: 17 + (i % 3) * 5, radius: 6 + (i % 2) * 2 }));

/** The bomb: a great flash, then smoke. Nothing else is this big. */
const bomb = {
    life: 42,
    light: C.gold,
    bits: () => [],
    draw(ctx, at, t, power) {
        if (t > 0.18) drawSmoke(ctx, at, (t - 0.18) / 0.82);
        if (t > 0.5) return;
        const open = easeOut(t * 2);
        const radius = 34 * power * open;
        const hole = t < 0.12 ? -1 : radius * easeOut((t - 0.12) / 0.38);
        ring(ctx, { ...at, radius: radius + 2, hole }, C.red);
        ring(ctx, { ...at, radius, hole }, C.orange);
        ring(ctx, { ...at, radius: radius * 0.85, hole }, t < 0.12 ? C.white : C.gold);
    },
};

function drawSmoke(ctx, at, t) {
    const puffs = PUFFS.map(({ angle, far, radius }) => {
        const { x, y } = polar(at, far * easeOut(t), angle);
        return { x, y: y - t * 12, radius: radius * (1 - t) };
    }).filter(({ radius }) => radius >= 1);
    for (const { x, y, radius } of puffs) disc(ctx, x, y, radius + 1, C.ink);
    for (const { x, y, radius } of puffs) disc(ctx, x, y, radius, C.steelDark);
    for (const { x, y, radius } of puffs) disc(ctx, x - 1, y - 1, radius * 0.6, C.grey);
}

/** In the order of the species. */
export const SPECIES_BLASTS = [fire, ice, slime, treasure, whirl];
export const BOMB_BLAST = bomb;
