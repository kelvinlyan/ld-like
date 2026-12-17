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
{
  const s = fresh(); s.cells.fill(null); s.rng = () => 0;
  put(s, 0, 'w_bow', 3);
  put(s, 1, 'b_ice', 3);
  put(s, 2, 'b_ice', 1);
  put(s, 3, 'b_ice', 2);
  const originalUnits = s.cells[3].units.slice();
  s.selected = 0;
  const merged = R.mergeCell(s, 0);
  ok(merged.cell === 3 && !s.cells[0] && s.selected === null, 'merge result joins the fullest partial matching stack and clears selection');
  ok(originalUnits.every((unit, i) => s.cells[3].units[i] === unit) && s.cells[3].units.length === 3 && s.cells[1].units.length === 3, 'merge preserves existing units and skips full stacks');
  s.cells[2] = null;
  put(s, 4, 'w_bow', 3);
  s.selected = 4;
  ok(R.mergeCell(s, 4).cell === 4 && s.cells[4].id === 'b_ice' && s.cells[4].units.length === 1 && s.selected === null,
    'merge result stays in the source cell when matching stacks are full and clears selection');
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
  s.cells[1] = { kind: 'hero', heroId: 'h_hawkeye', uid: 999, cd: 0, silence: 0, attacks: 0, equips: [] };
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
  ok(R.recipeStatus(s, 'h_hawkeye').ok, 'recipe ok');
  ok(!R.recipeStatus(s, 'h_bloodblade').ok, 'recipe missing');
  const r = R.craftHero(s, 'h_hawkeye');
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
      && qualities.includes('purple'),
    'legendary rarity and recipe: ' + def.name);
  }
}
// 新英雄从局外等级解锁技能，重复合成保留英雄并触发专属选择。
{
  const s = R.createGame({ seed: 5, heroLevel: 12 });
  s.waveQueue = [];
  const id = 'h_bloodblade';
  const supply = () => Object.keys(R.HERO[id].recipe).forEach((ingredient, n) => put(s, n + 1, ingredient, 1));
  supply();
  const created = R.craftHero(s, id);
  R.moveCell(s, created.cell, 0);
  const original = s.cells[0];
  original.mana = 35;
  original.bloodStacks = 9;
  original.equips.push(R.makeLowEquip(s, 'e_bow'));
  for (let stars = 2; stars <= 5; stars++) {
    supply();
    ok(R.craftHero(s, id).stars === stars && s.status === 'herobuff', 'each promotion opens a hero choice');
    ok(s.buffChoices.length === 3 && new Set(s.buffChoices.map(card => card.id)).size === 3, 'three unique eligible hero cards');
    R.chooseHeroCard(s, s.buffChoices[0].id);
  }
  ok(s.cells[0] === original && original.level === 12 && original.mana === 35 && original.bloodStacks === 9
    && original.equips.length === 1 && original.cards.length === 4, 'promotions preserve identity, skill progress, mana and equipment');
  supply();
  ok(!R.craftHero(s, id).ok && R.countMinions(s).o_mount === 1 && R.population(s) === 4, 'max stars do not consume materials');
  ok(R.heroLevelFromPoints(100) === 6 && !R.recipeStatus(s, 'h_forge').ok && C.heroes.length === 12, 'old roster is absent and meta levels unlock ultimates');
}

