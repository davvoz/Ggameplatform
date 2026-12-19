/** Solid figures made of whole pixels, for effects that must be read at a glance. */

/** Half of the width of a circle at some distance from its centre. */
const halfWidth = (radius, dy) => Math.floor(Math.sqrt(Math.max(0, radius * radius + radius - dy * dy)));

export function disc(ctx, x, y, radius, color) {
    ring(ctx, { x, y, radius, hole: -1 }, color);
}

/** A circle with a hole (-1 is no hole). */
export function ring(ctx, { x, y, radius, hole }, color) {
    const [cx, cy, size, gap] = [x, y, radius, hole].map(Math.round);
    if (size < 0) return;
    ctx.fillStyle = color;
    for (let dy = -size; dy <= size; dy++) {
        const half = halfWidth(size, dy);
        if (gap < 0 || Math.abs(dy) > gap) {
            ctx.fillRect(cx - half, cy + dy, half * 2 + 1, 1);
            continue;
        }
        const empty = halfWidth(gap, dy);
        ctx.fillRect(cx - half, cy + dy, half - empty, 1);
        ctx.fillRect(cx + empty + 1, cy + dy, half - empty, 1);
    }
}

/** A line between two points, square brush. */
export function line(ctx, from, to, { color, thick = 1 }) {
    ctx.fillStyle = color;
    const shift = Math.floor(thick / 2);
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const count = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), 1));
    for (let k = 0; k <= count; k++) {
        ctx.fillRect(Math.round(from.x + (dx * k) / count) - shift, Math.round(from.y + (dy * k) / count) - shift, thick, thick);
    }
}

/** The point at some distance and angle from a centre. */
export function polar({ x, y }, radius, angle) {
    return { x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius };
}
