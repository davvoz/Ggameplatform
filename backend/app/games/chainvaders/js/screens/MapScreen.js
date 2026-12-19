import { C } from '../config/Palette.js';
import { LEVELS_PER_WORLD, MAX_STARS, WORLDS, isBoss, levelAt, levelName } from '../config/Worlds.js';
import { mapPath } from '../render/ui/mapPath.js';
import { line } from '../render/shapes.js';
import { Goal } from '../sim/Goal.js';
import { MenuScreen } from './Screen.js';
import { backButton } from './backButton.js';

const NODE = { w: 24, h: 20 };
const BOSS = { w: 38, h: 26 };
const AREA = { top: 58, bottom: 74, side: 24, maxW: 360 };
const DOT_STEP = 7;
const SHIP_SPEED = 0.14;
/** the ship waits for the wipe to open before it moves */
const WIPE_ROOM = 20;
const CLOSED = { fill: '#2a2452', edge: '#17132f' };
const DARK_ROAD = '#4a437c';

const nodeId = (level) => `level-${level}`;
const LEVEL_OF = new Map(Array.from({ length: LEVELS_PER_WORLD }, (_, level) => [nodeId(level), level]));
const sizeOf = (level) => (isBoss({ level }) ? BOSS : NODE);

/** The ten levels of a world, on a path that climbs to the boss. */
export class MapScreen extends MenuScreen {
    #world;
    /** the level the ship stands on */
    #level;
    /** where the ship is now, in steps of the path */
    #shipAt;

    enter() {
        const { world, level, from } = this.params;
        this.#world = world;
        this.#level = level ?? this.app.career.current(world).level;
        this.#shipAt = from ?? this.#level;
        this.menu.setFocus(nodeId(this.#level));
        this.app.renderer.clear(WORLDS[world].theme);
    }

    tick() {
        super.tick();
        if (this.age > WIPE_ROOM) this.#shipAt += (this.#level - this.#shipAt) * SHIP_SPEED;
    }

    #place(level) {
        return { world: this.#world, level };
    }

    #path() {
        const { w, h } = this.app.layout;
        const width = Math.min(AREA.maxW, w - AREA.side * 2);
        return mapPath(LEVELS_PER_WORLD, { x: (w - width) / 2, y: AREA.top, w: width, h: h - AREA.top - AREA.bottom });
    }

    layout() {
        const { w, h } = this.app.layout;
        const nodes = this.#path().map(({ x, y }, level) => {
            const size = sizeOf(level);
            return { id: nodeId(level), custom: true, hover: false, x: x - size.w / 2, y: y - size.h / 2, ...size };
        });
        const disabled = !this.app.career.isOpen(this.#place(this.#level));
        return [...nodes, backButton(h), { id: 'play', label: 'PLAY', kind: 'primary', disabled, x: w - 67, y: h - 22, w: 62, h: 17 }];
    }

    scene(ctx) {
        const world = WORLDS[this.#world];
        this.app.ui.header(ctx, world.name, world.accent);
        const path = this.#path();
        this.#road(ctx, path, world.accent);
        path.forEach((spot, level) => this.#node(ctx, spot, level));
        this.#ship(ctx, path);
        this.#brief(ctx);
    }

    /** Dots from a level to the next, lit as far as the player can go. */
    #road(ctx, path, accent) {
        path.slice(1).forEach((to, i) => {
            const from = path[i];
            const color = this.app.career.isOpen(this.#place(i + 1)) ? accent : DARK_ROAD;
            const count = Math.round(Math.hypot(to.x - from.x, to.y - from.y) / DOT_STEP);
            for (let k = 1; k < count; k++) {
                const dot = between(from, to, k / count);
                line(ctx, dot, dot, { color, thick: 2 });
            }
        });
    }

    #node(ctx, { x, y }, level) {
        const { ui, career } = this.app;
        const place = this.#place(level);
        const { accent, shade } = WORLDS[this.#world];
        const open = career.isOpen(place);
        const { w, h } = sizeOf(level);
        const box = { x: x - w / 2, y: y - h / 2, w, h };
        const calling = career.starsOf(place) === 0 && this.age % 40 < 20;
        ui.panel(ctx, box, open ? { fill: calling ? accent : shade, edge: CLOSED.edge } : CLOSED);
        if (isBoss(place)) this.#drawBoss(ctx, box, open);
        else if (open) ui.text(ctx, String(level + 1), x, box.y + 5);
        else this.#drawLock(ctx, x, box.y + 3);
        if (open) this.#stars(ctx, x, box.y + h + 1, career.starsOf(place));
        if (level === this.#level) ui.corners(ctx, box, { gap: this.age % 40 < 20 ? 2 : 3, color: C.white, size: 5 });
    }

    #drawBoss(ctx, { x, y, w, h }, open) {
        const { mothership } = this.app.ui.icons;
        ctx.drawImage(mothership, Math.round(x + (w - mothership.width) / 2), Math.round(y + 3));
        if (open) return;
        ctx.fillStyle = 'rgba(23, 19, 47, 0.5)';
        ctx.fillRect(Math.round(x), Math.round(y), w, h);
        this.#drawLock(ctx, x + w / 2, y + 6);
    }

    #drawLock(ctx, x, y) {
        const { lock } = this.app.ui.icons;
        ctx.drawImage(lock, Math.round(x - lock.width / 2), Math.round(y));
    }

    #stars(ctx, x, y, won) {
        const { tinyStar, emptyTinyStar } = this.app.ui.icons;
        const step = tinyStar.width - 1;
        const left = Math.round(x - (step * MAX_STARS) / 2);
        for (let i = 0; i < MAX_STARS; i++) ctx.drawImage(i < won ? tinyStar : emptyTinyStar, left + i * step, Math.round(y));
    }

    /** The ship flies along the path and stays above the level it has reached. */
    #ship(ctx, path) {
        const step = Math.min(path.length - 1, Math.max(0, this.#shipAt));
        const part = step - Math.floor(step);
        const spot = between(path[Math.floor(step)], path[Math.ceil(step)], part);
        const { canvas } = this.app.sprites.ship;
        const above = sizeOf(Math.round(step)).h / 2 + canvas.height + 1;
        ctx.drawImage(canvas, Math.round(spot.x - canvas.width / 2), Math.round(spot.y - above + Math.sin(this.age / 10) * 2));
    }

    /** The level chosen and what it asks. */
    #brief(ctx) {
        const { ui, layout, career } = this.app;
        const place = this.#place(this.#level);
        const open = career.isOpen(place);
        const x = layout.w / 2;
        const y = layout.h - 47;
        ui.text(ctx, `LEVEL ${levelName(place)}${isBoss(place) ? ' - BOSS' : ''}`, x, y);
        ui.text(ctx, open ? new Goal(levelAt(place).goal).text : 'WIN THE ONE BEFORE', x, y + 11, { color: open ? C.gold : C.grey });
    }

    #play() {
        const place = this.#place(this.#level);
        if (this.app.career.isOpen(place)) this.app.show('fight', { place });
        else this.app.audio.play('deny');
    }

    key(action) {
        super.key(action);
        // the arrows may have moved to another level
        this.#level = LEVEL_OF.get(this.menu.focus) ?? this.#level;
    }

    /** A level is chosen first and played with a second press. */
    action(id) {
        const level = LEVEL_OF.get(id) ?? this.#level;
        if (id === 'back') this.back();
        else if (level === this.#level) this.#play();
        else this.#level = level;
    }

    back() {
        this.app.show('worlds', { world: this.#world });
    }
}

function between(from, to, part) {
    return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
}
