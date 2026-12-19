import { polar } from './shapes.js';

const TWO_PI = Math.PI * 2;

/** A square dot, bigger far from the centre: the field seems to open towards the player. */
function dot(ctx, at, radius, angle) {
    const size = 1 + Math.floor(radius / 34);
    const { x, y } = polar(at, radius, angle);
    ctx.fillRect(Math.round(x - size / 2), Math.round(y - size / 2), size, size);
}

/** The dots between the two ends of the burst at this age. */
function* radii(age, step) {
    const reach = age * 9;
    for (let r = 14 + Math.max(0, age - 12) * 9; r < reach; r += step) yield r;
}

/** Circles, like a stone in the water. */
function ripples(ctx, at, age) {
    for (const r of radii(age, 22)) {
        const count = Math.round(r / 2.5);
        for (let i = 0; i < count; i++) dot(ctx, at, r, (i / count) * TWO_PI);
    }
}

/** Straight rays that turn slowly. */
function rays(ctx, at, age) {
    for (let i = 0; i < 14; i++) {
        for (const r of radii(age, 5)) dot(ctx, at, r, (i / 14) * TWO_PI + age * 0.02);
    }
}

/** Broken rays, like a cartoon shock. */
function zigzags(ctx, at, age) {
    for (let i = 0; i < 10; i++) {
        for (const r of radii(age, 3)) dot(ctx, at, r, (i / 10) * TWO_PI + Math.abs(((r / 24) % 2) - 1) * 0.36);
    }
}

/** The arms of a galaxy. */
function galaxy(ctx, at, age) {
    for (let i = 0; i < 6; i++) {
        for (const r of radii(age, 3)) dot(ctx, at, r, (i / 6) * TWO_PI + r * 0.016 - age * 0.07);
    }
}

/** Everything the others have. */
function glory(ctx, at, age) {
    ripples(ctx, at, age);
    rays(ctx, at, age);
}

/** What opens behind the name of each tier: the shape alone tells how far the combo is. */
export const TIER_FIGURES = [ripples, rays, zigzags, galaxy, glory];
