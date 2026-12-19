import { BestScore } from './app/BestScore.js';
import { Bot } from './app/Bot.js';
import { Game } from './app/Game.js';
import { GameAudio } from './audio/GameAudio.js';
import { TICK_RATE } from './config/Tuning.js';
import { GameLoop } from './core/GameLoop.js';
import { Controls } from './input/Controls.js';
import { Cur8Platform } from './platform/Cur8Platform.js';
import { Font } from './render/Font.js';
import { Layout } from './render/Layout.js';
import { Renderer } from './render/Renderer.js';
import { Screens } from './render/Screens.js';
import { Sprites } from './render/Sprites.js';

/** Composition root: the only place that knows the concrete classes. */

const MAX_SEED = 2147483647;
const DEFAULT_PACE = 30;

const canvas = document.getElementById('game');
const stage = document.getElementById('stage');
const query = new URLSearchParams(location.search);

const look = { layout: new Layout(), font: new Font(), sprites: new Sprites() };
const { layout } = look;
const renderer = new Renderer(canvas, look);
const audio = new GameAudio();
const platform = new Cur8Platform();
const best = new BestScore();

const game = new Game({
    renderer,
    screens: new Screens(look),
    audio,
    best,
    platform,
    newSeed: () => Number(query.get('seed')) || Date.now() % MAX_SEED,
    onMode: (mode) => {
        document.body.dataset.mode = mode;
    },
});

function fit() {
    renderer.resize(stage.clientWidth, stage.clientHeight);
    const { style } = stage;
    style.setProperty('--px', `${layout.scale / (globalThis.devicePixelRatio || 1)}px`);
    style.setProperty('--hud-right', String(layout.w - layout.right));
    style.setProperty('--hud-top', String(layout.top));
}

function columnAt(clientX) {
    const box = canvas.getBoundingClientRect();
    return layout.colAt(((clientX - box.left) / box.width) * layout.w);
}

/** A button that never keeps the keyboard, or Space would press it again. */
function onButton(id, action) {
    const button = document.getElementById(id);
    button.addEventListener('click', () => {
        button.blur();
        action(button);
    });
}

game.open();
fit();
new ResizeObserver(fit).observe(stage);

const controls = new Controls(canvas, {
    aim: (col) => game.aim(col),
    nudge: (step) => game.nudge(step),
    press: () => game.press(),
    pause: () => game.togglePause(),
}, columnAt);

onButton('btn-pause', () => game.togglePause());
onButton('btn-sound', (button) => {
    const muted = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(muted));
    audio.setMuted(muted);
});
onButton('btn-fullscreen', () => platform.toggleFullscreen());
document.addEventListener('visibilitychange', () => game.setAway(document.hidden));

platform.onLifecycle({ onPause: () => game.setAway(true), onResume: () => game.setAway(document.hidden) });
platform.onReward((lines) => game.reward(lines));
platform.connect().then(() => platform.loadBest()).then((score) => best.submit(score));

new GameLoop(TICK_RATE, () => game.tick(), () => game.draw()).start();

// automated checks: ?autoplay lets a bot play, with a tap every ?pace ticks
if (query.has('autoplay')) game.autoplay(new Bot(Number(query.get('pace')) || DEFAULT_PACE));
if (['localhost', '127.0.0.1'].includes(location.hostname)) globalThis.chainvaders = { game, controls };
