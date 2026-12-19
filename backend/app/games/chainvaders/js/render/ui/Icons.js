import { C } from '../../config/Palette.js';
import { PixelCanvas } from '../PixelCanvas.js';
import { mix } from '../colors.js';
import { LOCK, MOTHERSHIP, STAR, TINY_STAR, TROPHY } from './iconData.js';

const GOLD = { '#': C.gold, '+': '#fff6a8', '-': '#e0801c', x: C.ink };
const DULL = { '#': '#3a3466', '+': '#4a4482', '-': '#2c2750', x: C.ink };
const STEEL = { '#': C.steel, '+': C.white, '-': C.steelDark, x: C.ink };
const SHIP = { s: C.steel, d: C.steelDark, o: C.white, c: C.cyan, r: C.red, y: C.gold, x: C.ink };

const BIG_STAR = 15;
const INNER = 0.46;
const POINTS = 10;

const paint = (rows, inks) => PixelCanvas.fromRows(rows, inks).outline(C.ink, true).toCanvas();
const mirrored = (rows) => rows.map((row) => row + [...row].reverse().join(''));

/** The small drawings of the menus, painted once when the game loads. */
export class Icons {
    trophy = paint(TROPHY, GOLD);
    lock = paint(LOCK, STEEL);
    star = paint(STAR, GOLD);
    emptyStar = paint(STAR, DULL);
    tinyStar = paint(TINY_STAR, GOLD);
    emptyTinyStar = paint(TINY_STAR, DULL);
    bigStar = paintBigStar({ main: C.gold, light: '#fff6a8', dark: '#e0801c' });
    emptyBigStar = paintBigStar({ main: '#2c2750', light: '#3a3466', dark: '#231d47' });
    mothership = paint(mirrored(MOTHERSHIP), SHIP);
}

/** A star in relief: every point has a light side and a dark one. */
function paintBigStar({ main, light, dark }) {
    const size = BIG_STAR * 2 + 3;
    const centre = (size - 1) / 2;
    const pixels = new PixelCanvas(size, size);
    pixels.each((x, y) => {
        const [dx, dy] = [x - centre, y - centre];
        // the corner nearest to this direction, and on which of its sides we are
        const turn = ((Math.atan2(dx, -dy) / (Math.PI * 2)) * POINTS + POINTS) % POINTS;
        if (Math.hypot(dx, dy) > edgeAt(turn)) return;
        const lit = Math.floor(turn) % 2 === 1;
        pixels.set(x, y, Math.hypot(dx, dy) < BIG_STAR * 0.22 ? mix(main, light, 0.5) : pick(lit, dy, { main, light, dark }));
    });
    return pixels.outline(C.ink, true).toCanvas();
}

const pick = (lit, dy, { main, light, dark }) => {
    if (lit) return dy < 0 ? light : main;
    return dy < 0 ? main : dark;
};

/** Distance of the contour from the centre, `turn` corners away from the top. */
function edgeAt(turn) {
    const corner = Math.floor(turn);
    const [from, to] = corner % 2 === 0 ? [BIG_STAR, BIG_STAR * INNER] : [BIG_STAR * INNER, BIG_STAR];
    const wedge = (Math.PI * 2) / POINTS;
    const angle = (turn - corner) * wedge;
    // the side joins two corners: the point of that line at this angle
    return (from * to * Math.sin(wedge)) / (from * Math.sin(angle) + to * Math.sin(wedge - angle));
}
