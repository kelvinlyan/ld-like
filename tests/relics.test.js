const assert = require('node:assert/strict');
const R = require('./compiled/Logic');
const { RelicBook, RELICS } = require('./compiled/Relics');
const { ShopBook } = require('./compiled/Shop');

const shop = new ShopBook();
shop.save.wallet.gold = 5000;
const book = new RelicBook(undefined, shop.save.wallet);
assert.equal(RELICS.length, 21);
assert.deepEqual(book.bonuses(), {});
for (let i = 0; i < 2; i++) assert.equal(book.draw(() => 0).id, 'attack');
assert.equal(shop.save.wallet.key, 8);
assert.equal(book.upgrade('attack').ok, true);
assert.equal(book.bonuses().attack, .02);
assert.equal(book.fragments('attack'), 0);
assert.equal(book.upgrade('attack').ok, false);
for (let i = 0; i < 4; i++) book.draw(() => 0);
assert.equal(book.upgrade('attack').ok, true);
assert.equal(book.bonuses().attack, .04);
const restored = new RelicBook(JSON.parse(JSON.stringify(book.save)), shop.save.wallet);
assert.equal(restored.level('attack'), 2);

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, actual + ' != ' + expected);
const base = R.createGame({ seed: 4 });
const s = R.createGame({ seed: 4, relicBonuses: {
  attack: .1, speed: .1, critRate: .1, critDamage: .3, proc: .05,
  bossDamage: .2, monsterCap: 3, population: 2, startGold: 15, waveGold: 4,
} });
assert.equal(s.gold - base.gold, 19);
assert.equal(R.popCap(s), R.popCap(base) + 2);
assert.equal(R.monsterCap(s), R.monsterCap(base) + 3);
R.placeMinion(base, 'w_axe');
R.placeMinion(s, 'w_axe');
const previous = R.unitStats(base, R.allUnits(base)[0]);
const stats = R.unitStats(s, R.allUnits(s)[0]);
near(stats.atk - previous.atk, stats.baseAtk * .1);
near(stats.aspd - previous.aspd, stats.baseAspd * .1);
near(stats.critChance, .1);
near(stats.critDamage, 1.3);
near(stats.procChance, .05);
near(stats.boss - previous.boss, .2);

function damage(relicBonuses, context = 'basic', type = 'physical', attributes = {}) {
  const battle = R.createGame({ relicBonuses });
  R.placeMinion(battle, 'w_axe');
  const entry = R.allUnits(battle)[0];
  battle.rng = () => .01;
  const enemy = R.spawnMonster(battle, { type: 'normal', hp: 10000, ...attributes });
  if (attributes.stunned) enemy.stunUntil = 10;
  R.dealDamage(battle, enemy, 100, entry, R.unitStats(battle, entry), type, 0, context);
  return 10000 - enemy.hp;
}
near(damage({ basicDamage: .2 }), 120);
near(damage({ skillDamage: .2 }, 'skill'), 120);
near(damage({ ultimateFlat: 15 }, 'ultimate'), 115);
near(damage({ physical: .2 }), 120);
near(damage({ magic: .2 }, 'basic', 'magic'), 120);
near(damage({ bossDamage: .2 }, 'basic', 'physical', { type: 'elite' }), 120);
near(damage({ defenseDown: .5 }, 'basic', 'physical', { physicalDefense: 100 }), 100 / 1.5);
near(damage({ defenseDown: .5 }, 'basic', 'magic', { magicDefense: 100 }), 100 / 1.5);
near(damage({ stunDamage: .2 }, 'basic', 'physical', { stunned: true }), 120);
near(damage({ critRate: .1, critDamage: .3 }), 230);

const economy = R.createGame({ relicBonuses: { rareRate: .05, killGold: 2, waveGold: 4 } });
economy.rng = () => .89;
assert.equal(R.rollQuality(economy), 'blue');
const gold = economy.gold;
R.killMonster(economy, R.spawnMonster(economy, { type: 'normal', hp: 1 }));
assert.equal(economy.gold - gold, R.CONFIG.economy.killGold + 2);
const beforeWave = economy.gold;
R.startWave(economy, 2);
assert.equal(economy.gold - beforeWave, R.CONFIG.economy.waveGoldBase + 2 * R.CONFIG.economy.waveGoldPerWave + 4);

function distance(monsterSlow) {
  const battle = R.createGame({ relicBonuses: { monsterSlow } });
  battle.waveQueue = [];
  const enemy = R.spawnMonster(battle, { type: 'normal', hp: 10000 });
  R.update(battle, .1);
  return enemy.dist;
}
near(distance(.1), distance(0) * .9);
const mana = R.createGame({ relicBonuses: { manaRefund: 3 }, heroLevel: 6 });
mana.waveQueue = [];
const hero = mana.cells[0] = R.newHeroUnit(mana, 'h_bloodblade');
hero.cd = 100;
hero.mana = R.heroManaCost(hero);
const target = R.spawnMonster(mana, { type: 'normal', hp: 50000, speedMul: 0 });
target.dist = R.PATH.segs[0].len + 70;
Object.assign(target, R.pathPos(target.dist));
R.update(mana, .01);
assert.equal(hero.casts, 1);
assert.equal(hero.mana, 3);
console.log('Relic acquisition, upgrade, persistence and battle effects passed.');
