const assert = require('node:assert/strict');
const R = require('./compiled/Logic');

function battle(level = 12) {
  const s = R.createGame({ seed: 13, minionLevel: level, heroLevel: level });
  s.waveQueue = [];
  s.barPaused = true;
  s.rng = () => 0;
  for (let i = 0; i < 7; i++) {
    const m = R.spawnMonster(s, { type: 'normal', hp: 50000, speedMul: 0 });
    m.dist = R.PATH.segs[0].len + 70 + i * 20;
    Object.assign(m, R.pathPos(m.dist));
  }
  return s;
}

const procs = {
  w_axe: 'coins', w_fire: 'sonic', b_hammer: 'hammer', b_ice: 'iceShot', b_thunder: 'arc',
  p_blast: 'blast', p_cross: 'pierce', p_frost: 'gust', o_mount: 'quake', o_wind: 'splitShell', o_star: 'meteor',
};

for (const { id } of R.CONFIG.minions) {
  const s = battle();
  R.placeMinion(s, id);
  const entry = R.allUnits(s)[0];
  entry.unit.attacks = 2;
  R.attack(s, entry, R.unitStats(s, entry), s.monsters[0]);
  if (id === 'w_bow') assert.equal(s.projectiles[0].volley, true);
  else assert.ok(s.effects.some(e => e.key === procs[id]), id);
  if (id === 'p_blast') {
    const blasts = s.effects.filter(e => e.key === 'blast');
    assert.equal(blasts.length, 2);
    assert.ok(blasts[1].t > blasts[0].t, 'two hits must be visible separately');
  }
  if (id === 'o_wind') {
    const shells = s.effects.filter(e => e.key === 'splitShell');
    assert.equal(shells.length, 4);
    assert.equal(new Set(shells.map(e => e.x)).size, 4);
  }
}

// The strike must stay inside a single attack cycle, even at high attack speed.
for (const { id, range } of R.CONFIG.heroes) {
  for (const interval of [1, 0.2]) {
    const s = battle();
    const u = s.cells[0] = R.newHeroUnit(s, id);
    u.cd = 10;
    const entry = R.allUnits(s)[0];
    R.attack(s, entry, { ...R.unitStats(s, entry), interval }, s.monsters[0]);
    const { release, duration, origin } = u.attackPose;
    assert.ok(0 < release && release < duration && duration < interval, id);
    const shot = s.projectiles[0];
    assert.equal(shot.melee, range < 2, id);
    assert.deepEqual({ x: shot.x0, y: shot.y0 }, origin);
    for (let left = release - 0.001; left > 0; left -= 0.05) R.update(s, Math.min(left, 0.05));
    if (shot.melee) assert.ok(!s.effects.some(f => f.key === 'impact'), id);
    else assert.ok(shot.t < 0, id + ' must wait for the release frame');
    R.update(s, 0.002);
    if (shot.melee) assert.ok(s.effects.some(f => f.key === 'impact'), id);
    else assert.ok(shot.t > 0, id + ' must fire on release');
  }
}

for (const { id, kind } of R.CONFIG.heroes) {
  const s = battle();
  const u = s.cells[0] = R.newHeroUnit(s, id);
  const ally = s.cells[1] = R.newHeroUnit(s, id === 'h_bloodblade' ? 'h_wardrum' : 'h_bloodblade');
  u.cd = ally.cd = 20;
  u.mana = R.heroManaCost(u);
  R.update(s, 0.01);
  const casts = s.effects.filter(e => e.kind === 'ultimate');
  assert.equal(casts.length, 1, id);
  const cast = casts[0];
  assert.equal(cast.key, kind);
  assert.equal(u.castPose.at, s.time);
  if (kind === 'shadowbow') assert.equal(cast.points.length, 5);
  if (kind === 'starprayer') assert.deepEqual(cast.points, [R.cellCenter(1)]);
  if (kind === 'void') assert.equal(cast.points.length, s.monsters.length);
  const snapshot = JSON.stringify(cast);
  s.monsters[0].x += 100;
  s.status = 'killbuff';
  R.update(s, 0.1);
  assert.equal(JSON.stringify(cast), snapshot, 'pause freezes the effect and hit positions');
  s.status = 'playing';
  for (let i = 0; i < 40; i++) R.update(s, 0.1);
  assert.equal(s.effects.length, 0, id + ' effect cleanup');
}

{
  const s = battle(1);
  const hero = s.cells[1] = R.newHeroUnit(s, 'h_bloodblade');
  hero.mana = 200;
  hero.cd = 999;
  R.placeMinion(s, 'w_bow');
  R.update(s, 0.01);
  assert.ok(!hero.castPose && !s.effects.some(e => e.kind === 'ultimate'));
  assert.ok(!s.projectiles[0].volley, 'locked abilities cannot play even with a successful roll');
}
{
  const s = battle();
  s.rng = () => 0.99;
  R.placeMinion(s, 'p_frost');
  R.update(s, 0.01);
  assert.equal(s.heroEffects.length, 0);
  assert.ok(!s.effects.some(e => e.key === 'gust'), 'no wind on a missed roll');
}
console.log('Battle VFX checks passed for all minions and heroes.');