// All 12 heroes execute their skills through real combat updates.
{
  function fighter(s, heroId, cell, level = 12, stars = 3) {
    const hero = { kind: 'hero', heroId, uid: R.uid(s), cd: 0, silence: 0, attacks: 0, equips: [], mana: 0, level, stars };
    s.cells[cell] = hero;
    return hero;
  }
  function fixture(id, level = 12) {
    const s = fresh();
    s.waveQueue = [];
    s.rng = () => 0.8;
    const unit = fighter(s, id, 0, level);
    const at = R.PATH.segs[0].len - 55;
    const m = R.spawnMonster(s, { type: 'normal', hp: 1000000, wave: 1 });
    Object.assign(m, R.pathPos(at), { dist: at, speedMul: 0 });
    return { s, unit, m };
  }
  for (const def of C.heroes) {
    const { s, unit, m } = fixture(def.id);
    const other = fighter(s, 'h_bloodblade', 1);
    R.update(s, 0.05);
    ok(unit.attacks === 1 && m.hp < m.maxHp, def.name + ' attacks through normal update');
    unit.mana = def.ultimate.manaCost;
    unit.cd = 999;
    other.mana = 0;
    R.update(s, 0.05);
    ok(unit.casts === 1 && unit.mana < def.ultimate.manaCost, def.name + ' automatically casts at full mana');
    if (def.kind === 'starprayer') ok(other.mana === 39, 'starprayer restores 30 mana, amplified to 39 by its adjacency bonus');
  }
  const locked = fixture('h_bloodblade', 1);
  locked.unit.mana = R.HERO.h_bloodblade.ultimate.manaCost;
  R.update(locked.s, 0.05);
  ok(!locked.unit.casts, 'ultimate stays locked before Lv6');
  locked.unit.mana = 0;
  locked.unit.cd = 0;
  locked.m.hp = 1;
  R.update(locked.s, 0.05);
  ok(locked.unit.bloodStacks === 1 && locked.unit.mana === C.heroMana.onAttack && !locked.unit.casts,
    'bloodblade charges mana on an attack before the ultimate is unlocked');

  const charged = fixture('h_bloodblade', 6);
  const reachableDist = charged.m.dist;
  charged.unit.cd = 999;
  charged.unit.mana = R.HERO.h_bloodblade.ultimate.manaCost;
  charged.m.dist = R.PATH.total / 2;
  R.update(charged.s, 0.05);
  ok(!charged.unit.casts && charged.unit.mana === R.HERO.h_bloodblade.ultimate.manaCost, 'full mana is held while no eligible target is in range');
  charged.m.dist = reachableDist;
  R.update(charged.s, 0.05);
  ok(charged.unit.casts === 1 && charged.unit.mana === 0, 'an eligible target entering range automatically triggers the charged ultimate');

  const berserk = fixture('h_berserker');
  berserk.unit.mana = R.HERO.h_berserker.ultimate.manaCost;
  for (let i = 1; i < Math.ceil(C.waves.monsterCap * 0.7); i++) {
    R.spawnMonster(berserk.s, { type: 'normal', hp: 1000000, wave: 1 });
  }
  R.update(berserk.s, 0.05);
  ok(berserk.unit.frenzyUntil > 0 && berserk.unit.lastStandUntil > 0 && berserk.unit.mana === 0
    && berserk.m.stunUntil > 0, 'berserker triggers threshold buff and stun and cannot gain mana during frenzy');

  const frost = fixture('h_frostsong');
  frost.unit.mana = R.HERO.h_frostsong.ultimate.manaCost;
  frost.unit.cd = 999;
  R.update(frost.s, 0.05);
  run(frost.s, 3.01);
  ok(frost.m.hp < frost.m.maxHp && frost.m.chill === 1 && frost.m.frozenUntil > frost.s.time, 'frost field ticks six times and freezes after five stacks');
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
  s.cells[7] = { kind: 'hero', heroId: 'h_void', uid: 5000, cd: 0, silence: 0, attacks: 0, equips: [] };
  run(s, 3);
  ok(s.status === 'buff' && s.buffChoices.length === 3
    && s.buffChoices.every(card => card.tier === 3 && R.GENERAL_CARDS.includes(card)), 'boss kill offers three current tier-3 cards');
  const firstBossOffer = s.buffChoices.slice();
  ok(R.refreshLevelReward(s) && s.buffChoices.every(card => card.tier === 3 && !firstBossOffer.includes(card)), 'boss refresh stays in tier 3');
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
// 自动登场的精英与独立倒计时
{
  const s = fresh(6); s.cells.fill(null);
  R.startWave(s, 5);
  ok(!s.elite, 'no elite on wave 5');
  s.waveQueue = [];
  s.waveTimer = C.waves.interval - 0.05;
  R.update(s, 0.05);
  ok(s.wave === 6 && s.elite?.timer === 30 && s.monsters.filter(m => m.type === 'elite').length === 1,
    'wave 6 transition spawns one elite and starts its 30-second timer immediately');
  s.waveQueue = [];
  run(s, 20);
  ok(s.wave === 7 && s.elite?.timer > 9 && s.elite.timer <= 10.001, 'normal waves keep advancing during the elite timer');
  run(s, 10.05);
  ok(!s.elite && !s.monsters.some((m) => m.type === 'elite'), 'elite disappears after time');
  ok(s.status === 'playing' && R.bagCount(s) === 0, 'elite escape gives no loot and does not end combat');
}
// 掉落按精英登场时的波次结算
{
  for (const [wave, rolls] of [[6, [0.59, 0.60, 0.90]], [16, [0.44, 0.45, 0.85]], [26, [0.29, 0.30, 0.75]]]) {
    for (const [i, roll] of rolls.entries()) {
      const s = fresh(6);
      R.startWave(s, wave);
      const elite = s.monsters.find(m => m.uid === s.elite?.uid);
      ok(elite?.wave === wave && s.elite.timer === 30, 'automatic elite at wave ' + wave);
      R.startWave(s, wave + 1);
      s.rng = () => roll;
      R.killMonster(s, elite);
      ok(s.elite === null && R.bagCount(s) === i + 1 && s.bag.filter(Boolean).every(item => item.tier === 'low'),
        'wave ' + wave + ' roll ' + roll + ' drops ' + (i + 1) + ' material items');
    }
  }
}
// 背包满丢弃 & 合成 & 装备
{
  const s = fresh(8); s.cells.fill(null);
  for (let i = 0; i < 10; i++) ok(R.addEquipment(s, R.makeLowEquip(s, 'e_bow')), 'bag add ' + i);
  ok(!R.addEquipment(s, R.makeLowEquip(s, 'e_bow')) && R.bagCount(s) === 10, 'full bag discards');
  const m = R.mergeBag(s, 0, 1);
  ok(m.ok && R.itemName(s.bag[1]) === '鹰眼长弓' && R.bagCount(s) === 9, 'two bows produce the fixed recipe and free one slot');
  ok(R.addEquipment(s, R.makeLowEquip(s, 'e_scope')), 'freed slot usable');
  ok(!R.mergeBag(s, 1, 2).ok, 'high cannot merge');
  s.cells[0] = { kind: 'hero', heroId: 'h_hawkeye', uid: 7000, cd: 0, silence: 0, attacks: 0, equips: [] };
  put(s, 1, 'w_bow', 1);
  ok(!R.equipFromBag(s, 1, 1).ok, 'cannot equip minion');
  ok(R.equipFromBag(s, 1, 0).ok && s.cells[0].equips.length === 1, 'equip hero');
  ok(R.equipFromBag(s, 2, 0).ok && s.cells[0].equips.length === 2, 'equip second');
  const st = R.unitStats(s, { cell: 0, unit: s.cells[0], def: R.HERO.h_hawkeye, hero: true });
  ok(st.range === 4 && Math.abs(st.critChance - 0.15) < 1e-9, 'range recipe gives half a tile to a ranged hero and inherits bow crit');
  const hero = s.cells[0];
  ok(R.equipFromBag(s, 3, 0).merged && hero.equips.length === 2 && s.bag[3] === null
    && R.itemName(hero.equips[1]) === '鹰眼长弓', 'equipped material merges in place even when both slots are full');
  ok(!R.equipFromBag(s, 4, 0).ok && hero.equips.length === 2 && !!s.bag[4], 'two finished items still fill both slots');
}
// 装备名称跟随图标，出售只移除选中的装备并结算一次。
{
  const s = fresh();
  s.bag[0] = R.makeLowEquip(s, 'e_bow');
  const ring = { uid: s.nextUid++, tier: 'high', parts: ['e_energy', 'e_scope'] };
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
  ok(R.sellEquipment(s, 0).gold === 200 && s.bag[0] === shield && R.bagCount(s) === 1 && s.gold === gold + 300, 'selling finished equipment pays double and shifts the next item forward');
}
// 基础倍率只放大初始属性，整体倍率在固定加成之后结算。
{
  const s = fresh();
  s.cells.fill(null);
  s.cells[0] = { kind: 'hero', heroId: 'h_hawkeye', equips: [R.makeLowEquip(s, 'e_bow')] };
  s.buffs.atk = 1;
  s.buffs.aspd = 1;
  const entry = R.allUnits(s)[0];
  const equipment = R.EQUIP.e_bow;
  const original = equipment.stat;
  equipment.stat = { ...original, atk: 8, baseAtkBonus: 0.20, atkBonus: 0.10, baseAspdBonus: 0.20, aspdFlat: 0.25, aspd: 0.08 };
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
  ok(Math.abs(featherStats.aspd - 1.25 * 1.05 * 1.12) < 1e-9, 'spear boosts base speed before the global speed buff');
}
// 第 30 波胜利
{
  const s = fresh(9); s.cells.fill(null);
  s.monsters = []; R.startWave(s, 30);
  s.cells[7] = { kind: 'hero', heroId: 'h_void', uid: 8000, cd: 0, silence: 0, attacks: 0, equips: [] };
  s.monsters[0].hp = 1;
  run(s, 3);
  ok(s.status === 'victory', 'wave 30 boss killed, no others -> victory, got ' + s.status);
  const s2 = fresh(9); s2.cells.fill(null);
  s2.monsters = []; R.startWave(s2, 30);
  const survivor = R.spawnMonster(s2, { type: 'normal', hp: 1e9, wave: 29 });
  survivor.dist = R.PATH.total / 2;
  survivor.speedMul = 0;
  s2.cells[7] = { kind: 'hero', heroId: 'h_void', uid: 8000, cd: 0, silence: 0, attacks: 0, equips: [] };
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
function hero(s, i) { s.cells[i] = { kind: 'hero', heroId: 'h_void', uid: s.nextUid++, cd: 0, silence: 0, attacks: 0, equips: [] }; }
function killOne(s, type) {
  // 用强力英雄击杀一只指定类型的怪物
  const m = R.spawnMonster(s, { type, hp: 1, wave: s.wave });
  if (type === 'elite') s.elite = { uid: m.uid, timer: 20, total: 20 };
  const p0 = R.pathPos(0); m.x = p0.x; m.y = p0.y;
  hero(s, 12);
  for (let t = 0; t < 3 && m.alive; t += 0.05) R.update(s, 0.05);
  return !m.alive;
}
// 小怪击杀计入进度，进度跨波保留
{
  const s = fresh(21); s.cells.fill(null); s.monsters = []; s.waveQueue = [];
  ok(s.killRewardGoal === 30 && s.killRewardProgress === 0, 'first reward starts at 0 / 30');
  for (const t of ['normal', 'fast', 'tank', 'silencer']) {
    const before = s.killRewardProgress; const killed = killOne(s, t);
    ok(killed && s.killRewardProgress === before + 1, t + ' counts as one kill');
  }
  ok(s.pendingKillRewards === 0 && s.status === 'playing', 'four kills do not unlock a reward');
  R.recordRewardKills(s, 25);
  R.startWave(s, 2);
  ok(s.killRewardProgress === 29 && s.pendingKillRewards === 0, '29 / 30 carries across waves without granting a card');
  s.waveQueue = [];
  ok(killOne(s, 'normal') && s.killRewardGoal === 100 && s.killRewardProgress === 0 && s.pendingKillRewards === 1,
    'the 30th small monster grants the first reward and sets the next goal to 100');
  R.recordRewardKills(s, 99);
  ok(s.killRewardProgress === 99 && s.pendingKillRewards === 1, '99 / 100 does not grant the next reward');
  ok(killOne(s, 'normal') && s.killRewardProgress === 0 && s.pendingKillRewards === 2, 'the next 100th small monster grants another reward');
}
// Boss 和精英不计入击杀奖励
{
  const s = fresh(22); s.cells.fill(null); s.monsters = []; R.startWave(s, 5); s.waveQueue = []; s.monsters = [];
  ok(killOne(s, 'elite') && s.killRewardProgress === 0, 'elite does not count toward kill rewards');
  const s2 = fresh(23); s2.cells.fill(null); s2.monsters = []; R.startWave(s2, 10);
  s2.cells[7] = { kind: 'hero', heroId: 'h_void', uid: 1, cd: 0, silence: 0, attacks: 0, equips: [] };
  s2.monsters[0].hp = 1;
  run(s2, 3);
  ok(s2.status === 'buff' && s2.killRewardProgress === 0 && s2.pendingKillRewards === 0, 'Boss starts its own reward without advancing kill progress');
}
// 升级触发 3 选 1，选择不推进波次
{
  const s = fresh(24); s.cells.fill(null); s.monsters = []; s.waveQueue = [];
  R.recordRewardKills(s, 30 + 1);
  ok(s.killRewardGoal === 100 && s.killRewardProgress === 1 && s.pendingKillRewards === 1, 'overflow kept ' + s.killRewardGoal + '/' + s.killRewardProgress);
  ok(s.status === 'playing', 'level up leaves combat running');
  const w = s.wave;
  const beforeClaim = s.time;
  R.update(s, 0.05);
  ok(s.status === 'playing' && s.time > beforeClaim && s.buffChoices.length === 0, 'banked reward leaves combat running and choices undrawn');
  ok(!R.chooseKillReward(s, 'atk').ok && !R.refreshLevelReward(s), 'banked reward blocks choosing or refreshing until opened');
  ok(R.openKillReward(s) && s.status === 'killbuff' && s.buffChoices.length === 3, 'opening the reward reveals three options');
  const offered = s.buffChoices.map(b => b.id);
  ok(R.refreshLevelReward(s) && s.buffChoices.length === 3 && s.buffChoices.every(b => !offered.includes(b.id)), 'free refresh offers three different options');
  ok(!R.refreshLevelReward(s) && !R.openKillReward(s), 'each offer can refresh only once or be opened once');
  ok(new Set(s.buffChoices.map((b) => b.id)).size === 3, 'choices distinct');
  const t0 = s.time, wt = s.waveTimer;
  R.update(s, 0.05);
  ok(s.time === t0 && s.waveTimer === wt, 'combat and wave timer paused during level choice');
  ok(!R.summon(s, 'w_bow').ok, 'cannot summon during level choice');
  const id = s.buffChoices.find((b) => b.id !== 'randequip').id;
  ok(R.chooseKillReward(s, id).ok, 'choose level buff');
  ok(s.wave === w && s.status === 'playing' && s.buffs[id] === 1, 'level choice does not advance wave, wave=' + s.wave);
  ok(!R.openKillReward(s), 'cannot open with no banked rewards');
  ok(!R.chooseBuff(s, id).ok, 'boss chooser rejects when not boss choice');
  // 升级选择函数不能被 Boss 选择误用
  s.status = 'buff'; s.buffChoices = C.buffs.slice(0, 3);
  ok(!R.chooseKillReward(s, s.buffChoices[0].id).ok, 'level chooser rejects boss choice');
}
// 连续升级排队
{
  const s = fresh(25); s.cells.fill(null); s.monsters = []; s.waveQueue = [];
  R.recordRewardKills(s, 30 + 100 + 3);
  ok(s.killRewardGoal === 100 && s.killRewardProgress === 3 && s.pendingKillRewards === 2, 'double level ' + s.killRewardGoal + '/' + s.killRewardProgress + '/' + s.pendingKillRewards);
  const w = s.wave;
  R.update(s, 0.05);
  ok(s.status === 'playing' && s.pendingKillRewards === 2, 'both rewards remain banked without interrupting combat');
  R.openKillReward(s);
  R.chooseKillReward(s, s.buffChoices[0].id);
  ok(s.status === 'playing' && s.pendingKillRewards === 1 && s.buffChoices.length === 0, 'second reward stays banked after first choice');
  R.openKillReward(s);
  ok(s.levelRewardRefreshes === 1, 'each queued reward has its own refresh');
  R.chooseKillReward(s, s.buffChoices[0].id);
  ok(s.status === 'playing' && s.wave === w, 'queue done, still same wave');
}
// 随机装备
{
  ok(C.buffs.some((b) => b.id === 'randequip') && C.buffs.length === 10, 'randequip in shared pool');
  let seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const s = fresh(seed); s.cells.fill(null);
    s.status = 'killbuff'; s.buffChoices = [C.buffs.find((b) => b.id === 'randequip')];
    R.chooseKillReward(s, 'randequip');
    const it = s.bag.find(Boolean);
    ok(it && it.tier === 'low', 'randequip -> low equip in bag seed ' + seed);
    seen.add(it.base);
    ok(s.buffs.randequip === 1, 'randequip counted');
  }
  ok(seen.size === 6, 'all 6 low equips reachable ' + seen.size);
  // 可再次抽到
  const s = fresh(26); s.cells.fill(null);
  for (let k = 0; k < 2; k++) { s.status = 'killbuff'; s.buffChoices = [C.buffs.find((b) => b.id === 'randequip')]; R.chooseKillReward(s, 'randequip'); }
  ok(R.bagCount(s) === 2 && s.buffs.randequip === 2, 'randequip repeatable');
  // 背包满丢弃
  const s2 = fresh(27); s2.cells.fill(null);
  for (let i = 0; i < 10; i++) R.addEquipment(s2, R.makeLowEquip(s2, 'e_bow'));
  s2.events.length = 0;
  s2.status = 'killbuff'; s2.buffChoices = [C.buffs.find((b) => b.id === 'randequip')];
  R.chooseKillReward(s2, 'randequip');
  ok(R.bagCount(s2) === 10 && s2.events.some((e) => e.type === 'toast' && /丢弃/.test(e.text)), 'full bag discards with notice');
  // Boss 的三阶卡池包含成品装备奖励。
  let bossSaw = false;
  for (let seed = 1; seed <= 80 && !bossSaw; seed++) {
    const b = fresh(seed); b.cells.fill(null); b.monsters = []; R.startWave(b, 10);
    b.cells[7] = { kind: 'hero', heroId: 'h_void', uid: 1, cd: 0, silence: 0, attacks: 0, equips: [] };
    b.monsters[0].hp = 1; run(b, 3);
    if (b.buffChoices.some((x) => x.id === 'finished_equip')) bossSaw = true;
  }
  ok(bossSaw, 'boss choices can include a finished equipment card');
  let lvlSaw = false;
  for (let seed = 1; seed <= 80 && !lvlSaw; seed++) {
    const b = fresh(seed); b.cells.fill(null); b.monsters = []; b.waveQueue = [];
    R.recordRewardKills(b, 30); R.update(b, 0.05); R.openKillReward(b);
    if (b.buffChoices.some((x) => x.id === 'randequip')) lvlSaw = true;
  }
  ok(lvlSaw, 'level choices can include randequip');
}
// Boss 选择后仍进入下一波；Boss 选择期间攒下的升级在之后显示
{
  const s = fresh(28); s.cells.fill(null); s.monsters = []; R.startWave(s, 20);
  s.cells[7] = { kind: 'hero', heroId: 'h_void', uid: 1, cd: 0, silence: 0, attacks: 0, equips: [] };
  s.monsters[0].hp = 1; run(s, 3);
  ok(s.status === 'buff' && s.buffSource === 'boss', 'boss choice');
  R.recordRewardKills(s, 30); // 模拟 Boss 选择期间（此前）攒下的升级
  R.update(s, 0.05);
  ok(s.status === 'buff', 'level choice does not interrupt boss choice');
  ok(!R.openKillReward(s), 'cannot claim a banked reward over the boss reward');
  R.chooseBuff(s, s.buffChoices.find((b) => b.id !== 'randequip').id);
  ok(s.wave === 21, 'boss choice -> next wave ' + s.wave);
  ok(s.status === 'playing' && s.pendingKillRewards === 1, 'banked reward survives boss choice ' + s.status);
  R.openKillReward(s);
  R.chooseKillReward(s, s.buffChoices[0].id);
  ok(s.wave === 21 && s.status === 'playing', 'level choice after boss keeps wave 21');
}
// 第 30 波 Boss 后不选 buff；结束状态不弹升级
{
  const s = fresh(29); s.cells.fill(null); s.monsters = []; R.startWave(s, 30);
  s.cells[7] = { kind: 'hero', heroId: 'h_void', uid: 1, cd: 0, silence: 0, attacks: 0, equips: [] };
  s.monsters[0].hp = 1;
  s.killRewardProgress = 30 - 1; // 若 Boss 给经验会升级，这里验证不会
  run(s, 3);
  ok(s.status === 'victory', 'wave 30 boss -> victory, no buff, no xp ' + s.status);
  // 第 30 波 Boss 已死，残余小怪被击杀时升级，同时达成胜利：不弹升级
  const s2 = fresh(30); s2.cells.fill(null); s2.monsters = []; R.startWave(s2, 30);
  s2.cells[7] = { kind: 'hero', heroId: 'h_void', uid: 1, cd: 0, silence: 0, attacks: 0, equips: [] };
  s2.monsters[0].hp = 1; run(s2, 3);
  // 手动标记 boss 已死但还有怪的情形
  const s3 = fresh(31); s3.cells.fill(null); s3.monsters = []; R.startWave(s3, 30);
  s3.bossKilled = true; s3.boss = null; s3.monsters = [];
  const m = R.spawnMonster(s3, { type: 'normal', hp: 1, wave: 29 });
  const p0 = R.pathPos(0); m.x = p0.x; m.y = p0.y;
  s3.killRewardProgress = 30 - 1;
  hero(s3, 12);
  run(s3, 3);
  ok(s3.killRewardGoal === 100, 'last small monster reached the reward threshold');
  ok(s3.status === 'victory' && s3.pendingKillRewards === 0, 'victory wins over level choice ' + s3.status);
  // 失败时清掉待选升级
  const s4 = fresh(32); s4.cells.fill(null); s4.monsters = []; s4.waveQueue = [];
  R.recordRewardKills(s4, 30);
  for (let i = 0; i < 51; i++) R.spawnMonster(s4, { type: 'normal', hp: 1e9, wave: 1 });
  R.update(s4, 0.05);
  ok(s4.status === 'defeat' && s4.pendingKillRewards === 0, 'defeat cancels pending level choice ' + s4.status);
  // 已在升级选择中时失败（如 Boss 倒计时在选择之外不会发生）；选择后若胜利则不再弹下一个
  const s5 = fresh(33); s5.cells.fill(null); s5.monsters = []; R.startWave(s5, 30);
  s5.bossKilled = true; s5.boss = null; s5.monsters = [];
  s5.status = 'killbuff'; s5.pendingKillRewards = 1; s5.buffChoices = C.buffs.slice(0, 3);
  R.chooseKillReward(s5, s5.buffChoices[0].id);
  ok(s5.status === 'victory' && s5.pendingKillRewards === 0, 'choosing level buff that leads to victory does not show next ' + s5.status);
}

console.log('pass', pass, 'fail', fail);
process.exit(fail ? 1 : 0);
