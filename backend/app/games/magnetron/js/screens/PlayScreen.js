import { C } from '../config/Palette.js';
import { DT, SHIP, VIEW_H } from '../config/Tuning.js';
import { Grip } from '../input/Grip.js';
import { KeyPad } from '../input/KeyPad.js';
import { World } from '../sim/World.js';
import { THIN_HEIGHT } from '../render/Font.js';
import { band, inside } from '../render/ui.js';
import { Countdown } from './Countdown.js';
import { MapBrief } from './MapBrief.js';
import { OptionsPanel } from './OptionsPanel.js';
import { PauseMenu } from './PauseMenu.js';
import { TalentPick } from './TalentPick.js';

/** seconds the wreck burns before the result */
const DEAD_TIME = 1.6;
/** seconds the last boss's fall plays before the result of a won run */
const WON_TIME = 3.2;
/** carried rocks that make the game say "release" */
const RELEASE_HINT = 5;
/** how far ahead of the ship the arrow keys aim; more than one tick of flight */
const KEY_REACH = 24;
/** how much faster the stars rush for each step of the combo multiplier */
const RUSH_PER_STEP = 0.6;
/** the hand of the first hint: down in a corner, away from the ship, sliding a little */
const HINT_HAND = { right: 30, bottom: 17, slide: 8 };

/**
 * One run. The ship moves with the finger (by how far it slides, not where it
 * sits, see Grip, so the thumb can rest in a corner); holding pulls, lifting fires.
 * On a keyboard the arrows fly and Space is the finger: held pulls, let go fires.
 *
 * What the run is for is its mode (see modes.js): a mission or SURVIVOR.
 * A mission opens on its map (see MapBrief). When the talents open, the
 * world stands still on them (see TalentPick), then, on a mission, on the
 * map with the two gates ahead; then the fork comes, and the gate is taken
 * by flying.
 *
 * The pause button, Escape or P stop it under the pause menu (see
 * PauseMenu), and so does the page losing the player's eye; back to the run
 * there is a 3, 2, 1 (see Countdown).
 *
 * Phases: ready (waiting for the first touch), play, over (dead or won).
 */
export class PlayScreen {
    #app;
    #world;
    #phase = 'ready';
    #clock = 0;
    #overFor = 0;
    /** @type {Grip | null} the finger flying the ship */
    #grip = null;
    #pad = new KeyPad();
    /** whether the arrows were steering last tick, to stop when they are let go */
    #keysSteering = false;
    /** 'touch' or 'keys': the last way the player played, for the hints */
    #source = 'touch';
    /** how far the stars have flown: faster as the combo grows */
    #travel = 0;
    /** @type {{tick: Function, draw: Function, down: Function, key: Function} | null} what stands over the run while it is stopped */
    #overlay = null;
    /** whether the pause menu, its options or the count back are up */
    #paused = false;

    /** @type {import('../app/modes.js').Mode} */
    #mode;

