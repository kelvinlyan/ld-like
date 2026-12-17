const assert = require('node:assert/strict');
const R = require('./compiled/Logic');
const { EQUIPMENT_RECIPES } = require('./compiled/EquipmentRecipes');

const near = (actual, expected) => assert(Math.abs(actual - expected) < 1e-7, actual + ' differs from ' + expected);
const fresh = () => {
  const s = R.createGame({ seed: 9, heroLevel: 12, minionLevel: 12 });
  s.waveQueue = [];
  s.barPaused = true;
  s.rng = () => 0;
  return s;
};
function hero(s, id = 'h_bloodblade', cell = 0, cards = [], equips = []) {
  const unit = { kind: 'hero', heroId: id, uid: R.uid(s), level: 12, stars: 1, mana: 0, silence: 0, cd: 999, attacks: 0, cards, equips };
  s.cells[cell] = unit;
  return { cell, def: R.HERO[id], unit, hero: true };
}
function enemy(s, dx = 30, dy = 0, hp = 1000, cell = 0) {
  const center = R.cellCenter(cell);
  const m = R.spawnMonster(s, { type: 'normal', hp, wave: s.wave, speedMul: 0 });
  Object.assign(m, { x: center.x + dx, y: center.y + dy, dist: R.PATH.segs[0].len - 55 });
  return m;
}
const hit = (s, e, m) => R.attack(s, e, R.unitStats(s, e), m);

{
  const s = fresh();
  for (const id of ['o_mount', 'p_cross', 'p_frost', 'b_ice']) R.placeMinion(s, id);
  const ranking = () => R.heroRecipeOrder(s).map(row => ({ ...row, id: R.CONFIG.heroes[row.index].id }));
  let rows = ranking();
  assert.equal(rows[0].id, 'h_berserker');
  assert(rows[0].status.ok);
  assert(rows.findIndex(row => row.id === 'h_bloodblade') < rows.findIndex(row => row.id === 'h_frostsong'),
    'among recipes missing one unit, an owned epic material outranks an owned rare material');
  s.cells.fill(null);
  for (const id of ['o_mount', 'b_ice']) R.placeMinion(s, id);
  rows = ranking();
  assert(rows.findIndex(row => row.id === 'h_bloodblade') < rows.findIndex(row => row.id === 'h_hawkeye'),
    'the same quality tie-break applies to recipes missing two units');
  const berserker = hero(s, 'h_berserker', 1);
  berserker.unit.stars = R.CONFIG.heroGrowth.maxStars;
  R.placeMinion(s, 'p_frost');
  assert.equal(ranking().at(-1).id, 'h_berserker', 'max-star recipe is moved behind actionable recipes');
}
{
  const s = fresh();
  s.bag[0] = R.makeLowEquip(s, 'e_stone');
  s.bag[1] = R.makeLowEquip(s, 'e_bow');
  let order = R.equipmentRecipeOrder(s);
  assert.equal(EQUIPMENT_RECIPES[order[0].index].name, '贯星弓');
  assert.equal(order[0].missing, 0);
  assert.deepEqual(order.find(row => row.index === 0).ready, [true, false], 'same-material recipe requires two copies');
  hero(s, 'h_bloodblade', 0, [], [R.makeLowEquip(s, 'e_stone')]);
  assert.equal(R.equipmentRecipeOrder(s).find(row => row.index === 0).missing, 1, 'an equipped material does not count');
  s.bag[2] = R.makeLowEquip(s, 'e_stone');
  order = R.equipmentRecipeOrder(s);
  assert.equal(order[0].index, 0);
  assert.equal(order[0].missing, 0);
}

