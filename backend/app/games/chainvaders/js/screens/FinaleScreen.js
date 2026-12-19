import { FinaleTally } from '../app/FinaleTally.js';
import { C } from '../config/Palette.js';
import { WORLDS } from '../config/Worlds.js';
import { Effects } from '../render/Effects.js';
import { bakeQueen } from '../render/bossSprite.js';
import { Dancers } from '../render/finale/Dancers.js';
import { Escape } from '../render/finale/Escape.js';
import { Fireworks } from '../render/finale/Fireworks.js';
import { HallView } from '../render/finale/HallView.js';
import { Meltdown } from '../render/finale/Meltdown.js';
import { blink } from '../render/ui/ease.js';
import { MenuScreen } from './Screen.js';

/** a tap of the fight must not skip the first act */
const DEAF_TICKS = 40;
/** the title falls, then the stars are counted */
const COUNT_FROM = 50;
const BUTTON = { w: 94, h: 20 };
/** ticks of a step of the dance: two steps of the song for each quarter */
const BEAT = 27;
const SHOW_EVERY = 26;
/** from the edges of the screen */
const MARGIN = 26;
const CONFETTI = 34;
const NOTES = 5;

/**
 * The end of the game: the queen melts down, the ship rides the explosion home,
 * and every star won is counted for the rank of the player. A tap moves on to
 * the next act; in the last one it launches fireworks.
 */
export class FinaleScreen extends MenuScreen {
    /** @type {{length: number, tick: () => void, draw: (ctx: CanvasRenderingContext2D) => void}[]} the acts before the party */
    #acts;
    /** ticks since the act, or the party, began */
    #actAge = 0;
    #tally;
    #hall;
    #fireworks;
    #dancers;
    #effects = new Effects();
    #rankAge = Infinity;
    #notes = 0;

    enter() {
        const { app } = this;
        const ship = bakeQueen();
        // where the fight has left her
        this.#acts = [new Meltdown({ ship, from: app.renderer.bossPlace, app }), new Escape({ ship, app })];
        this.#tally = new FinaleTally(WORLDS.map((_, world) => app.career.worldStars(world)));
        this.#hall = new HallView(app);
        this.#dancers = new Dancers(app.sprites);
        this.#fireworks = new Fireworks(app.sprites, () => app.audio.play('firework', this.#notes++ % NOTES));
        app.renderer.clear(WORLDS.at(-1).theme);
    }

    /** Silence until the explosion. */
    get music() {
        return this.#acts?.length === 2 ? null : 'finale';
    }

    get #isParty() {
        return this.#acts.length === 0;
    }

    get #countAge() {
        return this.#actAge - COUNT_FROM;
    }

    get #isCounted() {
        return this.#countAge > this.#tally.length;
    }

    // ---- time

    tick() {
        super.tick();
        this.#actAge++;
        if (this.#isParty) {
            this.#tickParty();
            return;
        }
        const [act] = this.#acts;
        act.tick();
        if (this.#actAge >= act.length) this.#nextAct();
    }

    #nextAct() {
        this.#acts.shift();
        this.#actAge = 0;
    }

    #tickParty() {
        this.#rankAge++;
        this.#effects.tick();
        this.#fireworks.tick();
        if (this.#countAge > 0 && !this.#isCounted) this.#count();
        if (this.#isCounted && this.#actAge % SHOW_EVERY === 0) this.#launch(this.#somewhere);
    }

    #count() {
        const { audio } = this.app;
        const { landed, stars, rank } = this.#tally.newsAt(this.#countAge);
        if (landed !== null) {
            const { x, y } = this.#hall.medal(landed);
            audio.play('medal', landed);
            this.#effects.spark(x, y, C.gold, 24, 3);
            this.#effects.addShake(4);
        }
        if (stars > 0 && this.#countAge % 3 === 0) audio.play('tick', Math.floor(this.#countAge / 12));
        if (rank !== null) this.#promote(rank);
    }

    /** A new rank: the best moment of the count. */
    #promote(rank) {
        const { x, y } = this.#hall.rankPlace;
        this.#rankAge = 0;
        this.app.audio.play('tier', rank);
        this.#effects.wave(x, y, C.gold);
        this.#effects.addShake(5);
        this.#throwConfetti();
        this.#launch(this.#somewhere);
    }

    #throwConfetti() {
        const { w, h } = this.app.layout;
        this.#effects.confetti(0, h - 20, 1, CONFETTI);
        this.#effects.confetti(w, h - 20, -1, CONFETTI);
    }

    /** A place in the sky where the words do not hide it: at the sides when there is room, or above and below them. */
    get #somewhere() {
        const { w } = this.app.layout;
        const { words, above, below } = this.#hall.sky;
        const side = (w - words) / 2 - MARGIN;
        const isWide = side > MARGIN;
        const x = isWide ? MARGIN + Math.random() * (side - MARGIN / 2) : MARGIN + Math.random() * (w - MARGIN * 2);
        const [from, to] = isWide || Math.random() < 0.6 ? [isWide ? MARGIN : below[0], below[1]] : above;
        return { x: isWide && Math.random() < 0.5 ? w - x : x, y: from + Math.random() * Math.max(0, to - from) };
    }

    #launch(place) {
        this.#fireworks.launch(place, this.#hall.floorY);
        this.app.audio.play('rocket');
    }

    // ---- the player

    press(point) {
        const isButton = this.menu.buttons.some(({ x, y, w, h }) => point.x >= x && point.x < x + w && point.y >= y && point.y < y + h);
        if (isButton) super.press(point);
        else if (this.#isCounted) this.#launch(point);
        else this.#skip();
    }

    key(action) {
        if (this.#isCounted) super.key(action);
        else if (action === 'confirm' || action === 'back') this.#skip();
    }

    /** On to the next act, or to the end of the count. */
    #skip() {
        if (this.age < DEAF_TICKS) return;
        if (!this.#isParty) this.#nextAct();
        else this.#hurry();
    }

    #hurry() {
        const { index } = this.#tally.at(this.#countAge).rank;
        this.#actAge = COUNT_FROM + this.#tally.length + 1;
        const { rank } = this.#tally.at(this.#tally.length);
        if (rank.index > index) this.#promote(rank.index);
    }

    action() {
        this.app.show('levelResults', this.params);
    }

    back() {
        this.action();
    }

    // ---- picture

    layout() {
        if (!this.#isParty || !this.#isCounted) return [];
        const { w } = this.app.layout;
        return [{ id: 'continue', label: 'CONTINUE', kind: 'primary', x: Math.round((w - BUTTON.w) / 2), y: this.#hall.rows.button, ...BUTTON }];
    }

    scene(ctx) {
        if (!this.#isParty) {
            this.#acts[0].draw(ctx);
            return;
        }
        const { layout, ui } = this.app;
        const { shake } = this.#effects;
        const age = this.#actAge;
        ctx.save();
        if (shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * shake), Math.round((Math.random() - 0.5) * shake));
        this.#fireworks.draw(ctx);
        this.#dancers.draw(ctx, { w: layout.w, y: this.#hall.floorY, age, beat: BEAT });
        this.#hall.draw(ctx, { age, count: this.#tally.at(this.#countAge), rankAge: this.#rankAge });
        this.#effects.draw(ctx);
        ctx.restore();
        if (this.#isCounted && blink(age, 80)) ui.text(ctx, 'TAP THE SKY!', layout.w / 2, this.#hall.rows.button + BUTTON.h + 4, { color: C.cyan });
    }
}
