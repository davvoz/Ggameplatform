import { C, COMBO_LOOKS, SPECIES_TONES } from '../config/Palette.js';
import { Ev } from '../sim/Events.js';
import { Actors } from './Actors.js';
import { Backdrop } from './Backdrop.js';
import { Blasts } from './Blasts.js';
import { BoardView } from './BoardView.js';
import { COMBO_SCALE, COMBO_SHOWN, ComboView } from './ComboView.js';
import { Effects, chainColor } from './Effects.js';
import { Gestures } from './Gestures.js';
import { CELL_H } from './Layout.js';
import { Lightning } from './Lightning.js';
import { Orbs } from './Orbs.js';
import { TierSplash } from './TierSplash.js';

const MAX_SHAKE = 9;
const BIG_POINTS = 500;
const CONFETTI = 20;
const MAX_POWER = 1.5;
const SPLASH_BLOCK = 3;
const CHAIN_LINE = 18;
const CHAIN_ROOM = 40;
const CHAIN_LIFE = 38;

/** Turns the simulation into a picture. It reads the run and never changes it. */
export class Renderer {
    #canvas;
    #ctx;
    #sprites;
    #font;
    #layout;
    #actors = new Actors();
    #effects = new Effects();
    #backdrop = new Backdrop();
    #lightning = new Lightning();
    #orbs = new Orbs();
    #board;
    #blasts;
    #gestures;
    #combo;
    #splash;
    /** where the last explosion of the chain was */
    #lastBlast = null;
    #words = true;
    #sim = null;

