# Chainvaders

A ranked puzzle shooter where the invaders are the ammunition. One tap pulls the lowest
alien out of a column, the next tap fires it into another one. Three or more of
the same species touching each other explode; what is left closes up towards the
top and can start a chain.

- **Bomb** (wave 2): fire it anywhere, it burns the 3x3 square around it.
- **Armour** (wave 3): cannot be grabbed until something explodes next to it.
- **Rocket** (wave 4): an alien like the others, but when it explodes it sweeps its whole row or
  its whole column; the arrows say which. It sets off the rockets and the bombs on its way.

Explosions close in time make a **combo**. At 3, 6, 10, 15 and 22 hits it reaches
a tier that multiplies the points (x2 to x6). Every hit fills the time again, but
a long combo leaves less of it.

The run ends when a new row pushes a column over the line.

## The flow

```
TITLE --> SURVIVOR fight --> results
  |                             |
  +-----> RANKING <-------------+
  |
  +-----> WORLDS --> MAP --> level fight --> stars --> next level
                                 |
                                 +--> 5-10 won: finale --> stars
```

- **Survivor**: the endless fight of the weekly ranking. The only mode that opens
  a session on the platform and sends a score, also when the player ends the run
  from the pause menu. The golden card (`render/ui/WeeklyCard.js`) marks it on the
  title and on the results; `app/week.js` counts the time to the reset of the
  platform, Monday at 00:00 UTC.
- **Ranking** (`screens/RankingScreen.js`, rows by `render/ui/RankingTable.js`): the first 50 of
  the week, each with the Steem name and avatar (`render/ui/Avatars.js`, from the platform's image
  service; a tile with the initial while it loads or when there is none). The rows scroll with a
  finger, the wheel or the arrows; a dashed line closes the places that win, and a strip at the
  bottom has the player's own place, or says how to have one. It opens from the title and from the
  golden card of the results.
- **Levels**: five worlds of ten (`js/config/Worlds.js`), the tenth is the boss. A
  world with no levels would say COMING SOON: today they are all there.

On localhost all the levels are open, to try them; `index.html?open=won` keeps the locks, as online.

## Levels

A level is data (`js/config/levels`): a goal of one or two tasks (`sim/Goal.js`), the
pace of the rows or a still board drawn as text (`sim/board.js`), what costs stars (`sim/Stars.js`:
seconds or shots) and a hint. `sim/LevelRun.js` plays it on the same simulation as
Survivor. To add a world: write its ten levels and put them in `Worlds.js`.

`npm run levels` plays every level with bots of different speed and solves the still
ones with the fewest shots (`tools/solver.js`): use it to set the stars. The tests
prove that every level can be won with three stars.

**The mothership** (`sim/Boss.js`, drawn by `render/BossView.js`) takes the room of
two rows above the formation, which shields it. A shot of the colour of its core,
through a column with no aliens, takes 1 of its life, two aliens together 3; another
colour stays there and closes the gap. After a hit the core changes; at half life it
moves and sends rows faster. Each world has its own variant, as data of the level:

- **World 2** (`bombs`): it drops a bomb in the gaps below it. A bomb that goes off next
  to it leaves it dizzy: for a while it stands still, sends nothing and every colour hurts.
- **World 3** (`iron`, `sim/Shutter.js`, `render/ShutterView.js`): an iron shutter closes its core.
  Every armour broken in the formation takes a rivet off; with the last one it opens, and
  after a few blows it closes again. Each row comes with an armour below it, so digging
  a gap and opening the core are the same work.
- **World 4** (`rockets`, `render/RocketView.js`): each row comes with a rocket below it. Launched from
  there it flies up into the mothership, whatever the colour, and digs its column on the way.
