import { BestScore } from './app/BestScore.js';
import { Bot } from './app/Bot.js';
import { CareerSync } from './app/CareerSync.js';
import { Game } from './app/Game.js';
import { Rewards } from './app/Rewards.js';
import { WeeklyTop } from './app/WeeklyTop.js';
import { LevelMission, SurvivorMission } from './app/missions.js';
import { GameAudio } from './audio/GameAudio.js';
import { TICK_RATE } from './config/Tuning.js';
import { GameLoop } from './core/GameLoop.js';
import { Controls } from './input/Controls.js';
import { Cur8Platform } from './platform/Cur8Platform.js';
import { LevelsServer } from './platform/LevelsServer.js';
import { RankingServer } from './platform/RankingServer.js';
import { FightOverlay } from './render/FightOverlay.js';
import { Font } from './render/Font.js';
import { Layout } from './render/Layout.js';
import { LevelHud } from './render/LevelHud.js';
import { Renderer } from './render/Renderer.js';
import { Sprites } from './render/Sprites.js';
import { Avatars } from './render/ui/Avatars.js';
import { RankingTable } from './render/ui/RankingTable.js';
import { Ui } from './render/ui/Ui.js';
import { WorldCard } from './render/ui/WorldCard.js';
import { FightScreen } from './screens/FightScreen.js';
import { FinaleScreen } from './screens/FinaleScreen.js';
import { LevelResultsScreen } from './screens/LevelResultsScreen.js';
import { MapScreen } from './screens/MapScreen.js';
import { RankingScreen } from './screens/RankingScreen.js';
import { SurvivorResultsScreen } from './screens/SurvivorResultsScreen.js';
import { TitleScreen } from './screens/TitleScreen.js';
import { WorldsScreen } from './screens/WorldsScreen.js';
import { Career } from './sim/Career.js';

/** Composition root: the only place that knows the concrete classes. */

const MAX_SEED = 2147483647;
const DEFAULT_PACE = 30;

const canvas = document.getElementById('game');
const stage = document.getElementById('stage');
const query = new URLSearchParams(location.search);
const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);

const look = { layout: new Layout(), font: new Font(), sprites: new Sprites() };
const { layout } = look;
const ui = new Ui(look);
const renderer = new Renderer(canvas, look);
const audio = new GameAudio();
const platform = new Cur8Platform();
const best = new BestScore();
const rewards = new Rewards();
// on this computer every level there is open, to try them; ?open=won keeps the locks, as online
const career = new Career({ allOpen: isLocal && query.get('open') !== 'won' });
const weeklyTop = new WeeklyTop(new RankingServer());
const careerSync = new CareerSync(new LevelsServer(), career);

const game = new Game({
    app: {
        ...look,
        ui,
        renderer,
        audio,
        platform,
        best,
        rewards,
        overlay: new FightOverlay(look),
        levelHud: new LevelHud({ ...look, icons: ui.icons }),
        worldCard: new WorldCard({ sprites: look.sprites, icons: ui.icons }),
        weeklyTop,
        rankingTable: new RankingTable(ui, new Avatars(look)),
        career,
        careerSync,
        newSeed: () => Number(query.get('seed')) || Date.now() % MAX_SEED,
        // automated checks: ?autoplay lets a bot play, with a tap every ?pace ticks
        bot: query.has('autoplay') ? new Bot(Number(query.get('pace')) || DEFAULT_PACE) : null,
    },
    screens: {
        title: (app) => new TitleScreen(app),
        ranking: (app, params) => new RankingScreen(app, params),
        worlds: (app, params) => new WorldsScreen(app, params),
        map: (app, params) => new MapScreen(app, params),
        fight: (app, { place }) => new FightScreen(app, { mission: place ? new LevelMission(app, place) : new SurvivorMission(app) }),
        finale: (app, params) => new FinaleScreen(app, params),
        survivorResults: (app, params) => new SurvivorResultsScreen(app, params),
        levelResults: (app, params) => new LevelResultsScreen(app, params),
    },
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

function pointAt(clientX, clientY) {
    const box = canvas.getBoundingClientRect();
    return { x: ((clientX - box.left) / box.width) * layout.w, y: ((clientY - box.top) / box.height) * layout.h };
}

/** A button that never keeps the keyboard, or Space would press it again. */
function onButton(id, action) {
    const button = document.getElementById(id);
    button.addEventListener('click', () => {
        button.blur();
        action(button);
    });
}

fit();
game.replace(query.has('autoplay') ? 'fight' : 'title');
new ResizeObserver(fit).observe(stage);

const controls = new Controls(canvas, {
    aim: (point) => game.aim(point),
    press: (point) => game.press(point),
    key: (action) => game.key(action),
    pause: () => game.togglePause(),
    drag: (dy) => game.drag(dy),
    wheel: (steps) => game.wheel(steps),
}, pointAt);

onButton('btn-pause', () => game.togglePause());
onButton('btn-sound', (button) => {
    const muted = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(muted));
    audio.setMuted(muted);
});
onButton('btn-fullscreen', () => platform.toggleFullscreen());
document.addEventListener('visibilitychange', () => game.setAway(document.hidden));

platform.onLifecycle({ onPause: () => game.setAway(true), onResume: () => game.setAway(document.hidden) });
platform.onReward((lines) => rewards.add(lines));

new GameLoop(TICK_RATE, () => game.tick(), () => game.draw()).start();

if (isLocal) globalThis.chainvaders = { game, controls };

// last, for the game never waits for it: the platform opens the session
// that the stars and the player's own place are asked with
await platform.connect();
const [score] = await Promise.all([platform.loadBest(), careerSync.load(), weeklyTop.refresh()]);
best.submit(score);
