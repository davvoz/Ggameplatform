/**
 * What the player can set: each option steps through its choices, shown by
 * name; `start` is the choice a new player gets.
 */
export const OPTIONS = [
    { id: 'sound', label: 'SOUND', names: ['OFF', 'LOW', 'MID', 'HIGH'], values: [0, 0.35, 0.7, 1], start: 2 },
    { id: 'music', label: 'MUSIC', names: ['OFF', 'LOW', 'MID', 'HIGH'], values: [0, 0.35, 0.7, 1], start: 2 },
    { id: 'shake', label: 'SCREEN SHAKE', names: ['OFF', 'ON'], values: [false, true], start: 1 },
    { id: 'flashes', label: 'FLASHES', names: ['OFF', 'SOFT', 'FULL'], values: [0, 0.5, 1], start: 2 },
    /** how far the ship goes for a slide of the finger, times SHIP.gain */
    { id: 'touch', label: 'TOUCH SPEED', names: ['SLOW', 'NORMAL', 'FAST'], values: [0.8, 1, 1.3], start: 1 },
];
