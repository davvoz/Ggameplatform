import { ENEMIES } from '../config/Enemies.js';
import { BRANCH_COLORS, C, PERK_COLORS } from '../config/Palette.js';
import { TALENTS } from '../config/Talents.js';
import { blastFrames, flashFrames, plasmaFrames, smokeFrames } from './art/blasts.js';
import { BOSSES } from '../config/Bosses.js';
import { bossArt } from './art/bosses.js';
import { barrelArt, enemyArt } from './art/enemies.js';
import { groundArt } from './art/ground.js';
import { rockArt } from './art/rocks.js';
import { shipArt } from './art/ship.js';
import { paint, tint } from './pixels.js';
import {
    CAPSULE, FULLSCREEN_ICON, GEAR_ICON, HAND, HAND_INKS, HEART, MENU_ICON, PAUSE_ICON, PERK_ICONS, SKULL_ICON, SPEAKER_OFF, SPEAKER_ON, STAR,
    TALENT_ICONS, TARGET_ICON, TROPHY_ICON,
} from './spriteData.js';

const mono = (rows, color) => paint(rows, { '#': color });
const ROCK_KINDS = 2;

/** A capsule with the perk's sign inside. */
function capsuleArt(kind, rim, inside, signColor) {
    const capsule = paint(CAPSULE, { '#': rim, o: inside }, C.ink);
    const sign = mono(PERK_ICONS[kind], signColor);
    const offset = (capsule.width - sign.width) / 2;
    capsule.getContext('2d').drawImage(sign, offset, offset);
    return capsule;
}

/** A perk: its capsule, the same lit up (colours turned round), and its sign for the timers. */
const perkArt = (kind, color) => ({
    capsule: capsuleArt(kind, color, C.ink, C.white),
    lit: capsuleArt(kind, C.white, color, C.ink),
    icon: paint(PERK_ICONS[kind], { '#': color }, C.ink),
});

/** A body and the same in white, for the blink of a hit. */
const withFlash = (art) => ({ ...art, flash: tint(art.body, C.white) });

/** Both ways up, and both in white. */
const bothFlash = (pair) => ({ floor: tint(pair.floor, C.white), ceiling: tint(pair.ceiling, C.white) });

/** The ground things, with their flashes; the bastion as a boss with its cannons. */
function groundSprites(hub) {
    const art = groundArt();
    return {
        turret: { ...art.turret, flash: bothFlash(art.turret) },
        hangar: { ...art.hangar, flash: bothFlash(art.hangar.shut) },
        wedge: art.wedge,
        bastion: withFlash({ body: art.bastion, barrels: barrelArt(BOSSES.bastion.mounts[0].length, 3), hub }),
    };
}

/** Every picture of the game, painted once at load. */
export class Sprites {
    ship = (() => {
        const frames = shipArt();
        return { ...frames, flash: tint(frames.level, C.white) };
    })();
    /** drifting rocks, dark rim, one picture a turning step */
    rocks = Array.from({ length: ROCK_KINDS }, (_, kind) => rockArt(kind));
    /** rocks held by the magnet or thrown, glowing rim */
    charged = Array.from({ length: ROCK_KINDS }, (_, kind) => rockArt(kind, C.field));
    enemies = Object.fromEntries(Object.entries(enemyArt()).map(([kind, art]) => [kind, withFlash(art)]));
    gunnerBarrels = barrelArt(ENEMIES.gunner.mount.length, 2);
    turretBarrels = barrelArt(ENEMIES.turret.mount.length, 2);
    bosses = Object.fromEntries(Object.entries(bossArt()).map(([kind, art]) => [kind, withFlash(art)]));
    ground = groundSprites(this.bosses.warden.hub);
    blasts = { small: blastFrames(16, 7, 1), medium: blastFrames(26, 8, 2), large: blastFrames(40, 9, 3) };
    smoke = smokeFrames(9, 5);
    muzzle = flashFrames();
    plasma = plasmaFrames();
    heart = { on: paint(HEART, { r: C.red, w: C.white }, C.ink), off: paint(HEART.map((row) => row.replaceAll('w', 'r')), { r: C.dim }, C.ink) };
    hand = paint(HAND, HAND_INKS);
    perks = Object.fromEntries(Object.entries(PERK_COLORS).map(([kind, color]) => [kind, perkArt(kind, color)]));
    /** the sign of each talent in its branch's colour, and dimmed, for the ones out of reach */
    talents = Object.fromEntries(Object.entries(TALENTS).map(([id, { branch }]) => [id, {
        lit: paint(TALENT_ICONS[id], { '#': BRANCH_COLORS[branch], w: C.white }, C.ink),
        dim: paint(TALENT_ICONS[id], { '#': C.dim, w: C.grey }, C.ink),
    }]));
    star = paint(STAR, { '#': C.gold }, C.ink);
    icons = {
        menu: mono(MENU_ICON, C.white),
        pause: mono(PAUSE_ICON, C.white),
        gear: mono(GEAR_ICON, C.white),
        fullscreen: mono(FULLSCREEN_ICON, C.white),
        soundOn: mono(SPEAKER_ON, C.white),
        soundOff: mono(SPEAKER_OFF, C.white),
        skull: mono(SKULL_ICON, C.red),
        target: mono(TARGET_ICON, C.gold),
        trophy: mono(TROPHY_ICON, C.gold),
    };

    constructor() {
        this.bosses.bastion = this.ground.bastion;
        const { nucleus } = this.bosses;
        nucleus.core.flash = tint(nucleus.core.calm, C.white);
        this.enemies.plate = { frames: nucleus.plates, flash: nucleus.plates.map((frame) => tint(frame, C.white)) };
    }
}