assert.equal(R.GENERAL_CARDS.length, 20);
assert.equal(R.HERO_CARDS.length, 21);
assert.equal(new Set([...R.GENERAL_CARDS, ...R.HERO_CARDS].map(c => c.id)).size, 41);
for (const card of R.GENERAL_CARDS) {
  const s = fresh();
  s.bag[0] = R.makeLowEquip(s, 'e_bow');
  R.applyBuff(s, card.id);
  assert.equal(s.buffs[card.id], 1, card.id);
  assert(s.cells.filter(Boolean).every(e => e.kind === 'minion'), card.id + ' cannot create a hero');
}
{
  const s = fresh();
  for (const [roll, tier] of [[0, 1], [0.649, 1], [0.65, 2], [0.899, 2], [0.90, 3], [0.999, 3]]) {
    const random = [roll, 0, 0, 0];
    s.rng = () => random.shift() ?? 0;
    const choices = R.rollBuffChoices(s);
    assert.equal(new Set(choices.map(card => card.id)).size, 3);
    assert(choices.every(card => card.tier === tier), 'the first roll picks the tier for all three cards');
  }
  for (const card of R.GENERAL_CARDS.filter(card => card.oncePerRun)) {
    assert(R.applyBuff(s, card.id));
    assert(!R.applyBuff(s, card.id), 'a claimed one-time card cannot be applied again');
    assert.equal(s.buffs[card.id], 1);
  }
  assert(R.applyBuff(s, 'randequip') && R.applyBuff(s, 'randequip'));
  assert.equal(s.buffs.randequip, 2);
  s.rng = () => 0.99;
  const high = R.rollBuffChoices(s);
  assert(high.every(card => card.tier === 3 && !card.oncePerRun));
  const refreshed = R.rollBuffChoices(s, high.map(card => card.id));
  assert.equal(refreshed.length, 3);
  assert(refreshed.every(card => card.tier === 2), 'a tier short of three eligible cards is skipped without mixing');
}
{
  const s = fresh();
  const a = hero(s, 'h_bloodblade', 0);
  const b = hero(s, 'h_wardrum', 1);
  const promote = entry => {
    for (const id of Object.keys(entry.def.recipe)) R.placeMinion(s, id);
    const random = [0.7, 0, 0, 0];
    s.rng = () => random.shift() ?? 0;
    assert(R.craftHero(s, entry.def.id).upgraded);
    assert(s.buffChoices.every(card => card.tier === 2));
  };
  promote(a);
  assert(R.chooseHeroCard(s, 'hero_crit4').ok);
  promote(a);
  assert(!s.buffChoices.some(card => card.id === 'hero_crit4'));
  R.chooseHeroCard(s, s.buffChoices[0].id);
  promote(b);
  assert(s.buffChoices.some(card => card.id === 'hero_crit4'));
  assert(R.chooseHeroCard(s, 'hero_crit4').ok);
}
{
  const s = fresh();
  R.applyBuff(s, 'rare_minion');
  R.applyBuff(s, 'rare_minion_roll');
  assert.equal(R.population(s), 1, 'the 0–2 draw can award zero units');
  s.rng = () => 0.99;
  R.applyBuff(s, 'rare_minion_roll');
  R.applyBuff(s, 'epic_minion');
  R.applyBuff(s, 'epic_minion_roll');
  const rarityCount = quality => R.allUnits(s).filter(entry => !entry.hero && entry.def.quality === quality).length;
  assert.equal(rarityCount('blue'), 3);
  assert.equal(rarityCount('purple'), 3);
  assert.equal(s.stats.heroes, 0);
  R.applyBuff(s, 'free_summons');
  assert.equal(s.gold, 0);
  assert(R.summon(s, 'w_bow').ok);
  assert.equal(s.freeSummons, 7);
  R.applyBuff(s, 'equip_period');
  R.applyBuff(s, 'minion_period');
  R.startWave(s, 4);
  assert.equal(rarityCount('green'), 1);
  R.startWave(s, 6);
  assert.equal(R.bagCount(s), 1);
}
{
  const s = fresh();
  for (let i = 0; i < R.popCap(s); i++) R.placeMinion(s, 'w_bow');
  R.applyBuff(s, 'epic_minion');
  assert.equal(s.reinforcementQueue.length, 1, 'reinforcement waits when population is full');
  R.sellMinion(s, 0);
  R.update(s, 0.05);
  assert.equal(s.reinforcementQueue.length, 0);
  assert(R.allUnits(s).some(entry => !entry.hero && entry.def.quality === 'purple'));
}
{
  const s = fresh();
  s.rng = () => 0.8;
  const e = hero(s, 'h_hawkeye', 0, ['hero_mana_clock', 'hero_first_hit', 'hero_heal_cut', 'hero_attack']);
  const target = enemy(s);
  hit(s, e, target);
  assert.equal(e.unit.mana, 0);
  assert.equal(target.healReduction, 0.5);
  near(target.hp, 1000 - 80 * 1.1 * 1.4 * 1.2);
  R.update(s, 0.1);
  assert.equal(e.unit.mana, 0);
  for (let i = 0; i < 9; i++) R.update(s, 0.1);
  near(e.unit.mana, R.heroManaCost(e.unit) * 0.1);
}
{
  const s = fresh();
  const e = hero(s, 'h_hawkeye', 0, ['hero_execute', 'hero_kill_speed', 'hero_kill_rush', 'hero_wave_ult', 'hero_team_attack']);
  const target = enemy(s, 20, 0, 2000);
  target.hp = 150;
  hit(s, e, target);
  assert(!target.alive && e.unit.killSpeed > 0 && e.unit.rushUntil > s.time);
  e.unit.teamHits = 9;
  hit(s, e, enemy(s));
  assert.equal(s.teamWaveAttack, 0.02);
  const mana = e.unit.mana;
  R.startWave(s, 2);
  assert.equal(s.teamWaveAttack, 0);
  assert(e.unit.freeWaveCast);
  R.update(s, 0.05);
  assert.equal(e.unit.casts, 1);
  assert.equal(e.unit.mana, mana);
}
for (const [index, recipe] of EQUIPMENT_RECIPES.entries()) {
  const s = fresh();
  s.bag[1] = R.makeLowEquip(s, R.CONFIG.equipment[recipe.materials[0]].id);
  s.bag[0] = R.makeLowEquip(s, R.CONFIG.equipment[recipe.materials[1]].id);
  const before = s.bag.slice(), uid = s.nextUid;
  const rng = s.rng;
  s.rng = () => { throw Error('recipe preview must not reroll'); };
  assert.equal(R.itemName(R.previewEquipmentMerge(s.bag[0], s.bag[1])), recipe.name);
  assert.deepEqual(s.bag, before);
  assert.equal(s.nextUid, uid);
  s.rng = rng;
  const { item } = R.mergeBag(s, 0, 1);
  assert(item && item.tier === 'high');
  if (!recipe.random) assert.equal(R.itemName(item), recipe.name, String(index));
  else assert.notEqual(R.itemName(item), recipe.name);
  assert.equal(R.bagCount(s), 1);
}
{
  const s = fresh();
  const item = R.makeFinishedEquip(s, 0);
  const e = hero(s, 'h_hawkeye', 0, [], [item, R.makeFinishedEquip(s, 18)]);
  near(R.heroManaCost(e.unit), (115 - 10) * 0.9);
  hit(s, e, enemy(s, 10, 0, 1));
  near(item.bloodBonus, 0.005);
  assert(!R.unequip(s, 0, 0).ok);
  assert.equal(e.unit.equips[0], item);
  assert.equal(R.bagCount(s), 0);
  near(item.bloodBonus, 0.005);
}
{
  const s = fresh();
  const e = hero(s, 'h_bloodblade', 0, [], [R.makeFinishedEquip(s, 4), R.makeFinishedEquip(s, 6)]);
  hero(s, 'h_wardrum', 6, [], [R.makeFinishedEquip(s, 17), R.makeFinishedEquip(s, 17)]);
  near(R.unitStats(s, e).atk, 135 * (1 + 0.05 + 0.4 + 0.1));
  e.unit.mana = R.heroManaCost(e.unit);
  enemy(s, 20, 0, 100000);
  R.update(s, 0.05);
  assert.equal(e.unit.casts, 2);
  assert.equal(e.unit.mana, 0);
  near(R.unitStats(s, e).aspd, (1 / 1.1) * 1.70 * 1.05);
}
{
  const s = fresh();
  const e = hero(s, 'h_hawkeye', 0, [], [R.makeFinishedEquip(s, 20)]);
  R.silenceRandom(s, 1, 2);
  assert.equal(e.unit.silence, 0);
  R.silenceRandom(s, 1, 2);
  near(e.unit.silence, 1.2);
}
for (const def of R.CONFIG.minions) {
  const s = fresh();
  const cell = R.placeMinion(s, def.id).cell;
  const e = R.allUnits(s)[0];
  assert.equal(e.cell, cell);
  assert.equal(e.unit.level, 12);
  const main = enemy(s), secondary = enemy(s, 43);
  main.slowT = 0.5;
  const gold = s.gold;
  if (def.id === 'p_cross') e.unit.attacks = 2;
  hit(s, e, main);
  assert(main.hp < main.maxHp, def.id);
  if (def.id === 'w_axe') near(s.gold - gold, 10);
  if (def.id === 'b_ice') assert.equal(main.slow, 0.30);
  if (def.id === 'b_hammer') near(main.stunUntil, 0.75);
  if (def.id === 'p_frost' || def.id === 'o_star') assert(s.heroEffects.length === 1, def.id);
  if (def.id === 'o_mount') assert.equal(main.armorBreak, 20);
  if (def.id === 'o_wind') assert.equal(e.unit.rageUntil, 3);
  if (['w_fire','b_thunder','p_blast','p_frost','p_cross','o_wind','o_mount','o_star'].includes(def.id)) {
    assert(secondary.hp < secondary.maxHp, def.id + ' damages additional target');
  }
}
console.log('Combat card, recipe, hero and minion integration checks passed');