    /** @param {{mode: import('../app/modes.js').Mode}} params */
    constructor(app, { mode }) {
        this.#app = app;
        this.#mode = mode;
        this.#world = new World({ width: app.view.w, seed: Math.floor(Math.random() * 1e9), route: mode.route() });
        if (mode.hasMap) {
            this.#overlay = new MapBrief(app, this.#world, 'mission', () => {
                this.#overlay = null;
            });
        }
        mode.start();
    }

    /** for the browser tests */
    get world() {
        return this.#world;
    }

    tick() {
        this.#clock += DT;
        if (!this.#paused) this.#app.effects.update(DT);
        this.#app.music.duck(this.#paused);
        const { music } = this.#world.journey.mission;
        this.#app.music.play(this.#world.boss ? music.boss : music.flight);
        this.#world.resize(this.#app.view.w);
        if (this.#overlay) {
            this.#overlay.tick(DT);
            return;
        }
        if (this.#phase === 'ready') return;
        this.#steerByKeys();
        if (this.#app.effects.frozen > 0) return;
        this.#travel += DT * (1 + (this.#world.combo.multiplier - 1) * RUSH_PER_STEP);
        this.#app.feedback.show(this.#world.step(DT));
        if (this.#world.state === 'talents') this.#openTalents();
        this.#endWhenOver();
    }

    #endWhenOver() {
        const { state } = this.#world;
        if (state !== 'dead' && state !== 'won') return;
        this.#phase = 'over';
        this.#overFor += DT;
        if (this.#overFor > (state === 'won' ? WON_TIME : DEAD_TIME)) this.#mode.finish(this.#world);
    }

    /** The talents come up: the finger that was flying lets go of the ship. Then, on a mission, the map; then the fork. */
    #openTalents() {
        this.#grip = null;
        this.#keysSteering = false;
        const fly = () => {
            this.#overlay = null;
            this.#world.closeTalents();
        };
        this.#overlay = new TalentPick(this.#app, this.#world, () => {
            if (this.#mode.hasMap) this.#overlay = new MapBrief(this.#app, this.#world, 'gates', fly);
            else fly();
        });
    }

    #steerByKeys() {
        if (this.#grip) return;
        const { ship } = this.#world;
        if (this.#pad.moving) {
            const { x, y } = this.#pad.direction;
            this.#world.steer(ship.x + x * KEY_REACH, ship.y + y * KEY_REACH);
            this.#keysSteering = true;
        } else if (this.#keysSteering) {
            this.#world.steer(ship.x, ship.y);
            this.#keysSteering = false;
        }
    }

    draw(ctx) {
        const { view, backdrop, worldView, effects, font, hud } = this.#app;
        const shake = effects.shake;
        ctx.save();
        if (shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * shake), Math.round((Math.random() - 0.5) * shake));
        backdrop.draw(ctx, view.w, this.#travel, this.#world.stage.band.sky);
        worldView.draw(ctx, this.#world, this.#clock);
        effects.draw(ctx, font, view.w);
        ctx.restore();
        hud.draw(ctx, this.#world, view.w, this.#clock);
        this.#hints(ctx);
        this.#overlay?.draw(ctx, this.#clock);
    }

    #hints(ctx) {
        const { font, sprites } = this.#app;
        const { ship } = this.#world;
        if (this.#phase === 'ready') {
            const top = VIEW_H / 2 + 22;
            band(ctx, { y: top, h: 34, width: this.#app.view.w }, C.gold);
            font.draw(ctx, 'HOLD IN A CORNER, DRAG TO FLY', ship.x + 20, top + 6, { color: C.gold, face: 'thin' });
            font.draw(ctx, 'LET GO TO THROW THE ROCKS', ship.x + 20, top + 14, { color: C.white, face: 'thin' });
            font.draw(ctx, 'KEYS: ARROWS + SPACE', ship.x + 20, top + 24, { color: C.grey, face: 'thin' });
            const slide = Math.round(Math.sin(this.#clock * 3) * HINT_HAND.slide);
            ctx.drawImage(sprites.hand, this.#app.view.w - HINT_HAND.right + slide, VIEW_H - HINT_HAND.bottom + Math.round(slide / 4));
            return;
        }
        const blink = Math.floor(this.#clock * 3) % 2 === 0;
        if (this.#phase === 'play' && this.#world.volleysFired === 0 && this.#world.load >= RELEASE_HINT && blink) {
            const radius = this.#world.orbitRadius;
            const below = ship.y + radius + 8;
            const y = below + THIN_HEIGHT < VIEW_H - 2 ? below : ship.y - radius - 14;
            const text = this.#source === 'keys' ? 'LET GO OF SPACE!' : 'LIFT TO FIRE!';
            font.draw(ctx, text, ship.x, y, { color: C.gold, align: 'center', face: 'thin', outline: true });
        }
    }

    down(point) {
        if (this.#phase === 'over') return;
        if (!this.#paused && inside(point, this.#app.hud.menuButton(this.#app.view.w))) {
            this.#pause();
            return;
        }
        if (this.#overlay) {
            this.#source = 'touch';
            this.#overlay.down(point);
            return;
        }
        this.#begin('touch');
        const { ship } = this.#world;
        this.#grip = new Grip(point, ship.target);
        this.#world.hold(true);
    }

    move(point) {
        if (!this.#grip) return;
        const gain = SHIP.gain * this.#app.settings.value('touch');
        this.#grip.follow(point, gain, (aim) => {
            this.#world.steer(aim.x, aim.y);
            return this.#world.ship.target;
        });
    }

    up() {
        if (!this.#grip) return;
        this.#grip = null;
        this.#world.release();
    }

    #begin(source) {
        this.#source = source;
        if (this.#phase === 'ready') this.#phase = 'play';
    }

    key(action) {
        if (this.#phase === 'over') return;
        if ((action === 'back' || action === 'pause') && !this.#paused) this.#pause();
        else if (this.#overlay) this.#overlay.key(action);
        else if (action === 'fire') {
            this.#begin('keys');
            this.#world.hold(true);
        } else if (KeyPad.isDirection(action)) {
            this.#begin('keys');
            this.#pad.press(action);
        }
    }

    keyUp(action) {
        this.#pad.lift(action);
        if (action === 'fire' && this.#phase === 'play' && !this.#grip && !this.#overlay) this.#world.release();
    }

    /** The page lost the player's eye (another tab, another app): a running run waits under the pause menu. */
    suspend() {
        if (this.#overlay instanceof Countdown) {
            this.#overlay = null;
            this.#paused = false;
        }
        if (this.#phase === 'play' && !this.#overlay) this.#pause();
    }

    /**
     * The pause menu over whatever stands over the run; back from it, that
     * comes back, or, over a running run, a count of three.
     */
    #pause() {
        if (this.#paused || this.#phase === 'over') return;
        this.#paused = true;
        this.#letGo();
        const app = this.#app;
        const under = this.#overlay;
        const running = this.#phase === 'play';
        const resume = () => {
            this.#paused = !under && running;
            this.#overlay = under ?? (running ? this.#countBack() : null);
        };
        const mode = this.#mode;
        const menu = () => new PauseMenu(app, this.#whereabouts(), {
            resume,
            map: mode.hasMap ? () => {
                this.#overlay = new MapBrief(app, this.#world, 'view', () => {
                    this.#overlay = menu();
                });
            } : null,
            options: () => {
                this.#overlay = new OptionsPanel(app, () => {
                    this.#overlay = menu();
                });
            },
        }, { exits: mode.exits, leave: (id) => mode.leave(id, this.#world) });
        app.sfx.play('click');
        this.#overlay = menu();
    }

    #countBack() {
        return new Countdown(this.#app, () => {
            this.#paused = false;
            this.#overlay = null;
        });
    }

    /** The finger and the keys let go of the ship, without throwing the rocks it carries. */
    #letGo() {
        const { ship } = this.#world;
        this.#grip = null;
        this.#keysSteering = false;
        this.#world.hold(false);
        this.#world.steer(ship.x, ship.y);
    }

    #whereabouts() {
        const { band, stop } = this.#world.stage;
        return [`${stop.title}  ${band.label}`, `SCORE ${this.#world.score}`];
    }
}
