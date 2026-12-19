// The catalogue poster, painted with the game's own art: 320x180 shown at x4.
// The catalogue crops the sides of narrow cards: what matters stays in the middle.
import { C, RAINBOW } from '../js/config/Palette.js';
import { createAlien } from '../js/sim/Alien.js';
import { Backdrop } from '../js/render/Backdrop.js';
import { Blasts } from '../js/render/Blasts.js';
import { Font } from '../js/render/Font.js';
import { Lightning } from '../js/render/Lightning.js';
import { Sprites } from '../js/render/Sprites.js';

const [W, H, CENTER] = [320, 180, 160];
const CELL = 20;
/** one digit for each species, a dot where the explosion is */
const FORMATION = ['3124132041302143', '14021......21304', '.2104......0412.', '..132......023..'];
const RED = 0;
const BLAST = { x: CENTER, y: 122 };
const REDS = [{ x: CENTER - 42, y: 128 }, { x: CENTER, y: 112 }, { x: CENTER + 42, y: 128 }];

const ctx = document.getElementById('cover').getContext('2d');
ctx.imageSmoothingEnabled = false;
const sprites = new Sprites();
const font = new Font();

function stamp(image, x, y, scale = 1) {
    ctx.drawImage(image, Math.round(x - (image.width * scale) / 2), Math.round(y - (image.height * scale) / 2), image.width * scale, image.height * scale);
}

function title(text, y, scale, colorOf) {
    let x = CENTER - font.measure(text, scale) / 2;
    [...text].forEach((char, i) => {
        font.draw(ctx, char, x, y, { scale, color: colorOf(i) });
        x += font.measure(char, scale) + scale;
    });
}

function formation() {
    FORMATION.forEach((row, j) => [...row].forEach((mark, i) => {
        if (mark === '.') return;
        const alien = createAlien(0, Number(mark));
        stamp(sprites.alien(alien, (i + j) % 2).canvas, CENTER + (i - 7.5) * CELL, 84 + j * 18);
    }));
}

/** Three big reds tied by the lightning, in front of a ball of fire. */
function explosion() {
    const blasts = new Blasts(sprites);
    blasts.explode(createAlien(0, RED), BLAST, 3.2);
    for (let i = 0; i < 4; i++) blasts.tick();
    blasts.drawGlow(ctx);
    blasts.draw(ctx);
    const lightning = new Lightning();
    lightning.link(REDS, C.gold);
    lightning.draw(ctx);
    for (const { x, y } of REDS) {
        const red = sprites.alien(createAlien(0, RED), 0);
        stamp(red.halo, x, y, 2);
        stamp(red.canvas, x, y, 2);
    }
}

new Backdrop().draw(ctx, { w: W, h: H, bottom: H + 6, centerX: CENTER }, 1);
formation();
explosion();
stamp(sprites.ship.canvas, CENTER, H - 14, 1);
title('CHAIN', 6, 5, () => C.white);
title('VADERS', 44, 4, (i) => RAINBOW[i]);
