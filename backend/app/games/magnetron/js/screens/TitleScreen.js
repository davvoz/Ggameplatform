import { Bot } from '../app/Bot.js';
import { OPTIONS } from '../config/Options.js';
import { C } from '../config/Palette.js';
import { DT, VIEW_H } from '../config/Tuning.js';
import { World } from '../sim/World.js';
import { mix } from '../render/Font.js';
import { brackets, button, chamfer, inside, panel } from '../render/ui.js';
import { OptionsPanel } from './OptionsPanel.js';

const RESTART_AFTER = 1.5;
/** the golden card of the ranked mode, and under it the other two side by side */
const CARD = { y: 91, h: 25 };
const PAIR = { y: 120, h: 15, gap: 4 };
/** the row of the best score */
const BEST_Y = 139;
/** what can be picked, in the order the keys walk them */
const CHOICES = ['survivor', 'missions', 'ranking'];
/** seconds each line of the card's news stays */
const NEWS_TURN = 3;
/** the rule in three words, each with its line */
const RULES = [
    ['HOLD', 'PULL ROCKS INTO ORBIT'],
    ['RELEASE', 'THROW THEM ALL AT ONCE'],
    ['FORKS', 'FLY UP OR DOWN: RISK PAYS'],
];
const COLUMN = 150;
/** narrower than this the text sits in the middle, over the demo */
const SIDE_BY_SIDE = 300;
/** the column's edge fades out over these steps of alpha, FADE_STEP pixels each */
const FADE = [0.62, 0.4, 0.22, 0.1];
const FADE_STEP = 4;
const SHADE = 0.88;
/** the corner buttons, top right: full screen (not on phones), sound, options */
const CORNER = { size: 16, step: 20, margin: 4 };
const RULE_TOP = 44;
const RULE_STEP = 15;
const TILE = 12;
/** what the speaker button turns off and on again, to its starting level */
const AUDIO = OPTIONS.filter(({ id }) => id === 'sound' || id === 'music');
const silent = (settings) => AUDIO.every(({ id }) => settings.index(id) === 0);

/**
 * The title: a bot plays behind it, so the rule shows itself; the left side
 * says it in three steps, then the two ways to play: SURVIVOR, the endless
 * run of the weekly ranking, on a golden card, and the MISSIONS; and the
 * RANKING. Top right, the full screen, the sound on or off and the options.
 */
export class TitleScreen {
    #app;
    #world;
    #bot = new Bot();
    #clock = 0;
    #seed = 1;
    #deadFor = 0;
    /** @type {OptionsPanel | null} */
    #options = null;

    /** the choice the keys point at */
    #focus = 0;

    constructor(app) {
        this.#app = app;
        this.#world = this.#newWorld();
        void app.weeklyTop.refresh();
    }

    #newWorld() {
        this.#seed += 1;
        return new World({ width: this.#app.view.w, seed: this.#seed });
    }

    /** left edge of the text column: in the middle when narrow, but clear of the buttons top right */
    #left() {
        const { w } = this.#app.view;
        if (w >= SIDE_BY_SIDE) return 0;
        const corner = this.#corner(this.#cornerButtons() - 1).x - CORNER.margin;
        return Math.max(0, Math.min(Math.round((w - COLUMN) / 2), corner - COLUMN));
    }

