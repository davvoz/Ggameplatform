/** What happened in the simulation, for whoever draws it or plays its sounds. */
export const Ev = Object.freeze({
    GRAB: 'grab',
    FIRE: 'fire',
    LAND: 'land',
    DENY: 'deny',
    MATCH: 'match',
    BURST: 'burst',
    COMBO_LOST: 'comboLost',
    CRACK: 'crack',
    ROW: 'row',
    WAVE: 'wave',
    CLEAR: 'clear',
    OVER: 'over',
    BOSS_HIT: 'bossHit',
    BOSS_SHIELD: 'bossShield',
    BOSS_ANGRY: 'bossAngry',
    BOSS_DOWN: 'bossDown',
    BOSS_DROP: 'bossDrop',
    BOSS_DIZZY: 'bossDizzy',
    BOSS_RIVET: 'bossRivet',
    BOSS_OPEN: 'bossOpen',
    BOSS_SHUT: 'bossShut',
    /** it changes its tricks */
    BOSS_ARM: 'bossArm',
    /** it has put armours on the formation */
    BOSS_FORGE: 'bossForge',
    /** a life is over, but not the last */
    BOSS_BREAK: 'bossBreak',
    BOSS_BORN: 'bossBorn',
});