    /** Reactions to what happens in the run, one for each kind of event. */
    #reactions = {
        [Ev.GRAB]: (event) => this.#onGrab(event),
        [Ev.FIRE]: (event) => this.#onFire(event),
        [Ev.LAND]: ({ col }) => this.#onLand(col),
        [Ev.DENY]: ({ col }) => this.#onDeny(col),
        [Ev.MATCH]: (event) => this.#onMatch(event),
        [Ev.BURST]: (event) => this.#onBurst(event),
        [Ev.COMBO_LOST]: ({ count }) => this.#onComboLost(count),
        [Ev.CRACK]: ({ spot }) => this.#onCrack(spot),
        [Ev.ROW]: () => this.#addShake(1.5),
        [Ev.CLEAR]: (event) => this.#onClear(event),
        [Ev.STUN]: () => this.#onStun(),
        [Ev.OVER]: () => this.#onOver(),
    };

    /**
     * @param {HTMLCanvasElement} canvas
     * @param {{sprites: import('./Sprites.js').Sprites, font: import('./Font.js').Font, layout: import('./Layout.js').Layout}} parts
     */
    constructor(canvas, { sprites, font, layout }) {
        this.#canvas = canvas;
        this.#ctx = canvas.getContext('2d', { alpha: false });
        this.#sprites = sprites;
        this.#font = font;
        this.#layout = layout;
        this.#board = new BoardView(sprites, this.#actors, layout);
        this.#blasts = new Blasts(sprites);
        this.#gestures = new Gestures(sprites, layout);
        this.#combo = new ComboView(font, layout);
        this.#splash = new TierSplash(font, layout);
    }

    /** @param {number} width @param {number} height size of the window in CSS pixels */
    resize(width, height) {
        const ratio = globalThis.devicePixelRatio || 1;
        const layout = this.#layout;
        layout.fit(width * ratio, height * ratio);
        this.#canvas.width = layout.w;
        this.#canvas.height = layout.h;
        this.#canvas.style.width = `${(layout.w * layout.scale) / ratio}px`;
        this.#canvas.style.height = `${(layout.h * layout.scale) / ratio}px`;
        this.#ctx.imageSmoothingEnabled = false;
        this.#actors.reset();
    }

    /** Show another run. */
    attach(sim, { example = false } = {}) {
        this.#sim = sim;
        this.#layout.example = example;
        this.#actors.reset();
        for (const part of [this.#effects, this.#blasts, this.#gestures, this.#lightning, this.#orbs, this.#combo, this.#splash]) part.clear();
    }

    /** True while the name of a new tier is on the screen. */
    get splashing() {
        return this.#splash.active;
    }

    /**
     * @param {Object[]} events
     * @param {{words?: boolean}} [show] false when a message already fills the place of the tier names
     */
    handle(events, { words = true } = {}) {
        this.#words = words;
        for (const event of events) this.#reactions[event.type]?.(event);
    }

    tick() {
        this.#backdrop.tick(this.#sim.over ? 0 : this.#sim.combo.tier / COMBO_LOOKS.length);
        this.#board.tick(this.#sim.grid.spots.some(({ alien }) => alien.pop > 0));
        this.#blasts.tick();
        this.#gestures.tick();
        this.#actors.tick(this.#sim, this.#layout);
        this.#effects.tick();
        this.#lightning.tick();
        this.#combo.tick(this.#sim.combo);
        for (const { x, y, color } of this.#orbs.tick()) {
            this.#combo.punch(2);
            this.#effects.spark(x, y, color, 5);
        }
        const pieces = this.#splash.tick();
        if (pieces) this.#effects.crumble(pieces.blocks, SPLASH_BLOCK, pieces.color, 2);
    }

    /**
     * @param {(ctx: CanvasRenderingContext2D) => void} overlay drawn on top, never shaken
     * @param {{field?: boolean}} [show] the lanes and the line of a real fight
     */
    draw(overlay, { field = true } = {}) {
        const ctx = this.#ctx;
        const { shake, flash } = this.#effects;
        this.#backdrop.draw(ctx, this.#layout, this.#sim.wave);
        ctx.save();
        if (shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * shake), Math.round((Math.random() - 0.5) * shake));
        const behind = () => {
            this.#blasts.drawGlow(ctx);
            if (field && !this.#sim.over) this.#combo.draw(ctx, this.#sim.combo);
            this.#gestures.draw(ctx);
        };
        this.#board.draw(ctx, this.#sim, { field, ship: !this.#sim.over, behind, between: () => this.#splash.drawFigure(ctx) });
        this.#lightning.draw(ctx);
        this.#effects.draw(ctx);
        this.#blasts.draw(ctx);
        this.#gestures.drawRefusal(ctx);
        this.#orbs.draw(ctx);
        this.#splash.drawLetters(ctx);
        ctx.restore();
        if (flash > 0) {
            ctx.fillStyle = `rgba(255, 255, 255, ${flash.toFixed(2)})`;
            ctx.fillRect(0, 0, this.#layout.w, this.#layout.h);
        }
        this.#effects.drawTexts(ctx, this.#font);
        overlay(ctx);
    }

    // ---- reactions

    #onGrab({ col, aliens }) {
        this.#gestures.pull(col, this.#rowsOf(col), aliens[0].species);
        this.#actors.recoil = -2;
    }

    #onFire({ col, aliens }) {
        this.#actors.recoil = 5;
        this.#gestures.shoot(col, this.#rowsOf(col), aliens[0].species);
    }

    #onLand(col) {
        this.#actors.bump(col);
        this.#gestures.land(col, this.#rowsOf(col) - 1);
    }

    #onDeny(col) {
        this.#board.deny(col);
        this.#gestures.refuse(col, Math.max(0, this.#rowsOf(col) - 1));
    }

    #rowsOf(col) {
        return this.#sim.grid.cols[col].length;
    }

    #onMatch({ spots, points, chain, bomb, tier, tierUp }) {
        const { left, right, boardTop } = this.#layout;
        const places = spots.map(({ alien }) => this.#actors.place(alien));
        const average = (axis) => places.reduce((sum, place) => sum + place[axis], 0) / places.length;
        const blast = { x: average('x'), y: average('y') };
        const { main, light } = SPECIES_TONES[spots[0].alien.species];
        const color = chain > 1 ? chainColor(chain) : main;
        this.#lightning.link(places, color);
        let textY = blast.y;
        if (chain > 1) {
            // two lines of text, never under the score bar
            textY = Math.max(blast.y, boardTop + CHAIN_ROOM);
            this.#showChain(chain, blast, textY - CHAIN_LINE);
        }
        this.#lastBlast = blast;
        const x = Math.min(right - 18, Math.max(left + 18, blast.x));
        this.#effects.say(`+${points}`, x, textY, { color: chain > 1 ? color : light, scale: points >= BIG_POINTS ? 2 : 1 });
        this.#combo.punch();
        if (tierUp) this.#showTier(tier);
        if (bomb) this.#effects.flash = 0.45;
    }

    /** A link of the chain: the arc jumps from the explosion that caused it. */
    #showChain(chain, blast, y) {
        const color = chainColor(chain);
        if (this.#lastBlast) this.#lightning.arc(this.#lastBlast, blast, color);
        this.#effects.wave(blast.x, blast.y, color);
        this.#effects.say(`CHAIN X${chain}`, this.#layout.centerX, y, { color, scale: 2, life: CHAIN_LIFE });
    }

    #showTier(tier) {
        const { left, right, shipY } = this.#layout;
        if (this.#words) this.#splash.show(tier);
        this.#effects.confetti(left, shipY, 1, CONFETTI);
        this.#effects.confetti(right, shipY, -1, CONFETTI);
        this.#effects.flash = Math.max(this.#effects.flash, 0.3);
        this.#addShake(3 + tier);
    }

    /** The counter turns grey and falls to pieces. */
    #onComboLost(count) {
        if (count >= COMBO_SHOWN) this.#effects.crumble(this.#combo.blocks(count), COMBO_SCALE, C.grey);
    }

    #onBurst({ spots, chain }) {
        for (const { alien } of spots) {
            const { x, y } = this.#actors.place(alien);
            this.#blasts.explode(alien, { x, y }, Math.min(MAX_POWER, 1 + (chain - 1) * 0.12));
        }
        if (!this.#layout.example) this.#launchOrbs(spots);
        this.#addShake(1.5 + spots.length * 0.5 + chain);
        if (chain > 1) this.#effects.flash = Math.max(this.#effects.flash, Math.min(0.4, chain * 0.1));
    }

    /** One comet for each species, or the sky would be full of them. */
    #launchOrbs(spots) {
        const first = new Map(spots.map(({ alien }) => [alien.species, alien]));
        for (const alien of first.values()) this.#orbs.launch(this.#actors.place(alien), this.#combo.center, SPECIES_TONES[alien.species].main);
    }

    #onCrack({ alien }) {
        this.#blasts.crack(this.#actors.place(alien));
    }

    #onClear({ points }) {
        const { centerX, boardTop } = this.#layout;
        this.#effects.say('ALL CLEAR!', centerX, boardTop + 40, { color: C.gold, scale: 2, life: 80 });
        this.#effects.say(`+${points}`, centerX, boardTop + 62, { scale: 2, life: 80 });
        this.#effects.flash = 0.5;
    }

    #onStun() {
        const { shipX } = this.#actors;
        const { shipY, left, right } = this.#layout;
        for (const side of [-1, -0.4, 0.4, 1]) {
            this.#blasts.throwBit({ name: 'star', x: shipX + side * 8, y: shipY - 6, vx: side * 1.6, vy: -2.6, gravity: 0.13, life: 46 });
        }
        this.#effects.say('ZAPPED!', Math.min(right - 22, Math.max(left + 22, shipX)), shipY - 26, { color: C.red });
        this.#addShake(6);
    }

    #onOver() {
        const { shipX } = this.#actors;
        const { shipY } = this.#layout;
        this.#effects.shatter(this.#sprites.ship, shipX, shipY, 2);
        for (const alien of this.#sim.held) this.#blasts.explode(alien, { x: shipX, y: shipY - CELL_H / 2 });
        this.#effects.spark(shipX, shipY, C.gold, 40, 4);
        this.#effects.flash = 0.8;
        this.#addShake(MAX_SHAKE);
    }

    #addShake(amount) {
        this.#effects.shake = Math.min(MAX_SHAKE, this.#effects.shake + amount);
    }
}
