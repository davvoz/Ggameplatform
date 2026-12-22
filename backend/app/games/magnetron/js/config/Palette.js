/** Every colour of the game. */
export const C = {
    ink: '#07061a',
    night: '#0f0c2e',
    dusk: '#251552',
    white: '#f4f4ff',
    grey: '#9aa3d6',
    dim: '#4a4f8a',
    gold: '#ffd04a',
    red: '#ff4a5f',
    green: '#5dff8a',
    panel: '#1d1640',
    panelEdge: '#4b3f99',
    field: '#5ff0ff',
    fieldDim: '#1f8fb5',
    rock: '#8a7f9e',
    rockLight: '#c9c0d8',
    rockDark: '#4e4563',
    rockEdge: '#1a1530',
    shipBody: '#dfe6ff',
    shipDark: '#3b4a9e',
    shipEdge: '#121a4a',
    magnetRed: '#ff4a5f',
    flame: '#ff9a3c',
    flameHot: '#ffe08a',
    drone: '#5dff8a',
    droneLight: '#c4ffd6',
    droneDark: '#1f9e4a',
    waver: '#ff5fb0',
    waverLight: '#ffb3dc',
    waverDark: '#a8246e',
    gunner: '#ff9a3c',
    gunnerLight: '#ffc98a',
    gunnerDark: '#9e4a14',
    tank: '#b48aff',
    tankLight: '#ddc8ff',
    tankDark: '#5a3aa8',
    metal: '#3a3550',
    warden: '#ff4a5f',
    wardenLight: '#ffa3ae',
    wardenDark: '#8a1f3a',
    hive: '#d8e04a',
    hiveLight: '#f4f8a8',
    hiveDark: '#6f7a1a',
    ram: '#6f8cff',
    ramLight: '#c2cfff',
    ramDark: '#2b3a99',
    slow: '#8fb0ff',
    shield: '#7fe8ff',
};

/** The colour of each kind of enemy, for its sparks. */
export const KIND_COLORS = {
    drone: [C.drone, C.droneLight],
    waver: [C.waver, C.waverLight],
    gunner: [C.gunner, C.gunnerLight],
    tank: [C.tank, C.tankLight],
    turret: [C.gunner, C.gunnerLight],
    hangar: [C.gunner, C.metal],
    ground: [C.flame, C.rockLight],
    bastion: ['#cfae62', '#fbe8a8'],
    warden: [C.warden, C.wardenLight],
    hive: [C.hive, C.hiveLight],
    ram: [C.ram, C.ramLight],
    nucleus: ['#ffc22e', '#fff0a0'],
    plate: ['#5c5478', '#ffc22e'],
    mine: ['#b4382a', '#ffc08a'],
    lancer: ['#2ab4bc', '#8af0e8'],
    splitter: ['#9cc82a', '#dcf06a'],
    mite: ['#9cc82a', '#dcf06a'],
    tempest: ['#f070d8', '#ffd0f4'],
    sentry: ['#a8b868', '#e4ecb0'],
    minelayer: ['#d29a34', '#fcd88a'],
    forge: ['#ff7a2e', '#ffd8a0'],
};

/** The colour of each capsule (the perks and the heart): its rim, its banner, its timer. */
export const PERK_COLORS = {
    pierce: C.flame,
    triple: C.drone,
    homing: C.waver,
    magnet: C.field,
    slow: C.slow,
    shield: C.shield,
    nova: C.gold,
    heart: C.red,
};

/** The colour of each branch of the talents. */
export const BRANCH_COLORS = {
    magnet: C.field,
    fire: C.flame,
    hull: C.green,
};

/** The colour of each altitude, on the fork's signs and the stage's name. */
export const BAND_COLORS = {
    space: '#c49aff',
    belt: C.field,
    surface: C.flame,
    caverns: '#7af0d0',
    nebula: '#ff6ad0',
    wrecks: '#a8d86a',
    magma: '#ff8a3a',
    foundry: '#8ab4ff',
};

/** The colour of each combo multiplier, from x1 to x5. */
export const COMBO_COLORS = [C.white, C.white, C.field, C.drone, C.gold, C.waver];
