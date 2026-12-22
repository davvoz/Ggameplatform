/**
 * Colour ramps for the pixel art, darkest first. Shadows lean to violet and
 * blue, lights lean to warm or cold white, so the shading never looks grey.
 */
export const RAMPS = {
    steel: ['#141634', '#2b3270', '#4f63b8', '#93a9ec', '#dfe9ff', '#ffffff'],
    wing: ['#120f30', '#262a66', '#3d4ca0', '#6c84d8', '#b3c6f6'],
    glass: ['#06152e', '#0b4a72', '#1898c0', '#5ee6f6', '#d8ffff'],
    magnet: ['#2a0a26', '#701434', '#c82a44', '#ff6a5a', '#ffc8a0'],
    metal: ['#0e0c1e', '#26223e', '#46415f', '#78739a', '#bab6d6'],
    rock: ['#1e0f22', '#4a2534', '#7f4840', '#b9765a', '#e6b486', '#fff0c8'],
    drone: ['#0b2228', '#0f5448', '#1d955a', '#6bd65a', '#d4ff9a'],
    waver: ['#260a34', '#621a66', '#b4318e', '#ff68b4', '#ffd2ec'],
    gunner: ['#2c0c1a', '#7a2618', '#cc5a1a', '#ffa236', '#ffe68e'],
    tank: ['#160e34', '#352772', '#5f4cb6', '#9c88ec', '#e4dcff'],
    warden: ['#22061a', '#5e1030', '#a8203c', '#e8504a', '#ffa888', '#ffe4c8'],
    hive: ['#22140a', '#5e3a10', '#a87418', '#e8b830', '#fff08a', '#fffbe0'],
    flesh: ['#200818', '#5a1236', '#a2284e', '#e05a6a', '#ffb0a6'],
    ram: ['#081034', '#14287c', '#2654cc', '#5a98ff', '#bfe2ff', '#ffffff'],
    bone: ['#1c1a2e', '#4a4660', '#8e8aa8', '#d6d4e8', '#ffffff'],
    fire: ['#300818', '#8c1a10', '#e2500e', '#ffa41e', '#fff2a6', '#ffffff'],
    smoke: ['#1c1830', '#3a3452', '#5e5678', '#8e88a8'],
    plasma: ['#3a0626', '#a0124a', '#ff2e5e', '#ff9aa6', '#ffffff'],
    eye: ['#1a0610', '#e8e4f4', '#ffffff'],
    bastion: ['#120e0a', '#33291a', '#5e4a2a', '#94763e', '#cfae62', '#fbe8a8'],
    hazard: ['#2a1a04', '#a87010', '#ffcc30'],
    /** the nucleus: its core at rest, glowing before a pulse, and melting down */
    core: ['#2a0e02', '#7a3204', '#d27a0c', '#ffc22e', '#fff0a0', '#ffffff'],
    coreHot: ['#7a3204', '#d27a0c', '#ffc22e', '#fff0a0', '#ffffff', '#ffffff'],
    melt: ['#2a0208', '#7a0a14', '#d22a1a', '#ff7a2e', '#ffd8a0', '#ffffff'],
    /** its casing and shield: dark gunmetal with a cold violet light */
    casing: ['#0a0816', '#1c1830', '#36304e', '#5c5478', '#948cb4', '#d4ceec'],
    // --- the second mission ---
    mine: ['#1a0608', '#46101a', '#7a1e22', '#b4382a', '#e8724a', '#ffc08a'],
    lancer: ['#04161e', '#0a3a4a', '#126e7e', '#2ab4bc', '#8af0e8', '#e8fffc'],
    splitter: ['#141e04', '#34500a', '#5e8a12', '#9cc82a', '#dcf06a', '#fcffd0'],
    tempest: ['#18041c', '#420a4a', '#781880', '#b830b0', '#f070d8', '#ffd0f4'],
    sentry: ['#10140a', '#283218', '#46542a', '#6e8040', '#a8b868', '#e4ecb0'],
    minelayer: ['#160c04', '#3a220a', '#664010', '#9a641a', '#d29a34', '#fcd88a'],
    forge: ['#08080c', '#1a1a24', '#30303e', '#4c4c5e', '#76768c', '#b0b0c4'],
};