- **World 5** (`lives`, `render/RebirthView.js`): the last one has two lives and takes the tricks
  of the others, another one at half of each life: bombs, then iron (which comes with the armours
  that open it), then the rockets, then rockets and bombs. When the first life ends it seems beaten,
  then its pieces come back as the queen, with a new formation. `form` and `strength` are what the
  bar shows: nothing gives the second life away before it is there.

## The finale

Beating the last mothership (`isLast`) opens `screens/FinaleScreen.js` before the stars. Three acts in
`render/finale`: `Meltdown` (the queen breaks up from inside), `Escape` (the explosion, the ship and
the aliens set free), then the hall: `app/FinaleTally.js` counts the stars of every world and
`config/Ranks.js` says what they are worth, from ROOKIE to IMMORTAL (all 150). A tap goes on to the
next act; at the end it launches fireworks in the shape of the aliens.

The stars are kept by the server (`backend/app/games/chainvaders_be`): the game sends
all of them at every win and the server keeps the best of each level. Without a
server they last for the visit.

## Controls

Mouse: move and click. Touch: tap a column, or slide and lift. Keyboard: arrows
or A/D, Space to grab and fire, P or Esc to pause. In the menus: arrows, Enter,
Esc to go back; a swipe turns the pages of the worlds.

## Structure

- `js/sim`: the rules. No drawing, no clock, no `Math.random`: same seed and
  same taps, same run. `Simulation` reports what happens through events.
- `js/config/Tuning.js`: every number that changes the difficulty.
- `js/render`, `js/audio`, `js/input`: the picture, the sounds, the commands.
- `js/screens`: one class for each screen. `Screen` is what the game asks of them,
  `MenuScreen` a screen made of buttons, `Menu` the focus of keys and mouse.
- `js/app`: `Game` shows one screen at a time behind a wipe; `missions.js` says what a
  fight is for (the ranking or a level), so `FightScreen` is the same for both;
  `main.js` puts the parts together.
- `js/sim/Career.js`: stars won and what they open; `js/app/CareerSync.js` saves them.
- `js/render/ui`: buttons, icons, cards and the path of the map, shared by the menus.

- Combo: rules in `sim/Combo.js`, names and colours of the tiers in `Palette.js`,
  animations in `render/ComboView`, `TierSplash`, `Orbs` and `Lightning`.
- Music: the notes are text in `audio/songs.js`, `arrange.js` adds bass, drums and
  second voice. The combo makes it richer, danger makes it faster.
- Explosions: one style for each species and one for the bomb in `render/blastStyles.js`,
  their small drawings in `bitData.js`; `Gestures` has the signs of grab, shot and
  refusal, `tierFigures.js` the figure of each tier. Every effect must be told apart by
  its shape alone (`tests/effects.test.js` checks it).
- Background: `render/Backdrop` (neon floor and circuits), colours in `THEMES`. Keep it
  almost black: the aliens must stand out.
- Typeface: text in `render/glyphs.js`; big letters are rounded by `magnify.js`.

Sprites are text in `js/render/spriteData.js`, painted when the game loads.

## Checks

- `npm test`: rules, levels, finale, menus, platform, effects, music and typeface.
- `npm run measure`: how long runs last for a bot at different speeds.
- `index.html?autoplay&seed=5&pace=26`: a bot plays, for screenshots.
- `npm run cover`: paints `thumbnail.png` with the game's own art (`tools/cover.html`).
  `thumbnail_preview.webp` is the same picture at 640x360.

## Platform

`js/platform/LevelsServer.js` asks the game's own server (`chainvaders_be`) for the stars and
`js/platform/RankingServer.js` for the ranking, which is the platform's own, in the same order;
`js/platform/Cur8Platform.js` is the only file that knows the platform, behind the
contract in `PlatformGateway.js`: it opens and closes the sessions, sends score and
details of a run and keeps the record in the player's progress. Without a server the game works and only misses these.

`backend/scripts/register_chainvaders.py` registers the game (ranked, XP, daily
quests, rewards). The quests add up the numbers sent by `runDetails`.
