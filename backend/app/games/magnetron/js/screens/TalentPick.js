import { TALENTS } from '../config/Talents.js';
import { inside } from '../render/ui.js';

/** seconds the tree waits before it takes a tap, so a hurried tap from the play picks nothing */
const ARM_TIME = 0.4;
/** seconds the tree takes to fade in over the play */
const FADE_IN = 0.35;

/**
 * Choosing talents while the run stands still: a tap on a talent shows it,
 * LEARN learns it, FLY ON goes on. On keys the arrows walk the tree, Space
 * learns, Enter flies on (or the arrows go up to FLY ON and Space takes it).
 */
export class TalentPick {
    #app;
    #world;
    #onDone;
    selected = 'reach';
    /** 'tree', or 'done' when the keys point at FLY ON */
    focus = 'tree';
    #age = 0;

    /** @param {() => void} onDone called on FLY ON, with the run still standing on the talents */
    constructor(app, world, onDone) {
        this.#app = app;
        this.#world = world;
        this.#onDone = onDone;
        this.selected = Object.keys(TALENTS).find((id) => !world.talents.blocker(id)) ?? 'reach';
    }

    tick(dt) {
        this.#age += dt;
    }

    get #armed() {
        return this.#age >= ARM_TIME;
    }

    draw(ctx, clock) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, this.#age / FADE_IN);
        this.#app.talentTree.draw(ctx, this.#world.talents, { width: this.#app.view.w, selected: this.selected, clock, focus: this.focus });
        ctx.restore();
    }

    down(point) {
        if (!this.#armed) return;
        const tree = this.#app.talentTree;
        const width = this.#app.view.w;
        const { learn, done } = tree.buttons(width);
        if (inside(point, done)) this.#done();
        else if (inside(point, learn)) this.#learn();
        else this.#select(tree.talentAt(point, width));
    }

    key(action) {
        if (!this.#armed) return;
        if (action === 'confirm') this.#done();
        else if (action === 'fire') this.#fire();
        else this.#walk(action);
    }

    #fire() {
        if (this.focus === 'done') this.#done();
        else this.#learn();
    }

    #select(id) {
        if (!id) return;
        this.selected = id;
        this.focus = 'tree';
        this.#app.sfx.play('click');
    }

    #learn() {
        const rank = this.#world.learn(this.selected);
        this.#app.sfx.play(rank ? 'learn' : 'deny');
        this.#app.feedback.show(this.#world.takeEvents());
    }

    #done() {
        this.#app.sfx.play('go');
        this.#onDone();
    }

    /** The arrows go to the nearest talent that way; up from the top row is FLY ON. */
    #walk(direction) {
        const nodes = this.#app.talentTree.nodes(this.#app.view.w);
        if (this.focus === 'done') {
            if (direction === 'down') this.focus = 'tree';
            return;
        }
        const here = nodes[this.selected];
        const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[direction] ?? [0, 0];
        const ahead = Object.entries(nodes).filter(([, box]) => (box.x - here.x) * dx + (box.y - here.y) * dy > 0);
        if (ahead.length === 0) {
            if (direction === 'up') this.focus = 'done';
            return;
        }
        const cost = ([, box]) => Math.abs(box.x - here.x) * (dx ? 1 : 3) + Math.abs(box.y - here.y) * (dy ? 1 : 3);
        this.selected = ahead.reduce((best, entry) => (cost(entry) < cost(best) ? entry : best))[0];
        this.#app.sfx.play('click');
    }
}
