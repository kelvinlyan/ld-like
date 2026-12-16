const R = require('./compiled/Logic.js');
const { battleEquipmentArtwork, equipmentDesignDescription } = require('./compiled/EquipmentRecipes.js');
const C = R.CONFIG;
let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) { pass++; } else { fail++; console.log('FAIL:', msg); } }
function fresh(seed) { const s = R.createGame({ seed: seed || 7 }); s.gold = 100000; return s; }
function put(s, i, id, n) { s.cells[i] = { kind: 'minion', id, units: Array.from({ length: n }, () => ({ uid: s.nextUid++, cd: 0, silence: 0, attacks: 0 })) }; }
function run(s, sec, step) { step = step || 0.05; for (let t = 0; t < sec && s.status === 'playing'; t += step) R.update(s, step); }

// 召唤落位
{
  const s = fresh();
  s.cells.fill(null);
  const a = R.summon(s, 'w_bow'); ok(a.cell === 0 && s.cells[0].units.length === 1 && !a.joined, 'first summon uses top-left');
  const b = R.summon(s, 'w_bow'); ok(b.cell === a.cell && s.cells[a.cell].units.length === 2, 'join same');
  R.summon(s, 'w_bow'); ok(s.cells[a.cell].units.length === 3, 'join to 3');
  const d = R.summon(s, 'w_bow'); ok(d.cell === 6 && !d.joined, 'prefer the next row in the leftmost column');
  ok(R.summon(s, 'w_fire').cell === 12, 'fill the bottom of the leftmost column before moving right');
  ok(R.summon(s, 'w_axe').cell === 1, 'next column starts with its top cell');
  // 多个未满格子，并入数量最多的
  s.cells.fill(null);
  put(s, 2, 'b_ice', 1); put(s, 9, 'b_ice', 2);
  const e = R.summon(s, 'b_ice'); ok(e.cell === 9 && s.cells[9].units.length === 3, 'join fullest');
  ok(R.population(s) === 4, 'population counts minions');
}
// 人口满 / 格子满
{
  const s = fresh();
  s.cells.fill(null);
  for (let i = 0; i < 10; i++) put(s, i, C.minions[i % 3].id === 'w_bow' ? 'w_axe' : 'w_bow', 2);
  // 20 人口
  s.cells.fill(null);
  for (let i = 0; i < 10; i++) put(s, i, 'w_bow', 2);
  ok(R.population(s) === 20, 'pop 20');
  const r = R.summon(s); ok(!r.ok && r.reason === '人口已满', 'population full blocks');
  s.cells.fill(null);
  for (let i = 0; i < 18; i++) put(s, i, C.minions[i % 12].id, 1);
  s.metaPopBonus = 8;
  // 18 cells occupied, population 18 < 28
  const r2 = R.summon(s, 'o_star'); ok(!r2.ok && r2.reason === '18 个格子都满了', 'all cells full blocks even with joinable');
}
// 合成
{
  const s = fresh(); s.cells.fill(null);
  put(s, 0, 'w_fire', 3);
  ok(R.canMergeCell(s, 0), 'can merge 3 white');
  const m = R.mergeCell(s, 0);
  ok(m.ok && R.MINION[m.id].quality === 'green' && s.cells[0].units.length === 1, 'white->green');
  put(s, 1, 'b_ice', 3); const m2 = R.mergeCell(s, 1); ok(R.MINION[m2.id].quality === 'blue', 'green->blue');
  put(s, 2, 'p_blast', 3); const m3 = R.mergeCell(s, 2); ok(R.MINION[m3.id].quality === 'purple', 'blue->purple');
  put(s, 3, 'o_wind', 3); ok(!R.canMergeCell(s, 3) && !R.mergeCell(s, 3).ok, 'purple cannot merge');
  put(s, 4, 'w_bow', 2); ok(!R.canMergeCell(s, 4), '2 cannot merge');
}
// Each attacking minion owns its pose, including on a lethal hit.
{
  const s = fresh(); s.cells.fill(null);
  put(s, 0, 'w_axe', 2);
  const [attacker, partner] = R.allUnits(s);
  const from = R.unitPos(attacker);
  const target = { uid: s.nextUid++, x: from.x + 36, y: from.y, type: 'normal', alive: true, hp: 1, maxHp: 1 };
  const stats = R.unitStats(s, attacker);
  R.attack(s, attacker, stats, target);
  const pose = attacker.unit.attackPose;
  ok(!target.alive && pose.at === s.time && pose.facing === 1 && pose.interval === stats.interval, 'lethal hit still starts attack pose');
  ok(!partner.unit.attackPose, 'stack mates have independent animation');
  ok(s.projectiles[0].kind === 'dagger' && s.projectiles[0].tx2 === target.x, 'dagger effect retains the defeated target position');
}
// 拖动换位
{
  const s = fresh(); s.cells.fill(null);
  put(s, 0, 'w_bow', 2); put(s, 5, 'b_ice', 1);
  R.moveCell(s, 0, 7); ok(!s.cells[0] && s.cells[7].id === 'w_bow' && s.cells[7].units.length === 2, 'move to empty');
  R.moveCell(s, 7, 5); ok(s.cells[5].id === 'w_bow' && s.cells[7].id === 'b_ice', 'swap occupied');
  put(s, 8, 'w_bow', 1);
  R.moveCell(s, 5, 8); ok(s.cells[8].units.length === 2 && s.cells[5].units.length === 1, 'drag never stacks');
}
// 售出
{
  const s = fresh(); s.cells.fill(null); s.gold = 0;
  put(s, 0, 'b_ice', 2);
  const r = R.sellMinion(s, 0); ok(r.price === 14 && s.gold === 14 && s.cells[0].units.length === 1, 'sell one blue');
  s.cells[1] = { kind: 'hero', heroId: 'h_ranger', uid: 999, cd: 0, silence: 0, attacks: 0, equips: [] };
  ok(!R.sellMinion(s, 1).ok && s.cells[1], 'hero cannot be sold');
}
{
  const s = fresh(); s.cells.fill(null); s.gold = 0;
  put(s, 0, 'w_axe', 3); put(s, 1, 'w_axe', 3);
  put(s, 2, 'w_axe', 2); put(s, 3, 'w_axe', 1);
  put(s, 4, 'w_bow', 1);
  const donor = s.cells[3].units[0];
  donor.cd = 0.5;
  R.sellMinion(s, 0);
  ok(s.cells[0].units[2] === donor && donor.cd === 0.5 && !s.cells[3], 'refill a sold full stack and free the single-unit donor cell');
  ok(s.gold === 8 && s.cells[1].units.length === 3 && s.cells[2].units.length === 2 && s.cells[4].units.length === 1, 'sell pays once and leaves other stacks alone');
  R.sellMinion(s, 0);
  ok(s.cells[0].units.length === 3 && s.cells[2].units.length === 1, 'a two-unit stack can donate one minion');
  R.sellMinion(s, 2);
  R.sellMinion(s, 0);
  ok(s.cells[0].units.length === 2 && s.cells[1].units.length === 3, 'a full donor stack is never split');
}
// 英雄合成
{
  const s = fresh(); s.cells.fill(null);
  put(s, 3, 'o_wind', 2); put(s, 4, 'b_ice', 1); put(s, 5, 'p_cross', 1);
  ok(R.recipeStatus(s, 'h_ranger').ok, 'recipe ok');
  ok(!R.recipeStatus(s, 'h_forge').ok, 'recipe missing');
  const r = R.craftHero(s, 'h_ranger');
  ok(r.ok && r.cell === 3 && s.cells[3].kind === 'hero' && !s.cells[4], 'hero placed in first material cell');
  ok(R.population(s) === 2, 'leftover minion + hero population');
  ok(s.cells.some((c) => c && c.kind === 'minion' && c.id === 'o_wind'), 'leftover remains');
  ok(s.cells[3].mana === 0, 'fused hero starts without mana');
}
// 品质随波次提升，传奇英雄从配方获得。
{
  const s = fresh();
  const expected = [
    [1, [0, 0.7001, 0.9201, 0.9901]],
    [10, [0, 0.7001, 0.9201, 0.9901]],
    [11, [0, 0.5601, 0.8401, 0.9701]],
    [20, [0, 0.5601, 0.8401, 0.9701]],
    [21, [0, 0.4201, 0.7301, 0.9301]],
    [30, [0, 0.4201, 0.7301, 0.9301]],
  ];
  for (const [wave, samples] of expected) {
    s.wave = wave;
    samples.forEach((r, i) => {
      s.rng = () => r;
      ok(R.rollQuality(s) === C.qualities[i], 'summon quality tier: wave ' + wave + ', index ' + i);
    });
  }
  for (const def of C.heroes) {
    const ingredients = Object.keys(def.recipe);
    const qualities = ingredients.map(id => R.MINION[id].quality);
    ok(ingredients.length === 3 && Object.values(def.recipe).every(n => n === 1)
      && def.quality === 'orange'
      && (def.id === 'h_forge' ? qualities.every(q => q === 'blue') : qualities.includes('purple')),
    'legendary rarity and recipe: ' + def.name);
  }
}
// 大招从实际战斗更新触发，并按效果独立结算。
{
  function heroUnit(s, heroId, mana = R.HERO[heroId].ultimate.manaCost) {
    return { kind: 'hero', heroId, uid: R.uid(s), cd: 999, silence: 0, attacks: 0, equips: [], mana };
  }
  function fixture(heroId) {
    const s = fresh();
    s.cells.fill(null);
    s.waveQueue = [];
    const unit = heroUnit(s, heroId);
    s.cells[0] = unit;
    return { s, unit };
  }
  function enemy(s, distance, type = 'normal') {
    const m = R.spawnMonster(s, { type, hp: 100000, wave: 1 });
    Object.assign(m, R.pathPos(distance), { dist: distance, speedMul: 0 });
    return m;
  }
  const charging = fixture('h_ranger');
  charging.unit.mana = 0;
  charging.unit.cd = 0;
  run(charging.s, 1);
  ok(charging.unit.mana === 0, 'waiting without a target does not generate mana');
  const dummy = enemy(charging.s, 350);
  charging.unit.silence = 1;
  R.update(charging.s, 0.05);
  ok(charging.unit.mana === 0 && dummy.hp === 100000, 'silence blocks attacks and attack mana');
  charging.unit.silence = 0;
  R.update(charging.s, 0.05);
  ok(charging.unit.mana === C.heroMana.onAttack && dummy.hp === 100000 - 80, 'one basic attack restores mana');
  charging.unit.mana = R.HERO.h_ranger.ultimate.manaCost - C.heroMana.onAttack;
  charging.unit.cd = 0;
  R.update(charging.s, 0.05);
  ok(charging.unit.mana === 0 && dummy.hp === 100000 - 80 - 84 - 520, 'attack that reaches full mana immediately casts the ultimate');

  const ranger = fixture('h_ranger');
  R.update(ranger.s, 0.05);
  ok(ranger.unit.mana === R.HERO.h_ranger.ultimate.manaCost, 'a full hero retains mana without a target');
  const closer = enemy(ranger.s, 350);
  const boss = enemy(ranger.s, 300, 'boss');
  R.update(ranger.s, 0.05);
  ok(boss.hp === 100000 - 80 * 6.5 && closer.hp === 100000, 'moon arrow prioritizes boss');
  ok(ranger.unit.mana === 0, 'casting spends the ultimate cost');
  const shot = R.allUnits(ranger.s)[0], stats = R.unitStats(ranger.s, shot);
  R.attack(ranger.s, shot, stats, closer);
  R.attack(ranger.s, shot, stats, closer);
  ok(closer.hp === 100000 - 80 - 84, 'hunt stacks on consecutive hits');
  ok(ranger.unit.mana === 2 * C.heroMana.onAttack, 'bonus attack damage does not generate extra mana');

  const forge = fixture('h_forge');
  const crowd = Array.from({ length: 6 }, (_, i) => enemy(forge.s, 321 + i * 4, i === 0 ? 'elite' : 'normal'));
  R.update(forge.s, 0.05);
  ok(crowd.filter(m => m.hp < 100000).length === 5, 'anvil hits at most five targets');
  ok(!crowd[0].stunUntil && crowd.some(m => m.stunUntil > forge.s.time), 'ordinary target stunned, elite immune');

  const lamp = fixture('h_storm');
  put(lamp.s, 2, 'w_bow', 1);
  const lampTarget = enemy(lamp.s, 365);
  R.update(lamp.s, 0.05);
  ok(lamp.unit.mana === R.HERO.h_storm.ultimate.manaCost, 'lamp holds mana without adjacent allies');
  put(lamp.s, 1, 'w_bow', 1);
  lamp.s.cells[6] = { ...heroUnit(lamp.s, 'h_ranger', 96), silence: 1 };
  lamp.s.cells[7] = heroUnit(lamp.s, 'h_frost', 0);
  R.update(lamp.s, 0.05);
  const ally = R.allUnits(lamp.s).find(entry => entry.cell === 1);
  const allyStats = R.unitStats(lamp.s, ally);
  ok(Math.abs(allyStats.atk - 10.6) < 1e-6 && ally.unit.borrowedFire.charges === 1 && !lamp.s.cells[2].units[0].borrowedFire, 'lamp buffs only orthogonal neighbor and consumes a charge');
  ok(lamp.unit.mana === 0 && lamp.s.cells[6].mana === 100 && lamp.s.cells[7].mana === 0 && ally.unit.mana === undefined,
    'borrowed fire restores mana only to adjacent heroes, capped at their ultimate cost');
  const after = lampTarget.hp;
  R.attack(lamp.s, ally, allyStats, lampTarget);
  R.attack(lamp.s, ally, allyStats, lampTarget);
  ok(Math.abs(lampTarget.hp - (after - 21.2 - 54)) < 1e-6, 'borrowed fire contributes only two magical attack charges');
  lamp.unit.mana = R.HERO.h_storm.ultimate.manaCost;
  lamp.s.cells[6].mana = 70;
  R.update(lamp.s, 0.05);
  ok(lamp.s.cells[6].mana === 80, 'borrowed fire gives the full ten mana below the cap');

  const frost = fixture('h_frost');
  const chilled = enemy(frost.s, 335);
  R.update(frost.s, 0.05);
  const beforeFrost = chilled.hp;
  chilled.speedMul = 1;
  R.update(frost.s, 0.1);
  ok(beforeFrost === 100000 - 140 * 1.2 && chilled.hp === beforeFrost
    && Math.abs(chilled.dist - 335 - R.PATH.total / C.waves.lapSeconds * 0.06) < 1e-6, 'frost line damages on entry once and slows while inside');

  const flame = fixture('h_flame');
  const burning = enemy(flame.s, 335);
  R.update(flame.s, 0.05);
  run(flame.s, 2.15);
  ok(burning.hp === 100000 - 3 * 160 * 1.8, 'fire field hits three times');
  const burnEntry = R.allUnits(flame.s)[0];
  const burnStats = R.unitStats(flame.s, burnEntry);
  flame.unit.attacks = 2;
  const beforeBurn = burning.hp;
  R.attack(flame.s, burnEntry, burnStats, burning);
  run(flame.s, 2.15);
  ok(burning.hp === beforeBurn - 160 - 2 * 160 * 0.45, 'burn ticks twice after the third attack');

  const ride = fixture('h_tempest');
  const corner = R.PATH.segs[0].len;
  const first = enemy(ride.s, corner - 5);
  const next = enemy(ride.s, corner + 164);
  R.update(ride.s, 0.05);
  run(ride.s, 1.3);
  ok(first.hp === 100000 - 190 * 3.3 && next.hp === first.hp && ride.s.heroEffects.length === 0, 'thunder carriage turns the corner and hits each enemy once');
}
// 同格小兵的普攻从格子中心判定，立绘站位仍可错开。
{
  const s = fresh();
  s.cells.fill(null);
  s.waveQueue = [];
  put(s, 0, 'w_axe', 2);
  const corner = R.PATH.segs[0].len;
  const m = R.spawnMonster(s, { type: 'normal', hp: 1000, wave: 1 });
  m.speedMul = 0;
  m.dist = corner;
  R.update(s, 0.05);
  ok(m.hp === 1000, 'both thieves ignore an enemy outside the cell-centered 1.5-tile radius');
  m.dist = corner - 6;
  R.update(s, 0.05);
  ok(m.hp === 972, 'both thieves attack an enemy inside the cell-centered radius');
}
// 波次与 Boss
{
  const s = fresh();
  const n = R.waveCount(1);
  ok(C.waves.interval === 20 && C.waves.spawnWindow === 15, 'wave duration and spawn window');
  const centerGap = R.PATH.total / C.waves.lapSeconds * C.waves.spawnWindow / (n - 1);
  ok(centerGap >= 30 && centerGap <= 38, 'ordinary monsters spawn about one body length apart');
  ok(s.waveQueue.length === n && s.waveQueue[0].t === 0 && s.waveQueue[n - 1].t === 15, 'spawns span the entire first 15 seconds');
  for (let i = 0; i < 149; i++) R.update(s, 0.1);
  ok(s.monsters.length === n - 1, 'last monster waits for the end of the spawn window');
  R.update(s, 0.1);
  ok(s.waveQueue.length === 0 && s.monsters.length === n, 'all monsters have spawned at 15 seconds');
  for (let i = 0; i < 49; i++) R.update(s, 0.1);
  ok(s.wave === 1 && s.monsters.length === n, 'no new spawns during the cleanup window');
  R.update(s, 0.1);
  ok(s.wave === 2, 'next wave starts after 20 seconds');
}
{
  const s = R.createGame({ seed: 3 }); s.cells.fill(null);
  ok(s.wave === 1 && s.gold === 150 + 22, 'wave 1 gold +22');
  // 快进到第 10 波，清掉怪物
  for (let w = 2; w <= 10; w++) { s.monsters = []; R.startWave(s, w); }
  const bosses = s.monsters.filter((m) => m.type === 'boss');
  ok(bosses.length === 1 && s.waveQueue.length === 0 && s.monsters.length === 1, 'boss wave: one boss only');
  ok(s.boss && s.boss.countdown === 60, 'boss countdown starts');
  run(s, 10); ok(s.boss.countdown < 51 && s.boss.countdown > 49, 'countdown ticks ' + s.boss.countdown);
  run(s, 10); ok(s.wave === 10 && s.barPaused && Math.abs(s.waveTimer - 20) < 1e-6, 'bar pauses when full & boss alive');
  run(s, 5); ok(s.wave === 10, 'no next wave while boss alive');
  // 击杀 boss
  const b = s.monsters.find((m) => m.type === 'boss'); b.hp = 0; b.alive = false;
  // 直接调用击杀路径：用一个单位打死
  s.monsters = [b]; b.alive = true; b.hp = 1;
  // 放一个强力英雄
  s.cells[7] = { kind: 'hero', heroId: 'h_tempest', uid: 5000, cd: 0, silence: 0, attacks: 0, equips: [] };
  run(s, 3);
  ok(s.status === 'buff' && s.buffChoices.length === 3, 'boss kill -> buff choice, status=' + s.status);
  const before = s.wave;
  R.chooseBuff(s, s.buffChoices[0].id);
  ok(s.wave === before + 1 && s.status === 'playing', 'after buff -> next wave');
}
// Boss 超时失败
{
  const s = fresh(4); s.cells.fill(null);
  s.monsters = []; R.startWave(s, 10);
  run(s, 61);
  ok(s.status === 'defeat' && /倒计时/.test(s.defeatReason), 'boss timeout defeat ' + s.status + s.defeatReason);
}
// 存活上限
{
  const s = fresh(5); s.cells.fill(null);
  s.monsters = [];
  for (let i = 0; i < 51; i++) R.spawnMonster(s, { type: 'normal', hp: 1e9, wave: 1 });
  R.update(s, 0.05);
  ok(s.status === 'defeat' && /存活/.test(s.defeatReason), 'monster cap defeat');
  const s2 = fresh(5); s2.cells.fill(null); s2.monsters = [];
  for (let i = 0; i < 50; i++) R.spawnMonster(s2, { type: 'normal', hp: 1e9, wave: 1 });
  s2.waveQueue = [];
  for (let i = 0; i < 5; i++) R.spawnMonster(s2, { type: 'elite', hp: 1e9, wave: 1 });
  R.spawnMonster(s2, { type: 'boss', hp: 1e9, wave: 10 });
  R.update(s2, 0.05);
  ok(s2.status === 'playing', 'boss/elite excluded from cap');
}
// 野怪
{
  const s = fresh(6); s.cells.fill(null);
  ok(!R.callElite(s).ok, 'elite locked before wave 5');
  s.monsters = []; R.startWave(s, 5);
  s.waveQueue = []; s.barPaused = true; // Isolate the elite timer from normal-wave pressure.
  ok(R.callElite(s).ok && s.elite && s.eliteCd === 40, 'elite called, cd starts');
  ok(!R.callElite(s).ok, 'no second elite');
  run(s, 20.5);
  ok(!s.elite && !s.monsters.some((m) => m.type === 'elite'), 'elite disappears after time');
  ok(s.eliteCd > 19 && s.eliteCd < 20, 'cooldown continues ' + s.eliteCd);
  ok(R.bagCount(s) === 0, 'no equip if not killed');
  run(s, 20);
  ok(s.eliteCd === 0, 'cooldown ends');
  s.monsters = s.monsters.filter(() => false);
  R.callElite(s);
  const el = s.monsters.find((m) => m.type === 'elite');
  s.cells[7] = { kind: 'hero', heroId: 'h_tempest', uid: 6000, cd: 0, silence: 0, attacks: 0, equips: [] };
  el.hp = 1;
  run(s, 3);
  ok(R.bagCount(s) === 1, 'elite killed -> equipment ' + R.bagCount(s));
}
// 背包满丢弃 & 合成 & 装备
{
  const s = fresh(8); s.cells.fill(null);
  for (let i = 0; i < 10; i++) ok(R.addEquipment(s, R.makeLowEquip(s, 'e_bow')), 'bag add ' + i);
  ok(!R.addEquipment(s, R.makeLowEquip(s, 'e_bow')) && R.bagCount(s) === 10, 'full bag discards');
  const m = R.mergeBag(s, 0, 1);
  ok(m.ok && s.bag[1].tier === 'high' && s.bag[1].affix && R.bagCount(s) === 9, 'merge two low -> high, frees slot');
  ok(R.addEquipment(s, R.makeLowEquip(s, 'e_scope')), 'freed slot usable');
  ok(!R.mergeBag(s, 1, 2).ok, 'high cannot merge');
  s.cells[0] = { kind: 'hero', heroId: 'h_ranger', uid: 7000, cd: 0, silence: 0, attacks: 0, equips: [] };
  put(s, 1, 'w_bow', 1);
  ok(!R.equipFromBag(s, 1, 1).ok, 'cannot equip minion');
  ok(R.equipFromBag(s, 1, 0).ok && s.cells[0].equips.length === 1, 'equip hero');
  ok(R.equipFromBag(s, 2, 0).ok && s.cells[0].equips.length === 2, 'equip second');
  ok(!R.equipFromBag(s, 3, 0).ok && s.cells[0].equips.length === 2, 'max 2');
  const st = R.unitStats(s, { cell: 0, unit: s.cells[0], def: R.HERO.h_ranger, hero: true });
  ok(st.atk > 80, 'equipment raises attack ' + st.atk);
}
// 装备名称跟随图标，出售只移除选中的装备并结算一次。
{
  const s = fresh();
  s.bag[0] = R.makeLowEquip(s, 'e_bow');
  const ring = { uid: s.nextUid++, tier: 'high', parts: ['e_energy', 'e_scope'], affix: 'crit' };
  const shield = R.makeLowEquip(s, 'e_bounty');
  s.bag[2] = ring;
  s.bag[5] = shield;
  ok(R.itemName(s.bag[0]) === '弓' && R.itemName(ring) === '晨辉魔戒', 'names follow material and recipe artwork');
  ok(equipmentDesignDescription(battleEquipmentArtwork(shield)) === '受到控制的持续时间缩短 20%', 'shield uses the material design description');
  ok(equipmentDesignDescription(battleEquipmentArtwork(ring)) === '技能触发概率 +2%，大招消耗 −5 魔力\n每波开始时回复 10 点魔力。', 'ring displays inherited bonuses and the recipe effect');
  const gold = s.gold;
  ok(R.sellEquipment(s, 0).gold === 100 && s.gold === gold + 100, 'selling material pays 100 gold');
  ok(s.bag[0] === ring && s.bag[1] === shield && s.bag.slice(2).every(item => item === null) && s.bag.length === C.rules.bagSize, 'sale packs the remaining equipment in order');
  ok(!R.sellEquipment(s, 5).ok && s.gold === gold + 100 && R.bagCount(s) === 2, 'cannot sell an empty slot');
  ok(R.sellEquipment(s, 0).gold === 100 && s.bag[0] === shield && R.bagCount(s) === 1 && s.gold === gold + 200, 'selling finished equipment pays 100 gold and shifts the next item forward');
}
// 基础倍率只放大初始属性，整体倍率在固定加成之后结算。
{
  const s = fresh();
  s.cells.fill(null);
  s.cells[0] = { kind: 'hero', heroId: 'h_ranger', equips: [R.makeLowEquip(s, 'e_bow')] };
  s.buffs.atk = 1;
  s.buffs.aspd = 1;
  const entry = R.allUnits(s)[0];
  const equipment = R.EQUIP.e_bow;
  const original = equipment.stat;
  equipment.stat = { ...original, baseAtkBonus: 0.20, atkBonus: 0.10, baseAspdBonus: 0.20, aspdFlat: 0.25, aspd: 0.08 };
  try {
    const stats = R.unitStats(s, entry);
    ok(stats.baseAtk === 80 && stats.baseAspd === 1.25, 'base stats only use the hero initial stats');
    ok(Math.abs(stats.atk - 130) < 1e-9, 'attack applies base bonus, then flat bonus, then overall multiplier');
    ok(Math.abs(stats.aspd - 2.10) < 1e-9 && Math.abs(stats.interval - 1 / 2.10) < 1e-9,
      'attack speed uses the same ordering and determines the attack interval');
  } finally {
    equipment.stat = original;
  }
  entry.unit.equips = [R.makeLowEquip(s, 'e_feather')];
  const featherStats = R.unitStats(s, entry);
  ok(Math.abs(featherStats.aspd - 1.25 * 1.08 * 1.12) < 1e-9, 'feather boosts base speed before the global speed buff');
}
// 第 30 波胜利
{
  const s = fresh(9); s.cells.fill(null);
  s.monsters = []; R.startWave(s, 30);
  s.cells[7] = { kind: 'hero', heroId: 'h_tempest', uid: 8000, cd: 0, silence: 0, attacks: 0, equips: [] };
  s.monsters[0].hp = 1;
  run(s, 3);
  ok(s.status === 'victory', 'wave 30 boss killed, no others -> victory, got ' + s.status);
  const s2 = fresh(9); s2.cells.fill(null);
  s2.monsters = []; R.startWave(s2, 30);
  R.spawnMonster(s2, { type: 'normal', hp: 1e9, wave: 29 });
  s2.cells[7] = { kind: 'hero', heroId: 'h_tempest', uid: 8000, cd: 0, silence: 0, attacks: 0, equips: [] };
  s2.monsters.find((m) => m.type === 'boss').hp = 1;
  run(s2, 2);
  ok(s2.status === 'playing' && !s2.boss, 'wave 30 boss dead but trash remains -> not yet victory ' + s2.status);
  s2.monsters.forEach((m) => { if (m.type !== 'boss') m.hp = 1e9; });
}
// 怪物绕圈：一直循环
{
  const s = fresh(10); s.cells.fill(null);
  s.waveQueue = []; s.barPaused = true;
  s.monsters = []; R.spawnMonster(s, { type: 'normal', hp: 1e9, wave: 1 });
  run(s, 40);
  ok(s.monsters[0] && s.monsters[0].alive && s.monsters[0].dist > R.PATH.total * 2, 'monster keeps circling');
}

