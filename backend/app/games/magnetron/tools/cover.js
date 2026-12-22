// The catalogue poster, painted by the game itself: a moment of a real run at
// 320x180, shown four times bigger with square pixels (cover.html). The ship
// carries a ring of rocks and throws a volley at THE FORGE; the logo on top.
// The catalogue crops the sides of narrow cards: what matters stays in the middle.
import { C } from '../js/config/Palette.js';
import { DT } from '../js/config/Tuning.js';
import { Backdrop } from '../js/render/Backdrop.js';
import { Effects } from '../js/render/Effects.js';
import { Font } from '../js/render/Font.js';
import { Sprites } from '../js/render/Sprites.js';
import { WorldView } from '../js/render/WorldView.js';
import { World } from '../js/sim/World.js';

const W = 320;
/** the game's view is 160 rows high: it sits at the bottom, the sky goes on over it */
const VIEW_TOP = 20;
/** the storm nebula, the sky of the forge's mission */
const SKY = 4;
/** seconds of flight before the moment kept: the boss takes its post, the ring turns */
const SETTLE = 2.2;
const SHIP = { x: 104, y: 92 };
const BOSS = { kind: 'forge', x: 238, y: 86 };
const FOES = [['lancer', 214, 40], ['drone', 178, 132], ['waver', 212, 142], ['splitter', 172, 58]];
/** rocks thrown a moment ago, flying at the forge: [ahead of the ship, height, climb] */
const VOLLEY = [[34, -8, -20], [52, 4, 0], [70, -2, -8], [92, 10, 14], [112, -12, -26], [126, 2, -4]];
const BLASTS = [[184, 52, 'medium'], [228, 120, 'small']];

const ctx = document.getElementById('cover').getContext('2d');
ctx.imageSmoothingEnabled = false;
const sprites = new Sprites();
const font = new Font();
const effects = new Effects(sprites);

function stage() {
    const world = new World({ width: W, seed: 7, spawn: false });
    Object.assign(world.ship, SHIP);
    world.steer(SHIP.x, SHIP.y);
    for (let i = 0; i < 12; i++) world.carried.push({ variant: i % 2 });
    world.bossIn([BOSS.kind], 2);
    Object.assign(world.boss, { x: BOSS.x, y: BOSS.y });
    for (let t = 0; t < SETTLE; t += DT) {
        world.ship.guard = 1;
        world.hold(true);
        world.step(DT);
        Object.assign(world.boss, { x: BOSS.x, y: BOSS.y });
    }
    world.ship.guard = 0;
    world.shots = [];
    for (const [kind, x, y] of FOES) world.addEnemy(kind, x, y);
    VOLLEY.forEach(([ahead, dy, vy], i) => {
        world.volleys.push({ x: world.ship.x + ahead, y: world.ship.y + dy, vx: 320, vy, variant: i % 2, id: 99, pierce: false, homing: false });
    });
    world.shots.push({ x: 200, y: 70, vx: -60, vy: 12 }, { x: 214, y: 100, vx: -60, vy: 2 }, { x: 190, y: 116, vx: -60, vy: -10 });
    return world;
}

/** The name in the game's own letters, over a line of field with a spark on it. */
function logo() {
    const middle = W / 2;
    const scale = 4;
    const half = Math.round(font.measure('MAGNETRON', scale) / 2);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = C.ink;
    ctx.fillRect(0, 0, W, 50);
    ctx.globalAlpha = 1;
    font.draw(ctx, 'MAGNETRON', middle, 7, { color: C.field, align: 'center', scale });
    ctx.fillStyle = C.fieldDim;
    ctx.fillRect(middle - half, 40, half * 2, 1);
    ctx.fillStyle = C.white;
    ctx.fillRect(middle + 30, 40, 6, 1);
    font.draw(ctx, 'PULL  .  THROW  .  SURVIVE', middle, 44, { color: C.gold, align: 'center', face: 'thin' });
}

const world = stage();
const backdrop = new Backdrop();
const view = new WorldView({ sprites, font, effects });
backdrop.draw(ctx, W, 0, SKY);
ctx.save();
ctx.translate(0, VIEW_TOP);
backdrop.draw(ctx, W, 0, SKY);
view.draw(ctx, world, SETTLE);
for (const [x, y, size] of BLASTS) effects.explode(x, y, size);
effects.ring(world.ship.x, world.ship.y, C.field, 30, { life: 0.6 });
effects.update(0.12);
effects.draw(ctx, font, W);
ctx.restore();
logo();
