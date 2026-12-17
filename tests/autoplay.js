const R = require('./compiled/Logic.js');
const C = R.CONFIG;
function bot(seed, metaBonus) {
  const s = R.createGame({ seed, metaPopBonus: metaBonus || 0 });
  let t = 0;
  while (s.status !== 'victory' && s.status !== 'defeat' && t < 60 * 30) {
    if (s.status === 'herobuff') { R.chooseHeroCard(s, s.buffChoices[0].id); continue; }
    if (s.status === 'playing' && s.pendingKillRewards > 0) R.openKillReward(s);
    if (s.status === 'killbuff') { R.chooseKillReward(s, s.buffChoices[Math.floor(Math.random()*3)].id); continue; }
    if (s.status === 'buff') { R.chooseBuff(s, s.buffChoices[0].id); continue; }
    // 合成
    for (let i = 0; i < 18; i++) if (R.canMergeCell(s, i)) R.mergeCell(s, i);
    // 英雄
    for (const h of C.heroes.slice().reverse()) if (R.recipeStatus(s, h.id).ok) R.craftHero(s, h.id);
    // 召唤
    let guard = 0;
    while (R.canSummon(s).ok && guard++ < 10) R.summon(s);
    // 人口满且还有钱：卖掉一个最低品质小兵
    if (R.population(s) >= R.popCap(s) && s.gold >= R.summonCost(s) * 3) {
      let idx = -1, best = 9;
      s.cells.forEach((c, i) => { if (c && c.kind === 'minion') { const q = C.qualities.indexOf(R.MINION[c.id].quality); if (q < best && c.units.length < 3) { best = q; idx = i; } } });
      if (idx >= 0 && best <= 1) R.sellMinion(s, idx);
    }
    // 装备：给英雄装
    s.cells.forEach((c, i) => { if (c && c.kind === 'hero' && c.equips.length < 2) { const k = s.bag.findIndex(Boolean); if (k >= 0) R.equipFromBag(s, k, i); } });
    R.update(s, 0.1); t += 0.1;
  }
  return { seed, status: s.status, wave: s.wave, reason: s.defeatReason, t: Math.round(t), pop: R.population(s), heroes: s.stats.heroes, merges: s.stats.merges, gold: Math.round(s.gold) };
}
const out = [];
for (let i = 1; i <= 12; i++) out.push(bot(i * 17, Number(process.argv[2] || 0)));
console.table(out);