// ================= 升级系统 =================
function hero(s, i) { s.cells[i] = { kind: 'hero', heroId: 'h_tempest', uid: s.nextUid++, cd: 0, silence: 0, attacks: 0, equips: [] }; }
function killOne(s, type) {
  // 用强力英雄击杀一只指定类型的怪物
  const m = R.spawnMonster(s, { type, hp: 1, wave: s.wave });
  if (type === 'elite') s.elite = { uid: m.uid, timer: 20, total: 20 };
  const p0 = R.pathPos(0); m.x = p0.x; m.y = p0.y;
  hero(s, 12);
  for (let t = 0; t < 3 && m.alive; t += 0.05) R.update(s, 0.05);
  return !m.alive;
}
// 开局与小怪击杀加经验
{
  const s = fresh(21); s.cells.fill(null); s.monsters = []; s.waveQueue = [];
  ok(s.level === 1 && s.xp === 0, 'start level 1, xp 0');
  ok(R.xpToNext(1) === 6 && R.xpToNext(2) === 8 && R.xpToNext(3) === 10 && R.xpToNext(4) === 12, 'xp curve 6,8,10,12');
  for (const t of ['normal', 'fast', 'tank', 'silencer']) {
    const before = s.xp; const killed = killOne(s, t);
    ok(killed && s.xp === before + 1, t + ' kill +1 xp, xp=' + s.xp);
  }
  ok(s.level === 1 && s.status === 'playing', '4 kills -> no level yet');
}
// Boss 和精英不加经验
{
  const s = fresh(22); s.cells.fill(null); s.monsters = []; R.startWave(s, 5); s.waveQueue = []; s.monsters = [];
  ok(killOne(s, 'elite') && s.xp === 0 && s.level === 1, 'elite kill no xp ' + s.xp);
  const s2 = fresh(23); s2.cells.fill(null); s2.monsters = []; R.startWave(s2, 10);
  s2.cells[7] = { kind: 'hero', heroId: 'h_tempest', uid: 1, cd: 0, silence: 0, attacks: 0, equips: [] };
  s2.monsters[0].hp = 1;
  run(s2, 3);
  ok(s2.status === 'buff' && s2.xp === 0 && s2.level === 1, 'boss kill no xp ' + s2.xp + ' ' + s2.status);
}
// 升级触发 3 选 1，选择不推进波次
{
  const s = fresh(24); s.cells.fill(null); s.monsters = []; s.waveQueue = [];
  R.gainXp(s, 7); // 6 升级，溢出 1
  ok(s.level === 2 && s.xp === 1 && s.pendingLevelUps === 1, 'overflow kept ' + s.level + '/' + s.xp);
  ok(s.status === 'playing', 'choice opens at end of update, not inside kill');
  const w = s.wave;
  R.update(s, 0.05);
  ok(s.status === 'levelbuff' && s.buffChoices.length === 3 && s.buffSource === 'level', 'level up -> 3 choices ' + s.status);
  ok(new Set(s.buffChoices.map((b) => b.id)).size === 3, 'choices distinct');
  const t0 = s.time, wt = s.waveTimer;
  R.update(s, 0.05);
  ok(s.time === t0 && s.waveTimer === wt, 'combat and wave timer paused during level choice');
  ok(!R.summon(s, 'w_bow').ok, 'cannot summon during level choice');
  const id = s.buffChoices.find((b) => b.id !== 'randequip').id;
  ok(R.chooseLevelBuff(s, id).ok, 'choose level buff');
  ok(s.wave === w && s.status === 'playing' && s.buffs[id] === 1, 'level choice does not advance wave, wave=' + s.wave);
  ok(!R.chooseBuff(s, id).ok, 'boss chooser rejects when not boss choice');
  // 升级选择函数不能被 Boss 选择误用
  s.status = 'buff'; s.buffChoices = C.buffs.slice(0, 3);
  ok(!R.chooseLevelBuff(s, s.buffChoices[0].id).ok, 'level chooser rejects boss choice');
}
// 连续升级排队
{
  const s = fresh(25); s.cells.fill(null); s.monsters = []; s.waveQueue = [];
  R.gainXp(s, 6 + 8 + 3); // 连升 2 级，剩 3
  ok(s.level === 3 && s.xp === 3 && s.pendingLevelUps === 2, 'double level ' + s.level + '/' + s.xp + '/' + s.pendingLevelUps);
  const w = s.wave;
  R.update(s, 0.05);
  ok(s.status === 'levelbuff' && s.pendingLevelUps === 1, 'first queued choice');
  R.chooseLevelBuff(s, s.buffChoices[0].id);
  ok(s.status === 'levelbuff' && s.pendingLevelUps === 0 && s.buffChoices.length === 3, 'second choice shown after first');
  R.chooseLevelBuff(s, s.buffChoices[0].id);
  ok(s.status === 'playing' && s.wave === w, 'queue done, still same wave');
}
// 随机装备
{
  ok(C.buffs.some((b) => b.id === 'randequip') && C.buffs.length === 11, 'randequip in shared pool');
  let seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const s = fresh(seed); s.cells.fill(null);
    s.status = 'levelbuff'; s.buffChoices = [C.buffs.find((b) => b.id === 'randequip')];
    R.chooseLevelBuff(s, 'randequip');
    const it = s.bag.find(Boolean);
    ok(it && it.tier === 'low', 'randequip -> low equip in bag seed ' + seed);
    seen.add(it.base);
    ok(s.buffs.randequip === 1, 'randequip counted');
  }
  ok(seen.size === 6, 'all 6 low equips reachable ' + seen.size);
  // 可再次抽到
  const s = fresh(26); s.cells.fill(null);
  for (let k = 0; k < 2; k++) { s.status = 'levelbuff'; s.buffChoices = [C.buffs.find((b) => b.id === 'randequip')]; R.chooseLevelBuff(s, 'randequip'); }
  ok(R.bagCount(s) === 2 && s.buffs.randequip === 2, 'randequip repeatable');
  // 背包满丢弃
  const s2 = fresh(27); s2.cells.fill(null);
  for (let i = 0; i < 10; i++) R.addEquipment(s2, R.makeLowEquip(s2, 'e_bow'));
  s2.events.length = 0;
  s2.status = 'levelbuff'; s2.buffChoices = [C.buffs.find((b) => b.id === 'randequip')];
  R.chooseLevelBuff(s2, 'randequip');
  ok(R.bagCount(s2) === 10 && s2.events.some((e) => e.type === 'toast' && /丢弃/.test(e.text)), 'full bag discards with notice');
  // Boss 后的 3 选 1 也可能出现随机装备：多次抽样
  let bossSaw = false;
  for (let seed = 1; seed <= 80 && !bossSaw; seed++) {
    const b = fresh(seed); b.cells.fill(null); b.monsters = []; R.startWave(b, 10);
    b.cells[7] = { kind: 'hero', heroId: 'h_tempest', uid: 1, cd: 0, silence: 0, attacks: 0, equips: [] };
    b.monsters[0].hp = 1; run(b, 3);
    if (b.buffChoices.some((x) => x.id === 'randequip')) bossSaw = true;
  }
  ok(bossSaw, 'boss choices can include randequip');
  let lvlSaw = false;
  for (let seed = 1; seed <= 80 && !lvlSaw; seed++) {
    const b = fresh(seed); b.cells.fill(null); b.monsters = []; b.waveQueue = [];
    R.gainXp(b, 6); R.update(b, 0.05);
    if (b.buffChoices.some((x) => x.id === 'randequip')) lvlSaw = true;
  }
  ok(lvlSaw, 'level choices can include randequip');
}
// Boss 选择后仍进入下一波；Boss 选择期间攒下的升级在之后显示
{
  const s = fresh(28); s.cells.fill(null); s.monsters = []; R.startWave(s, 20);
  s.cells[7] = { kind: 'hero', heroId: 'h_tempest', uid: 1, cd: 0, silence: 0, attacks: 0, equips: [] };
  s.monsters[0].hp = 1; run(s, 3);
  ok(s.status === 'buff' && s.buffSource === 'boss', 'boss choice');
  R.gainXp(s, 6); // 模拟 Boss 选择期间（此前）攒下的升级
  R.update(s, 0.05);
  ok(s.status === 'buff', 'level choice does not interrupt boss choice');
  R.chooseBuff(s, s.buffChoices.find((b) => b.id !== 'randequip').id);
  ok(s.wave === 21, 'boss choice -> next wave ' + s.wave);
  ok(s.status === 'levelbuff', 'queued level choice shown after boss choice ' + s.status);
  R.chooseLevelBuff(s, s.buffChoices[0].id);
  ok(s.wave === 21 && s.status === 'playing', 'level choice after boss keeps wave 21');
}
// 第 30 波 Boss 后不选 buff；结束状态不弹升级
{
  const s = fresh(29); s.cells.fill(null); s.monsters = []; R.startWave(s, 30);
  s.cells[7] = { kind: 'hero', heroId: 'h_tempest', uid: 1, cd: 0, silence: 0, attacks: 0, equips: [] };
  s.monsters[0].hp = 1;
  s.xp = 5; // 若 Boss 给经验会升级，这里验证不会
  run(s, 3);
  ok(s.status === 'victory' && s.level === 1, 'wave 30 boss -> victory, no buff, no xp ' + s.status);
  // 第 30 波 Boss 已死，残余小怪被击杀时升级，同时达成胜利：不弹升级
  const s2 = fresh(30); s2.cells.fill(null); s2.monsters = []; R.startWave(s2, 30);
  s2.cells[7] = { kind: 'hero', heroId: 'h_tempest', uid: 1, cd: 0, silence: 0, attacks: 0, equips: [] };
  s2.monsters[0].hp = 1; run(s2, 3);
  // 手动标记 boss 已死但还有怪的情形
  const s3 = fresh(31); s3.cells.fill(null); s3.monsters = []; R.startWave(s3, 30);
  s3.bossKilled = true; s3.boss = null; s3.monsters = [];
  const m = R.spawnMonster(s3, { type: 'normal', hp: 1, wave: 29 });
  const p0 = R.pathPos(0); m.x = p0.x; m.y = p0.y;
  s3.xp = 5;
  hero(s3, 12);
  run(s3, 3);
  ok(s3.level === 2, 'last trash kill gives xp and level ' + s3.level);
  ok(s3.status === 'victory' && s3.pendingLevelUps === 0, 'victory wins over level choice ' + s3.status);
  // 失败时清掉待选升级
  const s4 = fresh(32); s4.cells.fill(null); s4.monsters = []; s4.waveQueue = [];
  R.gainXp(s4, 6);
  for (let i = 0; i < 51; i++) R.spawnMonster(s4, { type: 'normal', hp: 1e9, wave: 1 });
  R.update(s4, 0.05);
  ok(s4.status === 'defeat' && s4.pendingLevelUps === 0, 'defeat cancels pending level choice ' + s4.status);
  // 已在升级选择中时失败（如 Boss 倒计时在选择之外不会发生）；选择后若胜利则不再弹下一个
  const s5 = fresh(33); s5.cells.fill(null); s5.monsters = []; R.startWave(s5, 30);
  s5.bossKilled = true; s5.boss = null; s5.monsters = [];
  s5.status = 'levelbuff'; s5.pendingLevelUps = 1; s5.buffChoices = C.buffs.slice(0, 3);
  R.chooseLevelBuff(s5, s5.buffChoices[0].id);
  ok(s5.status === 'victory' && s5.pendingLevelUps === 0, 'choosing level buff that leads to victory does not show next ' + s5.status);
}

console.log('pass', pass, 'fail', fail);
process.exit(fail ? 1 : 0);
