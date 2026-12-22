import { Best } from './app/Best.js';
import { CareerSync } from './app/CareerSync.js';
import { Feedback } from './app/Feedback.js';
import { Game } from './app/Game.js';
import { modeFor } from './app/modes.js';
import { Settings } from './app/Settings.js';
import { WeeklyTop } from './app/WeeklyTop.js';
import { Mixer } from './audio/Mixer.js';
import { Music } from './audio/Music.js';
import { compile } from './audio/Score.js';
import { Sfx } from './audio/Sfx.js';
import { C } from './config/Palette.js';
import { ARPS, BASS, BOSS_SONG, DRUMS, RIFFS, SONG, THRASH_BOSS_SONG, THRASH_SONG, TUNES } from './config/Song.js';
import { MIN_ASPECT, TICK_RATE, VIEW_H } from './config/Tuning.js';
import { GameLoop } from './core/GameLoop.js';
import { Controls } from './input/Controls.js';
import { Cur8Platform } from './platform/Cur8Platform.js';
import { MissionsServer } from './platform/MissionsServer.js';
import { RankingServer } from './platform/RankingServer.js';
import { Backdrop } from './render/Backdrop.js';
import { Effects } from './render/Effects.js';
import { Font } from './render/Font.js';
import { Hud } from './render/Hud.js';
import { Sprites } from './render/Sprites.js';
import { SectorMap } from './render/SectorMap.js';
import { TalentTree } from './render/TalentTree.js';
import { WorldView } from './render/WorldView.js';
import { MissionsScreen } from './screens/MissionsScreen.js';
import { PlayScreen } from './screens/PlayScreen.js';
import { RankingScreen } from './screens/RankingScreen.js';
import { ResultScreen } from './screens/ResultScreen.js';
import { TitleScreen } from './screens/TitleScreen.js';
import { Career } from './sim/Career.js';

/** Composition root: the only place that knows the concrete classes. */

const canvas = document.getElementById('game');
const stage = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const query = new URLSearchParams(location.search);
const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);

const font = new Font();
const sprites = new Sprites();
const effects = new Effects(sprites);
const mixer = new Mixer();
const sfx = new Sfx(mixer);
const parts = { tunes: TUNES, bass: BASS, arps: ARPS, drums: DRUMS, riffs: RIFFS };
const music = new Music(mixer, {
    flight: compile(SONG, parts),
    boss: compile(BOSS_SONG, parts),
    thrash: compile(THRASH_SONG, parts),
    thrashBoss: compile(THRASH_BOSS_SONG, parts),
});
const view = { w: 320, h: VIEW_H };
const settings = new Settings();
const platform = new Cur8Platform();
const best = new Best();
// on this computer every mission is open, to try them; ?open=won keeps the locks, as online
const career = new Career({ allOpen: isLocal && query.get('open') !== 'won' });
const careerSync = new CareerSync(new MissionsServer(), career);
const weeklyTop = new WeeklyTop(new RankingServer());
// as in Apex Drive: on phones the browser's full screen fights the platform's rotation
const fullscreen = {
    offered: !globalThis.matchMedia('(pointer: coarse)').matches,
    toggle: () => platform.toggleFullscreen(),
};
settings.watch(() => {
    sfx.volume = settings.value('sound');
    music.volume = settings.value('music');
    effects.shaking = settings.value('shake');
    effects.flashes = settings.value('flashes');
});

const game = new Game({
    view,
    font,
    sprites,
    effects,
    mixer,
    sfx,
    music,
    settings,
    platform,
    best,
    career,
    careerSync,
    weeklyTop,
    fullscreen,
    backdrop: new Backdrop(),
    worldView: new WorldView({ sprites, font, effects }),
    hud: new Hud({ font, sprites }),
    talentTree: new TalentTree({ font, sprites }),
    sectorMap: new SectorMap({ font }),
    feedback: new Feedback({ effects, sfx }),
}, {
    title: (app) => new TitleScreen(app),
    missions: (app, params) => new MissionsScreen(app, params),
    ranking: (app) => new RankingScreen(app),
    play: (app, params) => new PlayScreen(app, { mode: modeFor(app, params) }),
    result: (app, params) => new ResultScreen(app, params),
});

function fit() {
    view.w = Math.round((VIEW_H * stage.clientWidth) / Math.max(1, stage.clientHeight));
    canvas.width = view.w;
    canvas.height = VIEW_H;
    ctx.imageSmoothingEnabled = false;
}

const tooNarrow = () => view.w < VIEW_H * MIN_ASPECT;

function draw() {
    ctx.imageSmoothingEnabled = false;
    if (tooNarrow()) {
        ctx.fillStyle = C.ink;
        ctx.fillRect(0, 0, view.w, VIEW_H);
        font.draw(ctx, 'TURN YOUR', view.w / 2, VIEW_H / 2 - 12, { align: 'center' });
        font.draw(ctx, 'PHONE', view.w / 2, VIEW_H / 2, { align: 'center', color: C.gold });
        return;
    }
    game.draw(ctx);
}

function pointAt(clientX, clientY) {
    const box = canvas.getBoundingClientRect();
    return { x: ((clientX - box.left) / box.width) * view.w, y: ((clientY - box.top) / box.height) * VIEW_H };
}

fit();
new ResizeObserver(fit).observe(stage);

game.go(query.has('play') ? 'play' : 'title', query.has('mission') ? { mission: Number(query.get('mission')) } : {});

const whenWide = (command) => (point) => {
    if (!tooNarrow()) command(point);
};

new Controls(canvas, {
    down: whenWide((point) => game.down(point)),
    move: whenWide((point) => game.move(point)),
    up: (point) => game.up(point),
    key: (action) => game.key(action),
    keyUp: (action) => game.keyUp(action),
}, pointAt);

// another tab, another app, a click outside the platform's frame: the run waits
document.addEventListener('visibilitychange', () => {
    if (document.hidden) game.suspend();
});
globalThis.addEventListener('blur', () => game.suspend());
platform.onLifecycle({ onPause: () => game.suspend(), onResume: () => {} });

new GameLoop(TICK_RATE, () => {
    if (!tooNarrow()) game.tick();
}, () => {
    music.update();
    draw();
}).start();

if (isLocal) globalThis.magnetron = { game, career };

// last, for the game never waits for it: the platform opens the session
// that the best score, the missions and the ranking are asked with
await platform.connect();
const [score] = await Promise.all([platform.loadBest(), careerSync.load(), weeklyTop.refresh()]);
best.known(score);
