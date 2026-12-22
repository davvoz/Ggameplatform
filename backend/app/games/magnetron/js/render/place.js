/**
 * Draws a sprite centred on a point, on whole pixels, and tells where the
 * top left pixel of its mask landed (the picture has a one-pixel outline):
 * the parts that move are placed from there, in mask pixels.
 * @returns {[number, number]}
 */
export function place(ctx, image, x, y) {
    const left = Math.round(x - image.width / 2);
    const top = Math.round(y - image.height / 2);
    ctx.drawImage(image, left, top);
    return [left + 1, top + 1];
}

/** Draws a sprite whose middle pixel is a pivot, such as a gun barrel or a cap. */
export function pivot(ctx, image, x, y) {
    ctx.drawImage(image, Math.round(x) - Math.floor(image.width / 2), Math.round(y) - Math.floor(image.height / 2));
}

/** One pixel, or a small block. */
export function dot(ctx, color, x, y, w = 1, h = 1) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

/** A frame of a looping animation. */
export const frameOf = (frames, time, fps) => frames[Math.floor(time * fps) % frames.length];