    /** Where each choice is: the golden card, then the missions and the ranking side by side. */
    #places() {
        const x = this.#left() + 12;
        const w = COLUMN - 24;
        const half = Math.floor((w - PAIR.gap) / 2);
        return {
            survivor: { x, y: CARD.y, w, h: CARD.h },
            missions: { x, y: PAIR.y, w: half, h: PAIR.h },
            ranking: { x: x + w - half, y: PAIR.y, w: half, h: PAIR.h },
        };
    }

    #cornerButtons() {
        return this.#app.fullscreen.offered ? 3 : 2;
    }

    /** The place of a corner button, counted from the right edge. */
    #corner(fromRight) {
        const { size, step, margin } = CORNER;
        return { x: this.#app.view.w - margin - size - fromRight * step, y: margin, w: size, h: size };
    }

    #gear() {
        return this.#corner(0);
    }

    #sound() {
        return this.#corner(1);
    }

    /** null on phones, where it is not offered */
    #fullscreen() {
        return this.#app.fullscreen.offered ? this.#corner(2) : null;
    }

    tick() {
        this.#clock += DT;
        this.#world.resize(this.#app.view.w);
        this.#bot.act(this.#world);
        this.#app.feedback.show(this.#world.step(DT), { quiet: true });
        this.#app.effects.update(DT);
        if (this.#world.state !== 'dead' && this.#world.state !== 'won') return;
        this.#deadFor += DT;
        if (this.#deadFor > RESTART_AFTER) {
            this.#deadFor = 0;
            this.#world = this.#newWorld();
        }
    }

    draw(ctx) {
        const { view, backdrop, worldView, effects, font, sprites, settings, best } = this.#app;
        backdrop.draw(ctx, view.w, this.#clock);
        worldView.draw(ctx, this.#world, this.#clock);
        effects.draw(ctx, font, view.w);

        const left = this.#left();
        this.#shade(ctx, left);
        this.#logo(ctx, left + COLUMN / 2);
        this.#rules(ctx, left);
        this.#choices(ctx, left + COLUMN / 2, best.score);
        button(ctx, font, this.#sound(), { icon: silent(settings) ? sprites.icons.soundOff : sprites.icons.soundOn });
        button(ctx, font, this.#gear(), { icon: sprites.icons.gear });
        const fullscreen = this.#fullscreen();
        if (fullscreen) button(ctx, font, fullscreen, { icon: sprites.icons.fullscreen });
        this.#options?.draw(ctx, this.#clock);
    }

    /** A dark column behind the words, fading out at its edges into the demo. */
    #shade(ctx, left) {
        ctx.fillStyle = C.ink;
        ctx.globalAlpha = SHADE;
        ctx.fillRect(left, 0, COLUMN, VIEW_H);
        FADE.forEach((alpha, i) => {
            ctx.globalAlpha = alpha;
            ctx.fillRect(left + COLUMN + i * FADE_STEP, 0, FADE_STEP, VIEW_H);
            if (left > 0) ctx.fillRect(left - (i + 1) * FADE_STEP, 0, FADE_STEP, VIEW_H);
        });
        ctx.globalAlpha = 1;
    }

    /** The name, over a line of field with a spark running along it, and the rule in three words. */
    #logo(ctx, middle) {
        const { font } = this.#app;
        font.draw(ctx, 'MAGNETRON', middle, 11, { color: C.field, align: 'center', scale: 2 });
        const half = Math.round(font.measure('MAGNETRON', 2) / 2);
        ctx.fillStyle = C.fieldDim;
        ctx.fillRect(middle - half, 29, half * 2, 1);
        const spark = middle - half + Math.floor(((this.#clock * 60) % (half * 2 + 30)));
        ctx.fillStyle = C.white;
        if (spark < middle + half) ctx.fillRect(spark, 29, 3, 1);
        font.draw(ctx, 'PULL  .  THROW  .  CHOOSE', middle, 33, { color: C.grey, align: 'center', face: 'thin' });
    }

    /** How to play: three numbered steps. */
    #rules(ctx, left) {
        const { font } = this.#app;
        RULES.forEach(([word, line], i) => {
            const y = RULE_TOP + i * RULE_STEP;
            chamfer(ctx, { x: left + 12, y, w: TILE, h: TILE }, C.panelEdge, 1);
            chamfer(ctx, { x: left + 13, y: y + 1, w: TILE - 2, h: TILE - 2 }, C.panel, 1);
            font.draw(ctx, String(i + 1), left + 12 + TILE / 2, y + 3, { color: C.gold, align: 'center', face: 'thin' });
            font.draw(ctx, word, left + 30, y - 1, { color: C.gold });
            font.draw(ctx, line, left + 30, y + 8, { color: C.white, face: 'thin' });
        });
    }

    /** The ways to play, the one the keys point at framed by marks that breathe; the best score, and the keys. */
    #choices(ctx, middle, bestScore) {
        const { font, sprites } = this.#app;
        const places = this.#places();
        this.#survivorCard(ctx, places.survivor);
        button(ctx, font, places.missions, { label: 'MISSIONS', face: 'thin', edge: C.field });
        button(ctx, font, places.ranking, { label: 'RANKING', face: 'thin' });
        const focused = places[CHOICES[this.#focus]];
        const out = Math.sin(this.#clock * 5) > 0 ? 2 : 1;
        brackets(ctx, { x: focused.x - out, y: focused.y - out, w: focused.w + out * 2, h: focused.h + out * 2 + 1 }, C.white);
        if (bestScore > 0) {
            const text = `BEST ${bestScore}`;
            const w = font.measure(text, 1, 'thin') + 8;
            ctx.drawImage(sprites.icons.trophy, Math.round(middle - w / 2), BEST_Y);
            font.draw(ctx, text, middle + 4, BEST_Y, { color: C.gold, align: 'center', face: 'thin' });
        }
        font.draw(ctx, 'ARROWS + SPACE   P PAUSE', middle, 149, { color: C.dim, align: 'center', face: 'thin' });
    }

    /** At a glance, the mode that counts for the platform's ranking: its name, and the news of the week in turn. */
    #survivorCard(ctx, box) {
        const { font, sprites, weeklyTop } = this.#app;
        const lift = Math.sin(this.#clock * 6) > 0 ? 1 : 0;
        const card = { ...box, y: box.y - lift };
        panel(ctx, card, { fill: mix(C.gold, C.ink, 0.72), edge: C.gold });
        ctx.drawImage(sprites.icons.trophy, card.x + 6, card.y + 5);
        font.draw(ctx, 'SURVIVOR', card.x + 17, card.y + 4, { color: C.white });
        font.draw(ctx, 'PLAY', card.x + card.w - 6, card.y + 6, { color: C.gold, align: 'right', face: 'thin' });
        const news = ['WEEKLY RANKING', weeklyTop.leaderLine, weeklyTop.endLine].filter(Boolean);
        const line = news[Math.floor(this.#clock / NEWS_TURN) % news.length];
        font.draw(ctx, line, card.x + 6, card.y + 15, { color: C.gold, face: 'thin' });
    }

    down(point) {
        const { sfx, settings } = this.#app;
        if (this.#options) this.#options.down(point);
        else if (inside(point, this.#sound())) {
            const wake = silent(settings);
            for (const { id, start } of AUDIO) settings.set(id, wake ? start : 0);
            sfx.play('click');
        } else if (inside(point, this.#gear())) this.#openOptions();
        else if (this.#fullscreen() && inside(point, this.#fullscreen())) this.#app.fullscreen.toggle();
        else {
            const places = this.#places();
            const picked = CHOICES.find((id) => inside(point, places[id]));
            if (picked) this.#go(picked);
        }
    }

    key(action) {
        if (this.#options) this.#options.key(action);
        else if (action === 'up' || action === 'left') this.#walk(-1);
        else if (action === 'down' || action === 'right') this.#walk(1);
        else if (action === 'confirm' || action === 'fire') this.#go(CHOICES[this.#focus]);
    }

    #walk(by) {
        this.#focus = (this.#focus + by + CHOICES.length) % CHOICES.length;
        this.#app.sfx.play('click');
    }

    #openOptions() {
        this.#app.sfx.play('click');
        this.#options = new OptionsPanel(this.#app, () => {
            this.#options = null;
        });
    }

    /** SURVIVOR begins at once; the missions and the ranking are screens of their own. */
    #go(choice) {
        const { sfx, go, career } = this.#app;
        sfx.play(choice === 'survivor' ? 'go' : 'click');
        if (choice === 'survivor') go('play', { mode: 'survivor' });
        else if (choice === 'missions') go('missions', { mission: career.current });
        else go('ranking');
    }
}
