import { C, COMBO_LOOKS, SPECIES_TONES, THEMES } from '../config/Palette.js';
import { BOSS_ROWS } from '../config/Tuning.js';
import { Ev } from '../sim/Events.js';
import { isRocket } from '../sim/Grid.js';
import { Actors } from './Actors.js';
import { Backdrop } from './Backdrop.js';
import { Blasts } from './Blasts.js';
import { BossStage } from './BossStage.js';
import { BoardView } from './BoardView.js';
import { COMBO_SCALE, COMBO_SHOWN, ComboView } from './ComboView.js';
import { Effects, MAX_SHAKE, chainColor } from './Effects.js';
import { Gestures } from './Gestures.js';
import { CELL_H } from './Layout.js';
import { Lightning } from './Lightning.js';
import { Orbs } from './Orbs.js';
import { RocketView } from './RocketView.js';
import { TierSplash } from './TierSplash.js';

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
    #rockets;
    #board;
    #boss;
    #blasts;
    #gestures;
    #combo;
    #splash;
    /** where the last explosion of the chain was */
    #lastBlast = null;
    #words = true;
    /** @type {import('../sim/Simulation.js').Simulation | null} null behind the menus */
    #sim = null;
    #theme = null;
    /** won: the counter of the combo leaves the place to the verdict */
    #won = false;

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
        this.#rockets = new RocketView(layout);
        this.#boss = new BossStage({ sprites, layout, effects: this.#effects, blasts: this.#blasts, lightning: this.#lightning, actors: this.#actors });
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

    /** Only the sky, for the menus. @param {Object} [theme] */
    clear(theme) {
        this.attach(null, { theme });
    }

    /**
     * Show another run.
     * @param {import('../sim/Simulation.js').Simulation | null} sim
     * @param {{example?: boolean, theme?: Object | null}} [look] theme: the sky; without one it changes with the waves
     */
    attach(sim, { example = false, theme = null } = {}) {
        this.#sim = sim;
        this.#theme = theme;
        this.#won = false;
        this.#layout.example = example;
        this.#layout.roof = sim?.boss ? BOSS_ROWS : 0;
        this.#boss.dress(theme?.hull);
        this.#actors.reset();
        for (const part of [this.#effects, this.#blasts, this.#gestures, this.#lightning, this.#orbs, this.#rockets, this.#combo, this.#splash, this.#boss]) part.clear();
    }

    /** Where the mothership was last seen. */
    get bossPlace() {
        return this.#boss.place;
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
        for (const event of events) {
            this.#reactions[event.type]?.(event);
            this.#boss.react(event);
        }
    }

    tick() {
        if (!this.#sim) {
            this.#backdrop.tick(0);
            return;
        }
        this.#backdrop.tick(this.#sim.over ? 0 : this.#sim.combo.tier / COMBO_LOOKS.length);
        this.#board.tick(this.#sim.grid.spots.some(({ alien }) => alien.pop > 0));
        if (this.#sim.boss) this.#boss.tick(this.#sim.boss);
        this.#blasts.tick();
        this.#rockets.tick();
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
        this.#backdrop.draw(ctx, this.#layout, this.#theme ?? waveTheme(this.#sim));
        if (this.#sim) this.#drawFight(ctx, field);
        overlay(ctx);
    }

    #drawFight(ctx, field) {
        const { shake, flash } = this.#effects;
        ctx.save();
        if (shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * shake), Math.round((Math.random() - 0.5) * shake));
        const behind = () => {
            this.#blasts.drawGlow(ctx);
            if (this.#sim.boss) this.#boss.drawDeck(ctx);
            if (field && !this.#sim.over && !this.#won) this.#combo.draw(ctx, this.#sim.combo);
            this.#gestures.draw(ctx);
        };
        const between = () => {
            this.#rockets.drawLanes(ctx, this.#sim.grid.spots, this.#actors);
            this.#splash.drawFigure(ctx);
        };
        const above = () => {
            if (this.#sim.boss) this.#boss.draw(ctx, this.#sim.boss);
        };
        this.#board.draw(ctx, this.#sim, { field, ship: !this.#sim.over, behind, between, above });
        this.#lightning.draw(ctx);
        this.#effects.draw(ctx);
        this.#blasts.draw(ctx);
        this.#rockets.draw(ctx);
        this.#gestures.drawRefusal(ctx);
        this.#orbs.draw(ctx);
        this.#splash.drawLetters(ctx);
        ctx.restore();
        if (flash > 0) {
            ctx.fillStyle = `rgba(255, 255, 255, ${flash.toFixed(2)})`;
            ctx.fillRect(0, 0, this.#layout.w, this.#layout.h);
        }
        this.#effects.drawTexts(ctx, this.#font);
    }

    /** A level is won. */
    celebrate() {
        this.#won = true;
        this.#confetti();
        this.#effects.flash = 0.5;
    }

    #confetti() {
        const { left, right, shipY } = this.#layout;
        this.#effects.confetti(left, shipY, 1, CONFETTI);
        this.#effects.confetti(right, shipY, -1, CONFETTI);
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
        if (this.#words) this.#splash.show(tier);
        this.#confetti();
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
            if (isRocket(alien)) this.#onLaunch(alien, { x, y });
        }
        if (!this.#layout.example) this.#launchOrbs(spots);
        this.#addShake(1.5 + spots.length * 0.5 + chain);
        if (chain > 1) this.#effects.flash = Math.max(this.#effects.flash, Math.min(0.4, chain * 0.1));
    }

    #onLaunch({ upright }, from) {
        this.#rockets.launch(upright, from);
        this.#effects.flash = Math.max(this.#effects.flash, 0.25);
        this.#addShake(3);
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
        const { centerX, deckY } = this.#layout;
        this.#effects.say('ALL CLEAR!', centerX, deckY + 40, { color: C.gold, scale: 2, life: 80 });
        this.#effects.say(`+${points}`, centerX, deckY + 62, { scale: 2, life: 80 });
        this.#effects.flash = 0.5;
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
        this.#effects.addShake(amount);
    }
}

function waveTheme(sim) {
    return THEMES[((sim?.wave ?? 1) - 1) % THEMES.length];
}
