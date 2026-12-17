const R = require('./compiled/Logic.js');
const C = R.CONFIG;
// mode: idle 不操作; summon 只召唤; merge 召唤+合成; full 全部
function bot(seed, mode) {
  const s = R.createGame({ seed });
  let t = 0;
  while (s.status !== 'victory' && s.status !== 'defeat' && t < 60 * 30) {
    if (s.status === 'herobuff') { R.chooseHeroCard(s, s.buffChoices[0].id); continue; }
    if (s.status === 'playing' && s.pendingKillRewards > 0) R.openKillReward(s);
    if (s.status === 'killbuff') { R.chooseKillReward(s, s.buffChoices[Math.floor(Math.random()*3)].id); continue; }
    if (s.status === 'buff') { R.chooseBuff(s, s.buffChoices[Math.floor(Math.random()*3)].id); continue; }
    if (mode === 'merge' || mode === 'full') for (let i = 0; i < 18; i++) if (R.canMergeCell(s, i)) R.mergeCell(s, i);
    if (mode === 'full') for (const h of C.heroes.slice().reverse()) if (R.recipeStatus(s, h.id).ok) R.craftHero(s, h.id);
    if (mode !== 'idle') { let g = 0; while (R.canSummon(s).ok && g++ < 10) R.summon(s); }
    R.update(s, 0.1); t += 0.1;
  }
  return { seed, mode, status: s.status, wave: s.wave, reason: s.defeatReason, t: Math.round(t) };
}
const out = [];
for (const mode of ['idle', 'summon', 'merge']) for (let i = 1; i <= 4; i++) out.push(bot(i * 31, mode));
console.table(out);
