import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOSS } from '../js/config/Bosses.js';
import { SPAWN } from '../js/config/Enemies.js';
import { MISSIONS } from '../js/config/Mission.js';
import { DEPTH } from '../js/config/Stages.js';
import { CHECKPOINT, ESCORT } from '../js/config/Survivor.js';
import { Enemy } from '../js/sim/Enemy.js';
import { makeBoss } from '../js/sim/makeBoss.js';
import { MapRoute, SurvivorRoute } from '../js/sim/routes.js';
import { Spawner } from '../js/sim/Spawner.js';
import { missionThreat, survivorThreat } from '../js/sim/threat.js';

/** stages in one lap of every world of survivor */
const LAP = CHECKPOINT.every * MISSIONS.length;

/** The stop of survivor with this number, always flying the same way. */
function stopAt(number, way = 'up') {
    const route = new SurvivorRoute();
    let stop = route.start;
    while (stop.number < number) stop = route.ways(stop)[way];
    return stop;
}

test('the missions keep the curve they were balanced on', () => {
    for (const depth of [0, 3, 8]) {
        const threat = missionThreat(depth);
        assert.equal(threat.pace, 1 + depth * DEPTH.pace);
        assert.equal(threat.waveCut, depth * DEPTH.waves);
        assert.equal(threat.waveFloor, SPAWN.waveEveryMin);
        assert.equal(threat.guns, depth * DEPTH.guns);
        assert.deepEqual([threat.twin, threat.armor, threat.fire], [0, 0, 1]);
        assert.deepEqual(threat.boss, { hp: 1 + depth * BOSS.hpPerLevel, pace: 1 + depth * BOSS.pacePerLevel });
        assert.equal(threat.bandHeal, true);
    }
    assert.deepEqual(new MapRoute().threat(4), missionThreat(4));
    const boss = makeBoss('warden', 0, 0, 4);
    assert.equal(boss.maxHp, Math.round(boss.def.hp * (1 + 4 * BOSS.hpPerLevel)), 'a boss alone still takes its level');
});

test('survivor starts as gentle as the first mission', () => {
    const first = survivorThreat(0, 0);
    const mission = missionThreat(0);
    for (const key of ['pace', 'waveCut', 'waveFloor', 'armor', 'fire', 'guns', 'heartEvery']) assert.equal(first[key], mission[key], key);
    assert.deepEqual(first.boss, mission.boss);
});

test('survivor never stops getting harder: once the waves are as thick as they go in the missions, more comes on', () => {
    const at = (stage) => survivorThreat(stage - 1, Math.floor((stage - 1) / LAP));
    const late = Spawner.waveEvery(missionThreat(30), 0);
    assert.ok(Spawner.waveEvery(at(30), 0) < late, 'waves closer than the missions ever send them');
    for (const key of ['twin', 'armor', 'fire', 'pace', 'guns', 'heartEvery']) {
        assert.ok(at(30)[key] > at(1)[key], `${key} grows`);
        assert.ok(at(30)[key] >= at(15)[key], `${key} never goes back`);
    }
    assert.equal(at(10).twin, 0, 'no double waves before stage 10');
    assert.ok(at(11).twin > 0);
    assert.equal(at(15).armor, 0);
    assert.ok(at(16).armor >= 1, 'armour from stage 16');
});

test('survivor bosses hit harder rather than last longer', () => {
    const deep = survivorThreat(19, 3);
    assert.ok(deep.boss.hp < missionThreat(19).boss.hp / 2, 'well under half the hit points of the old curve');
    assert.ok(survivorThreat(12, 2).boss.pace > missionThreat(12).boss.pace, 'quicker attacks');
    const boss = makeBoss('warden', 0, 0, 19, deep.boss);
    assert.equal(boss.maxHp, Math.round(boss.def.hp * deep.boss.hp));
    assert.equal(makeBoss('nucleus', 0, 0, 19, deep.boss).power, deep.boss, 'the nucleus too');
});

test('the mending dries up: checkpoints mend in the first lap only, the mending stages stop after the second', () => {
    assert.equal(survivorThreat(2, 0).checkpointHeal, 1);
    assert.equal(survivorThreat(LAP + 2, 1).checkpointHeal, 0);
    assert.equal(survivorThreat(LAP + 2, 1).bandHeal, true);
    assert.equal(survivorThreat(LAP * 2, 2).bandHeal, false);
    assert.ok(survivorThreat(10, 1).heartEvery > survivorThreat(0, 0).heartEvery, 'a lost heart comes back later');
});

test('a survivor stop knows its lap, and from the second a lone flying boss brings an escort', () => {
    assert.equal(stopAt(1).lap, 0);
    assert.equal(stopAt(LAP).lap, 0);
    assert.equal(stopAt(LAP + 1).lap, 1);
    const first = stopAt(1);
    assert.equal(first.bosses.length, 1, 'no escort in the first lap');
    for (const way of ['up', 'down']) {
        for (let number = LAP + 1; number <= LAP * 2; number++) {
            const { bosses, band } = stopAt(number, way);
            const alone = [band.boss].flat();
            const expected = alone.length === 1 && ESCORT.joins.includes(alone[0]) ? [...alone, ESCORT.boss] : alone;
            assert.deepEqual(bosses, expected, `stage ${number} ${way}`);
        }
    }
    assert.ok(!ESCORT.joins.includes('bastion'), 'the ground boss fights alone');
});

test('the stage\'s threat reaches the enemies: armour on their hit points, quicker guns', () => {
    const plain = new Enemy('gunner', 0, 0);
    const tough = new Enemy('gunner', 0, 0, { armor: 2, fire: 2 });
    assert.equal(tough.hp, plain.hp + 2);
    assert.equal(tough.fire, 2);
    assert.equal(plain.fire, 1);
    const route = new SurvivorRoute();
    assert.deepEqual(route.threat(LAP + 3, stopAt(LAP + 4)), survivorThreat(LAP + 3, 1));
});
