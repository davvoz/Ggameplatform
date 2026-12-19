import { C, SPECIES_TONES } from '../config/Palette.js';
import { Ev } from '../sim/Events.js';
import { BossView } from './BossView.js';
import { MAX_SHAKE } from './Effects.js';
import { CELL_H } from './Layout.js';

const POWER = 1.5;
/** half of the longest words under the mothership */
const WORDS_ROOM = 46;
const TRICK_NAMES = { bombs: 'BOMBS', iron: 'IRON', rockets: 'ROCKETS' };

/** The scenes of the mothership: its picture and what everything else does around it. */
export class BossStage {
    #view;
    #layout;
    #effects;
    #blasts;
    #lightning;
    #actors;
    /** the armours broken in this tick */
    #broken = [];

    #reactions = {
        [Ev.BOSS_HIT]: (event) => this.#onHit(event),
        [Ev.BOSS_SHIELD]: ({ isShut }) => this.#onShield(isShut),
        [Ev.BOSS_ANGRY]: () => this.#onAngry(),
        [Ev.BOSS_DOWN]: ({ isLast }) => this.#view.die({ burnsOn: isLast }),
        [Ev.BOSS_BREAK]: () => this.#view.die(),
        [Ev.BOSS_ARM]: ({ tricks }) => this.#onArm(tricks),
        [Ev.BOSS_FORGE]: ({ aliens }) => this.#onForge(aliens),
        [Ev.BOSS_DROP]: ({ col }) => this.#onDrop(col),
        [Ev.BOSS_DIZZY]: () => this.#onDizzy(),
        [Ev.CRACK]: ({ spot }) => this.#broken.push(spot.alien),
        [Ev.BOSS_RIVET]: () => this.#onRivet(),
        [Ev.BOSS_OPEN]: () => this.#onOpen(),
        [Ev.BOSS_SHUT]: () => this.#onShut(),
    };

    /**
     * @param {Object} parts
     * @param {import('./Sprites.js').Sprites} parts.sprites
     * @param {import('./Layout.js').Layout} parts.layout
     * @param {import('./Effects.js').Effects} parts.effects
     * @param {import('./Blasts.js').Blasts} parts.blasts
     * @param {import('./Lightning.js').Lightning} parts.lightning
     * @param {import('./Actors.js').Actors} parts.actors
     */
    constructor({ sprites, layout, effects, blasts, lightning, actors }) {
        this.#view = new BossView(sprites, layout);
        this.#layout = layout;
        this.#effects = effects;
        this.#blasts = blasts;
        this.#lightning = lightning;
        this.#actors = actors;
    }

    clear() {
        this.#view.clear();
    }

    /** @param {string} [hull] the colour of its hull */
    dress(hull) {
        this.#view.dress(hull);
    }

    /** @param {Object} event */
    react(event) {
        this.#reactions[event.type]?.(event);
    }

    /** @param {import('../sim/Boss.js').Boss} boss */
    tick(boss) {
        this.#broken.length = 0;
        const { spots, falls, forms } = this.#view.tick(boss);
        for (const spot of spots) this.#blasts.explode({ kind: 'normal', species: Math.round(spot.x) % SPECIES_TONES.length }, spot, 1.3);
        if (spots.length > 0) this.#effects.addShake(2);
        if (falls) this.#fall();
        if (falls && boss.isRising) this.#sayInTheMiddle('CLEARED?', { color: C.gold, life: 70 });
        if (forms) this.#reveal();
    }

    get place() {
        return this.#view.place;
    }

    drawDeck(ctx) {
        this.#view.drawDeck(ctx);
    }

    draw(ctx, boss) {
        this.#view.draw(ctx, boss);
    }

    #fall() {
        const { x, y } = this.#view.place;
        this.#effects.shatter(this.#view, x, y, 2.4);
        this.#blasts.explode({ kind: 'bomb', species: 0 }, { x, y }, POWER);
        this.#effects.wave(x, y, C.gold);
        this.#effects.flash = 0.8;
        this.#effects.addShake(MAX_SHAKE);
    }

    /** What comes out of the pieces. */
    #reveal() {
        const { x, y } = this.#view.place;
        for (const color of [C.gold, C.red]) this.#effects.wave(x, y, color);
        this.#effects.spark(x, y, C.gold, 60, 5);
        this.#effects.flash = 0.7;
        this.#effects.addShake(MAX_SHAKE);
        this.#sayInTheMiddle('THE QUEEN!', { color: C.red, life: 85 });
    }

    #sayInTheMiddle(text, look) {
        const { centerX, lineY } = this.#layout;
        this.#effects.say(text, centerX, lineY - 60, { scale: 2, ...look });
    }

    /** The tricks of the other worlds, by name: the player knows what to do. */
    #onArm(tricks) {
        this.#sayBelow(`${tricks.map((trick) => TRICK_NAMES[trick]).join(' + ')}!`, { color: C.orange, life: 95 }, 3.4);
        this.#effects.wave(this.#view.place.x, this.#view.place.y, C.orange);
    }

    #onForge(aliens) {
        for (const alien of aliens) this.#lightning.arc(this.#view.core, this.#actors.place(alien), C.steel);
    }

    #onHit({ aliens, damage }) {
        this.#view.hit();
        const { x, y } = this.#view.place;
        this.#blasts.explode(aliens[0], { x, y: y + CELL_H / 2 }, POWER);
        this.#effects.say(`-${damage}`, x, y + CELL_H * 1.5, { color: C.gold, scale: aliens.length > 1 ? 3 : 2 });
        this.#effects.flash = Math.max(this.#effects.flash, aliens.length > 1 ? 0.45 : 0.2);
        this.#effects.addShake(3 + damage);
    }

    #onShield(isShut) {
        if (isShut) this.#view.rattle();
        else this.#view.refuse();
        this.#sayBelow(isShut ? 'BREAK ARMOUR!' : 'WRONG COLOUR!', { color: isShut ? C.gold : C.cyan });
    }

    /** Each broken armour sends its spark to the shutter: the player sees what opens it. */
    #onRivet() {
        const { x, y } = this.#view.core;
        for (const alien of this.#broken) this.#lightning.arc(this.#actors.place(alien), { x, y }, C.gold);
        this.#effects.spark(x, y, C.gold, 16, 2.4);
        this.#view.rattle();
        this.#effects.addShake(3);
    }

    #onOpen() {
        this.#onRivet();
        const { x, y } = this.#view.core;
        this.#effects.wave(x, y, C.gold);
        this.#effects.flash = Math.max(this.#effects.flash, 0.3);
        this.#sayBelow('CORE OPEN!', { color: C.gold, life: 80 }, 2.6);
    }

    #onShut() {
        this.#view.rattle();
        this.#sayBelow('CLOSED!', { color: C.steel }, 2.6);
        this.#effects.addShake(5);
    }

    #onAngry() {
        const { x, y } = this.#view.place;
        this.#effects.wave(x, y, C.red);
        this.#effects.addShake(MAX_SHAKE);
    }

    #onDrop(col) {
        this.#view.drop();
        this.#effects.spark(this.#layout.colX(col), this.#layout.deckY, C.orange, 10);
    }

    #onDizzy() {
        this.#view.hit();
        const { x, y } = this.#view.place;
        this.#effects.wave(x, y, C.gold);
        this.#sayBelow('ANY COLOUR!', { color: C.gold, life: 80 }, 2.6);
        this.#effects.addShake(6);
    }

    /** Words under the mothership, never out of the field. */
    #sayBelow(text, look, rows = 1.5) {
        const { left, right } = this.#layout;
        const { x, y } = this.#view.place;
        this.#effects.say(text, Math.min(right - WORDS_ROOM, Math.max(left + WORDS_ROOM, x)), y + CELL_H * rows, look);
    }
}
