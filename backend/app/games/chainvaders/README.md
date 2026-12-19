# Chainvaders

A ranked puzzle shooter where the invaders are the ammunition. One tap pulls the lowest
alien out of a column, the next tap fires it into another one. Three or more of
the same species touching each other explode; what is left closes up towards the
top and can start a chain.

- **Bomb** (wave 2): fire it anywhere, it burns the 3x3 square around it.
- **Armour** (wave 3): cannot be grabbed until something explodes next to it.
- **Gunner** (wave 4): fires when the ship stays below it, and stuns it.

Explosions close in time make a **combo**. At 3, 6, 10, 15 and 22 hits it reaches
a tier that multiplies the points (x2 to x6). Every hit fills the time again, but
a long combo leaves less of it.

The run ends when a new row pushes a column over the line.

## Controls

Mouse: move and click. Touch: tap a column, or slide and lift. Keyboard: arrows
or A/D, Space to grab and fire, P to pause.

## Structure

- `js/sim`: the rules. No drawing, no clock, no `Math.random`: same seed and
  same taps, same run. `Simulation` reports what happens through events.
- `js/config/Tuning.js`: every number that changes the difficulty.
- `js/render`, `js/audio`, `js/input`: the picture, the sounds, the commands.
- `js/app`: title, countdown, fight, results; `main.js` puts the parts together.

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

- `npm test`: rules, platform, effects, music and typeface.
- `npm run measure`: how long runs last for a bot at different speeds.
- `index.html?autoplay&seed=5&pace=26`: a bot plays, for screenshots.
- `npm run cover`: paints `thumbnail.png` with the game's own art (`tools/cover.html`).
  `thumbnail_preview.webp` is the same picture at 640x360.

## Platform

`js/platform/Cur8Platform.js` is the only file that knows the platform, behind the
contract in `PlatformGateway.js`: it opens and closes the sessions, sends score and
details of a run, keeps the record in the player's progress and reads the first of
the weekly leaderboard. Without a server the game works and only misses these.

`backend/scripts/register_chainvaders.py` registers the game (ranked, XP, daily
quests, rewards). The quests add up the numbers sent by `runDetails`.
