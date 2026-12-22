/**
 * The missions, each a run of its own and a world of SURVIVOR (see
 * Survivor.js): a map of sectors, flown one at a time from its start to its
 * goal, with no talents at the start. A mission opens when the one before it
 * is won (see Career). A sector is flown at one altitude, its band (see
 * BANDS), which is also its row on the map; `col` is how far along the map it
 * lies.
 *
 * Each sector ends with a fork of two gates: the upper one leads to a sector
 * as high or higher, the lower one to a sector as low or lower. Most gates
 * lead on toward the goal, but not all: up on the rim of space the stellar
 * wind blows the ship back, and down in the tunnels the way loops on itself.
 * The map is the same every run, to be learned. A sector ends with its
 * altitude's boss, unless it names its own: the goal's is the last one.
 * A boss may be a list: they come together.
 *
 * `bands` are the mission's altitudes, highest first: the rows of its map.
 * `depth` is how deep in the run its first sector counts, for the pace of
 * the waves and the strength of the bosses. `music` names its two tracks.
 * Sector letters run on from one mission to the next.
 */
export const MISSIONS = [{
    number: 1,
    label: 'REACH THE CORE',
    start: 'A',
    goal: 'CORE',
    bands: ['space', 'belt', 'surface', 'caverns'],
    depth: 0,
    music: { flight: 'flight', boss: 'boss' },
    sectors: {
        A: { col: 0, band: 'belt', up: 'B', down: 'C' },
        B: { col: 1, band: 'space', up: 'D', down: 'E' },
        C: { col: 1, band: 'surface', up: 'E', down: 'F' },
        D: { col: 2, band: 'space', up: 'G', down: 'H' },
        E: { col: 2, band: 'belt', up: 'G', down: 'I' },
        F: { col: 2, band: 'caverns', up: 'I', down: 'L' },
        G: { col: 3, band: 'space', up: 'B', down: 'J' },
        H: { col: 3, band: 'belt', up: 'J', down: 'K' },
        I: { col: 3, band: 'surface', up: 'H', down: 'L' },
        J: { col: 4, band: 'belt', up: 'G', down: 'CORE' },
        K: { col: 4, band: 'surface', up: 'J', down: 'CORE' },
        L: { col: 4, band: 'caverns', up: 'K', down: 'F' },
        CORE: { col: 5, band: 'caverns', label: 'THE CORE', short: 'CORE', boss: 'nucleus' },
    },
}, {
    number: 2,
    label: 'BREAK THE FORGE',
    start: 'M',
    goal: 'FORGE',
    bands: ['nebula', 'wrecks', 'magma', 'foundry'],
    depth: 2,
    music: { flight: 'thrash', boss: 'thrashBoss' },
    sectors: {
        M: { col: 0, band: 'wrecks', up: 'N', down: 'O' },
        N: { col: 1, band: 'nebula', up: 'P', down: 'Q' },
        O: { col: 1, band: 'magma', up: 'Q', down: 'R' },
        P: { col: 2, band: 'nebula', up: 'S', down: 'N' },
        Q: { col: 2, band: 'wrecks', up: 'S', down: 'T' },
        R: { col: 2, band: 'foundry', up: 'T', down: 'U' },
        S: { col: 3, band: 'nebula', up: 'P', down: 'V' },
        T: { col: 3, band: 'magma', up: 'V', down: 'W' },
        U: { col: 3, band: 'foundry', up: 'T', down: 'X' },
        V: { col: 4, band: 'wrecks', up: 'S', down: 'FORGE' },
        W: { col: 4, band: 'magma', up: 'V', down: 'X' },
        X: { col: 4, band: 'foundry', up: 'FORGE', down: 'U' },
        FORGE: { col: 5, band: 'foundry', label: 'THE FORGE', short: 'FORGE', boss: ['forge', 'sentry', 'sentry'] },
    },
}];