/**
 * The ground of the low stages: rock darkest first, the crust on top of it,
 * and the gems that grow in it. The surface is baked red stone under an
 * ember sky; the caverns cold stone with teal crystals.
 */
export const GROUNDS = {
    surface: {
        rock: ['#120608', '#2a0e10', '#461a16', '#68281c', '#8e3c24', '#b85a30'],
        crust: ['#5a2414', '#a2501e', '#e08a34', '#ffc066'],
        gem: ['#3a1206', '#c2541a', '#ffb050'],
    },
    caverns: {
        rock: ['#06060e', '#12121e', '#20202e', '#323042', '#4a465e', '#686280'],
        crust: ['#2a2a3c', '#4a4862', '#76739a', '#aaa6cc'],
        gem: ['#0e4048', '#2ab0a0', '#a8fff0'],
    },
    /** black basalt cracked over molten rock */
    magma: {
        rock: ['#0a0406', '#180a0a', '#26100c', '#3a160e', '#561e10', '#7a2a10'],
        crust: ['#2a1410', '#4e2418', '#7a3a22', '#a8583a'],
        gem: ['#6a1406', '#ff6a10', '#ffe060'],
    },
    /** the swarm's foundry: riveted iron plates, cold blue lights */
    foundry: {
        rock: ['#05070c', '#0c1018', '#141c28', '#1e2a3a', '#2c3c50', '#40546c'],
        crust: ['#1c2636', '#34465e', '#5a7494', '#94b0cc'],
        gem: ['#0c2450', '#2a7aff', '#b0e0ff'],
    },
};

/**
 * The sky of each altitude (see Stages.js): a nebula ramp (darkest first),
 * its stars, and the ramp of the planet's horizon far below, only in deep
 * space: lower down, the ground is real and nothing else may look like it.
 */
export const SKIES = [
    {
        name: 'violet',
        ramp: ['#07061a', '#0e0a28', '#1a1040', '#2c1658', '#461e6c', '#6a2878'],
        stars: ['#4a4f8a', '#9aa3d6', '#f4f4ff'],
        planet: ['#06101e', '#0c2a40', '#16506a', '#24808e', '#4ab4ac', '#a0e8d0'],
    },
    {
        name: 'teal',
        ramp: ['#020c14', '#041824', '#082a36', '#0e4048', '#185c5a', '#2a8070'],
        stars: ['#3e7a78', '#9ad8cc', '#f4fff8'],
        planet: null,
    },
    {
        name: 'ember',
        ramp: ['#0e040c', '#1c0614', '#300a1c', '#4a1222', '#6c1e24', '#962e24'],
        stars: ['#7a4a52', '#e0b4a4', '#fff4ec'],
        planet: null,
    },
    {
        name: 'cave',
        ramp: ['#030306', '#07070e', '#0c0c18', '#121224', '#1a1a30', '#24243c'],
        stars: ['#1e2a3a', '#3e6a70', '#7ad8c8'],
        planet: null,
    },
    {
        name: 'storm',
        ramp: ['#0c0414', '#1a0624', '#2e0a3a', '#4a0e50', '#741a68', '#a8307a'],
        stars: ['#6a3a7a', '#e0a0e8', '#fff0ff'],
        planet: ['#12040e', '#2e0a22', '#541438', '#86244a', '#c04a5a', '#ff9a8a'],
    },
    {
        name: 'graveyard',
        ramp: ['#04080a', '#081210', '#0e1c16', '#16281c', '#203622', '#2e4628'],
        stars: ['#3e5a44', '#a8c89a', '#f0fff0'],
        planet: null,
    },
    {
        name: 'magma',
        ramp: ['#100402', '#200804', '#360c04', '#561406', '#7e2206', '#b03a0a'],
        stars: ['#7a3a1a', '#ffb070', '#fff0d0'],
        planet: null,
    },
    {
        name: 'foundry',
        ramp: ['#020408', '#040a12', '#08101e', '#0c182c', '#12223c', '#1a2e50'],
        stars: ['#1e3050', '#4a7ab0', '#b0d8ff'],
        planet: null,
    },
];
