"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PATH = exports.LAYOUT = exports.CELLS = exports.BUFF = exports.AFFIX = exports.EQUIP = exports.HERO = exports.MINION = exports.CONFIG = void 0;
exports.mulberry32 = mulberry32;
exports.createGame = createGame;
exports.rnd = rnd;
exports.pick = pick;
exports.uid = uid;
exports.isBossWave = isBossWave;
exports.pushEvent = pushEvent;
exports.population = population;
exports.popCap = popCap;
exports.cellsAllOccupied = cellsAllOccupied;
exports.summonCost = summonCost;
exports.sellPrice = sellPrice;
exports.emptyCells = emptyCells;
exports.countMinions = countMinions;
exports.livingNormalCount = livingNormalCount;
exports.canSummon = canSummon;
exports.rollQuality = rollQuality;
exports.newMinionUnit = newMinionUnit;
exports.placeMinion = placeMinion;
exports.summon = summon;
exports.canMergeCell = canMergeCell;
exports.mergeCell = mergeCell;
exports.sellMinion = sellMinion;
exports.moveCell = moveCell;
exports.recipeStatus = recipeStatus;
exports.craftHero = craftHero;
exports.bagCount = bagCount;
exports.addEquipment = addEquipment;
exports.makeLowEquip = makeLowEquip;
exports.itemName = itemName;
exports.sellEquipment = sellEquipment;
exports.itemStats = itemStats;
exports.addStats = addStats;
exports.mergeBag = mergeBag;
exports.findHeroByUid = findHeroByUid;
exports.equipFromBag = equipFromBag;
exports.unequip = unequip;
exports.eliteAvailable = eliteAvailable;
exports.callElite = callElite;
exports.normalHp = normalHp;
exports.waveCount = waveCount;
exports.spawnMonster = spawnMonster;
exports.startWave = startWave;
exports.spawnFromQueue = spawnFromQueue;
exports.cellRect = cellRect;
exports.cellCenter = cellCenter;
exports.pathPos = pathPos;
exports.allUnits = allUnits;
exports.unitStats = unitStats;
exports.dealDamage = dealDamage;
exports.killMonster = killMonster;
exports.onBossKilled = onBossKilled;
exports.rollBuffChoices = rollBuffChoices;
exports.applyBuff = applyBuff;
exports.xpToNext = xpToNext;
exports.isEnded = isEnded;
exports.gainXp = gainXp;
exports.maybeOpenLevelChoice = maybeOpenLevelChoice;
exports.chooseLevelBuff = chooseLevelBuff;
exports.chooseBuff = chooseBuff;
exports.checkVictory = checkVictory;
exports.defeat = defeat;
exports.applySlow = applySlow;
exports.attack = attack;
exports.applySlowToMaybe = applySlowToMaybe;
exports.projectileColor = projectileColor;
exports.unitPos = unitPos;
exports.nearestTarget = nearestTarget;
exports.silenceRandom = silenceRandom;
exports.update = update;
exports.metaBonusFromPoints = metaBonusFromPoints;
// @ts-nocheck  —— 从浏览器版 js/logic.js 原样移植的 JavaScript 代码，保持逐行一致，不做类型标注。
// 游戏逻辑（不依赖引擎与 DOM）。从浏览器版 js/logic.js 原样移植，仅把全局挂载 / CommonJS 导出改为 ES 模块导出。
// 所有状态修改都通过这里的函数。
const Config_1 = require("./Config");
const EquipmentRecipes_1 = require("./EquipmentRecipes");
const CONFIG = Config_1.default;
exports.CONFIG = CONFIG;
const MINION = {};
exports.MINION = MINION;
CONFIG.minions.forEach((m) => { MINION[m.id] = m; });
const HERO = {};
exports.HERO = HERO;
CONFIG.heroes.forEach((h) => { HERO[h.id] = h; });
const EQUIP = {};
exports.EQUIP = EQUIP;
CONFIG.equipment.forEach((e) => { EQUIP[e.id] = e; });
const AFFIX = {};
exports.AFFIX = AFFIX;
CONFIG.highTier.affixes.forEach((a) => { AFFIX[a.id] = a; });
const BUFF = {};
exports.BUFF = BUFF;
CONFIG.buffs.forEach((b) => { BUFF[b.id] = b; });
const CELLS = CONFIG.rules.rows * CONFIG.rules.cols;
exports.CELLS = CELLS;
function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
function createGame(opts) {
    opts = opts || {};
    const seed = opts.seed != null ? opts.seed : Math.floor(Math.random() * 1e9);
    const s = {
        seed,
        rng: mulberry32(seed),
        time: 0,
        status: 'playing', // playing | buff | victory | defeat
        defeatReason: '',
        gold: CONFIG.economy.startGold,
        metaPopBonus: Math.max(0, Math.min(CONFIG.meta.maxBonus, opts.metaPopBonus || 0)),
        cells: new Array(CELLS).fill(null),
        bag: new Array(CONFIG.rules.bagSize).fill(null),
        monsters: [],
        projectiles: [],
        floats: [],
        effects: [],
        heroEffects: [],
        events: [],
        nextUid: 1,
        wave: 0,
        waveTimer: 0, // 当前波已经过的时间
        barPaused: false,
        waveQueue: [],
        boss: null, // { wave, uid, countdown }
        bossKilled: false,
        waitingBuffNext: false,
        buffChoices: [],
        buffs: {},
        level: CONFIG.level.startLevel,
        xp: CONFIG.level.startXp,
        pendingLevelUps: 0, // 已升级但尚未选择的升级奖励次数（连升时排队）
        buffSource: null, // 'boss' | 'level'：当前 3 选 1 的来源
        elite: null, // { uid, timer }
        eliteCd: 0,
        eliteUnlocked: false,
        selected: null,
        stats: { summons: 0, kills: 0, merges: 0, heroes: 0, equips: 0 },
    };
    startWave(s, 1);
    return s;
}
// ---------- helpers ----------
function rnd(s) { return s.rng(); }
function pick(s, arr) { return arr[Math.floor(rnd(s) * arr.length)]; }
function uid(s) { return s.nextUid++; }
function isBossWave(w) { return CONFIG.rules.bossWaves.indexOf(w) >= 0; }
function pushEvent(s, type, data) { s.events.push(Object.assign({ type }, data || {})); }
function population(s) {
    let n = 0;
    for (const c of s.cells) {
        if (!c)
            continue;
        n += c.kind === 'hero' ? 1 : c.units.length;
    }
    return n;
}
function popCap(s) {
    return CONFIG.rules.basePopulation + s.metaPopBonus + 2 * (s.buffs.pop || 0);
}
function cellsAllOccupied(s) { return s.cells.every((c) => !!c); }
function summonCost(s) {
    return Math.max(CONFIG.economy.summonCostMin, CONFIG.economy.summonCost - 5 * (s.buffs.cost || 0));
}
function sellPrice(s, quality) {
    const base = CONFIG.economy.sellPrice[quality];
    return Math.round(base * (1 + 0.5 * (s.buffs.sell || 0)));
}
function emptyCells(s) {
    const out = [];
    s.cells.forEach((c, i) => { if (!c)
        out.push(i); });
    return out;
}
function countMinions(s) {
    const counts = {};
    for (const c of s.cells)
        if (c && c.kind === 'minion')
            counts[c.id] = (counts[c.id] || 0) + c.units.length;
    return counts;
}
function livingNormalCount(s) {
    return s.monsters.filter((m) => m.alive && m.type !== 'boss' && m.type !== 'elite').length;
}
function canSummon(s) {
    if (s.status !== 'playing')
        return { ok: false, reason: '当前无法召唤' };
    if (s.gold < summonCost(s))
        return { ok: false, reason: '金币不足' };
    if (population(s) >= popCap(s))
        return { ok: false, reason: '人口已满' };
    if (cellsAllOccupied(s))
        return { ok: false, reason: '18 个格子都满了' };
    return { ok: true };
}
function rollQuality(s) {
    const r = rnd(s);
    let rates = CONFIG.economy.summonRates;
    for (const stage of CONFIG.economy.summonRateStages) {
        if (s.wave >= stage.fromWave)
            rates = stage.rates;
    }
    let acc = 0;
    for (const q of CONFIG.qualities) {
        acc += rates[q];
        if (r < acc)
            return q;
    }
    return 'white';
}
function newMinionUnit(s) { return { uid: uid(s), cd: 0, silence: 0, attacks: 0 }; }
// 优先并入数量最多的同类未满格。空格按列从左到右，同列从上到下。
function placeMinion(s, id) {
    let best = -1, bestCount = 0;
    s.cells.forEach((c, i) => {
        if (c && c.kind === 'minion' && c.id === id && c.units.length < CONFIG.rules.maxStack) {
            if (c.units.length > bestCount) {
                best = i;
                bestCount = c.units.length;
            }
        }
    });
    if (best >= 0) {
        s.cells[best].units.push(newMinionUnit(s));
        return { cell: best, joined: true };
    }
    const empties = emptyCells(s);
    if (!empties.length)
        return null;
    const { cols } = CONFIG.rules;
    const cell = empties.reduce((first, i) => i % cols < first % cols ? i : first);
    s.cells[cell] = { kind: 'minion', id, units: [newMinionUnit(s)] };
    return { cell, joined: false };
}
function summon(s, forcedId) {
    const chk = canSummon(s);
    if (!chk.ok) {
        pushEvent(s, 'toast', { text: chk.reason });
        return { ok: false, reason: chk.reason };
    }
    let id = forcedId;
    if (!id) {
        const q = rollQuality(s);
        id = pick(s, CONFIG.minions.filter((m) => m.quality === q)).id;
    }
    s.gold -= summonCost(s);
    const res = placeMinion(s, id);
    s.stats.summons++;
    pushEvent(s, 'summon', { id, cell: res.cell, joined: res.joined });
    return { ok: true, id, cell: res.cell, joined: res.joined };
}
function canMergeCell(s, i) {
    const c = s.cells[i];
    if (!c || c.kind !== 'minion')
        return false;
    if (c.units.length < CONFIG.rules.maxStack)
        return false;
    return CONFIG.qualities.indexOf(MINION[c.id].quality) < CONFIG.qualities.length - 1;
}
function mergeCell(s, i) {
    if (!canMergeCell(s, i))
        return { ok: false };
    const c = s.cells[i];
    const q = MINION[c.id].quality;
    const nextQ = CONFIG.qualities[CONFIG.qualities.indexOf(q) + 1];
    const next = pick(s, CONFIG.minions.filter((m) => m.quality === nextQ));
    s.cells[i] = { kind: 'minion', id: next.id, units: [newMinionUnit(s)] };
    s.stats.merges++;
    pushEvent(s, 'merge', { cell: i, id: next.id });
    return { ok: true, id: next.id };
}
function sellMinion(s, i) {
    const c = s.cells[i];
    if (!c || c.kind !== 'minion')
        return { ok: false, reason: '英雄不能出售' };
    const price = sellPrice(s, MINION[c.id].quality);
    const wasFull = c.units.length === CONFIG.rules.maxStack;
    c.units.pop();
    if (c.units.length === 0)
        s.cells[i] = null;
    if (wasFull) {
        let source = -1;
        s.cells.forEach((other, j) => {
            if (j === i || !other || other.kind !== 'minion' || other.id !== c.id)
                return;
            if (other.units.length >= CONFIG.rules.maxStack)
                return;
            if (source < 0 || other.units.length < s.cells[source].units.length)
                source = j;
        });
        if (source >= 0) {
            const donor = s.cells[source];
            c.units.push(donor.units.pop());
            if (donor.units.length === 0) {
                s.cells[source] = null;
                if (s.selected === source)
                    s.selected = i;
            }
        }
    }
    s.gold += price;
    pushEvent(s, 'sell', { cell: i, price });
    if (!s.cells[i])
        s.selected = null;
    return { ok: true, price };
}
function moveCell(s, from, to) {
    if (from === to || from < 0 || to < 0 || from >= CELLS || to >= CELLS)
        return { ok: false };
    if (!s.cells[from])
        return { ok: false };
    const a = s.cells[from];
    const b = s.cells[to];
    s.cells[to] = a;
    s.cells[from] = b; // 空格时为 null，即移动；有单位时互换
    if (s.selected === from)
        s.selected = to;
    else if (s.selected === to)
        s.selected = from;
    return { ok: true, swapped: !!b };
}
// ---------- heroes ----------
function recipeStatus(s, heroId) {
    const h = HERO[heroId];
    const counts = countMinions(s);
    const missing = [];
    for (const [id, n] of Object.entries(h.recipe)) {
        if ((counts[id] || 0) < n)
            missing.push(id);
    }
    return { ok: missing.length === 0, missing };
}
function craftHero(s, heroId) {
    const h = HERO[heroId];
    if (!h || s.status !== 'playing')
        return { ok: false };
    const st = recipeStatus(s, heroId);
    if (!st.ok) {
        pushEvent(s, 'toast', { text: '材料不足' });
        return { ok: false, reason: '材料不足' };
    }
    const firstId = Object.keys(h.recipe)[0];
    // 在副本上消耗材料，确定英雄落点
    const cells = s.cells.map((c) => (c ? (c.kind === 'minion' ? { kind: 'minion', id: c.id, units: c.units.slice() } : c) : null));
    let firstCell = -1;
    for (let i = 0; i < CELLS; i++)
        if (cells[i] && cells[i].kind === 'minion' && cells[i].id === firstId) {
            firstCell = i;
            break;
        }
    for (const [id, n] of Object.entries(h.recipe)) {
        let left = n;
        for (let i = 0; i < CELLS && left > 0; i++) {
            const c = cells[i];
            if (c && c.kind === 'minion' && c.id === id) {
                while (left > 0 && c.units.length > 0) {
                    c.units.pop();
                    left--;
                }
                if (c.units.length === 0)
                    cells[i] = null;
            }
        }
    }
    // 英雄出现在第一份材料原来的格子；若该格仍有剩余小兵，把剩余小兵挪到空格
    let target = -1;
    if (firstCell >= 0 && !cells[firstCell])
        target = firstCell;
    else if (firstCell >= 0) {
        let empty = -1;
        for (let i = 0; i < CELLS; i++)
            if (!cells[i]) {
                empty = i;
                break;
            }
        if (empty >= 0) {
            cells[empty] = cells[firstCell];
            target = firstCell;
        }
    }
    else {
        for (let i = 0; i < CELLS; i++)
            if (!cells[i]) {
                target = i;
                break;
            }
    }
    if (target < 0) {
        pushEvent(s, 'toast', { text: '没有空格放置英雄' });
        return { ok: false, reason: '没有空格放置英雄' };
    }
    cells[target] = { kind: 'hero', heroId, uid: uid(s), cd: 0, silence: 0, attacks: 0, equips: [], mana: 0 };
    s.cells = cells;
    s.stats.heroes++;
    s.selected = null;
    pushEvent(s, 'hero', { heroId, cell: target });
    return { ok: true, cell: target };
}
// ---------- equipment ----------
function bagCount(s) { return s.bag.filter(Boolean).length; }
function addEquipment(s, item) {
    const idx = s.bag.indexOf(null);
    if (idx < 0) {
        pushEvent(s, 'toast', { text: '背包已满，' + itemName(item) + ' 被丢弃' });
        pushEvent(s, 'discard', {});
        return false;
    }
    s.bag[idx] = item;
    pushEvent(s, 'getitem', { name: itemName(item) });
    return true;
}
function makeLowEquip(s, id) {
    const eid = id || pick(s, CONFIG.equipment).id;
    return { uid: uid(s), tier: 'low', base: eid };
}
function itemName(item) {
    if (!item)
        return '';
    const art = (0, EquipmentRecipes_1.battleEquipmentArtwork)(item);
    if (art >= 0) {
        if (item.tier === 'low')
            return EquipmentRecipes_1.EQUIPMENT_MATERIALS[art].name;
        return EquipmentRecipes_1.EQUIPMENT_RECIPES[art - EquipmentRecipes_1.EQUIPMENT_MATERIALS.length].name;
    }
    if (item.tier === 'low')
        return EQUIP[item.base].name;
    return '成品·' + item.parts.map((p) => EQUIP[p].name).join('+');
}
function sellEquipment(s, slot) {
    if (s.status !== 'playing' || !s.bag[slot])
        return { ok: false };
    const gold = CONFIG.economy.equipmentSellPrice;
    const remaining = s.bag.filter((item, index) => item && index !== slot);
    s.bag.fill(null);
    remaining.forEach((item, index) => { s.bag[index] = item; });
    s.gold += gold;
    return { ok: true, gold };
}
function itemStats(item) {
    const out = { baseAtkBonus: 0, atk: 0, atkBonus: 0, baseAspdBonus: 0, aspdFlat: 0, aspd: 0, range: 0, boss: 0, effect: 0, bounty: 0 };
    if (!item)
        return out;
    if (item.tier === 'low') {
        Object.assign(out, addStats(out, EQUIP[item.base].stat, 1));
    }
    else {
        for (const p of item.parts)
            addStats(out, EQUIP[p].stat, CONFIG.highTier.statMul);
    }
    return out;
}
function addStats(out, stat, mul) {
    for (const [k, v] of Object.entries(stat))
        out[k] = (out[k] || 0) + v * mul;
    return out;
}
function mergeBag(s, a, b) {
    if (a === b)
        return { ok: false };
    const ia = s.bag[a], ib = s.bag[b];
    if (!ia || !ib)
        return { ok: false };
    if (ia.tier !== 'low' || ib.tier !== 'low') {
        pushEvent(s, 'toast', { text: '成品装备不能再合成' });
        return { ok: false, reason: '成品装备不能再合成' };
    }
    const affix = pick(s, CONFIG.highTier.affixes).id;
    s.bag[a] = null;
    s.bag[b] = { uid: uid(s), tier: 'high', parts: [ia.base, ib.base], affix };
    pushEvent(s, 'equipmerge', { slot: b });
    return { ok: true, item: s.bag[b] };
}
function findHeroByUid(s, heroUid) {
    for (let i = 0; i < CELLS; i++) {
        const c = s.cells[i];
        if (c && c.kind === 'hero' && c.uid === heroUid)
            return i;
    }
    return -1;
}
function equipFromBag(s, slot, cellIdx) {
    const item = s.bag[slot];
    const hero = s.cells[cellIdx];
    if (!item)
        return { ok: false };
    if (!hero || hero.kind !== 'hero') {
        pushEvent(s, 'toast', { text: '只能装备到英雄身上' });
        return { ok: false, reason: '只能装备到英雄身上' };
    }
    if (hero.equips.length >= CONFIG.rules.heroEquipSlots) {
        pushEvent(s, 'toast', { text: '该英雄已装备 2 件' });
        return { ok: false, reason: '该英雄已装备 2 件' };
    }
    hero.equips.push(item);
    s.bag[slot] = null;
    s.stats.equips++;
    pushEvent(s, 'equip', { cell: cellIdx });
    return { ok: true };
}
// 暂定便利功能：卸下装备放回背包（背包满则不能卸下）
function unequip(s, cellIdx, k) {
    const hero = s.cells[cellIdx];
    if (!hero || hero.kind !== 'hero' || !hero.equips[k])
        return { ok: false };
    const idx = s.bag.indexOf(null);
    if (idx < 0) {
        pushEvent(s, 'toast', { text: '背包已满，无法卸下' });
        return { ok: false };
    }
    s.bag[idx] = hero.equips[k];
    hero.equips.splice(k, 1);
    return { ok: true };
}
// ---------- elite ----------
function eliteAvailable(s) {
    return s.status === 'playing' && s.wave >= CONFIG.rules.eliteFromWave && s.eliteCd <= 0 && !s.elite;
}
function callElite(s) {
    if (s.wave < CONFIG.rules.eliteFromWave) {
        pushEvent(s, 'toast', { text: '第 5 波开始才能挑战野怪' });
        return { ok: false };
    }
    if (s.eliteCd > 0)
        return { ok: false };
    if (s.elite)
        return { ok: false };
    if (s.status !== 'playing')
        return { ok: false };
    const w = s.wave;
    const hp = normalHp(w) * CONFIG.elite.hpMul;
    const m = spawnMonster(s, { type: 'elite', hp, speedMul: CONFIG.elite.speedMul, wave: w });
    s.elite = { uid: m.uid, timer: CONFIG.elite.killTime + 5 * (s.buffs.elite || 0), total: CONFIG.elite.killTime + 5 * (s.buffs.elite || 0) };
    s.eliteCd = CONFIG.elite.cooldown;
    pushEvent(s, 'elite', {});
    return { ok: true };
}
// ---------- waves & monsters ----------
function normalHp(w) { return CONFIG.waves.hpBase + CONFIG.waves.hpPerWave * (w - 1); }
function waveCount(w) {
    for (const r of CONFIG.waves.counts)
        if (w >= r.from && w <= r.to)
            return r.count;
    return 0;
}
function spawnMonster(s, o) {
    const m = {
        uid: uid(s),
        type: o.type,
        hp: o.hp,
        maxHp: o.hp,
        speedMul: o.speedMul || 1,
        physicalDefense: o.physicalDefense || 0,
        magicDefense: o.magicDefense || 0,
        dist: 0,
        alive: true,
        slow: 0,
        slowT: 0,
        wave: o.wave,
        skillT: o.silenceEvery || 0,
        silenceEvery: o.silenceEvery || 0,
        silenceCount: o.silenceCount || 0,
        silenceDuration: o.silenceDuration || 0,
        name: o.name || '',
        hit: 0,
    };
    s.monsters.push(m);
    return m;
}
function startWave(s, w) {
    s.wave = w;
    s.waveTimer = 0;
    s.barPaused = false;
    s.gold += CONFIG.economy.waveGoldBase + CONFIG.economy.waveGoldPerWave * w + 15 * (s.buffs.wavegold || 0);
    pushEvent(s, 'wave', { wave: w });
    if (w >= CONFIG.rules.eliteFromWave)
        s.eliteUnlocked = true;
    s.waveQueue = [];
    if (isBossWave(w)) {
        const b = CONFIG.bosses[w];
        const m = spawnMonster(s, { type: 'boss', hp: b.hp, speedMul: b.speedMul, wave: w, name: b.name, silenceEvery: b.silenceEvery, silenceCount: b.silenceCount, silenceDuration: b.silenceDuration });
        s.boss = { wave: w, uid: m.uid, countdown: b.killTime, total: b.killTime, name: b.name };
        s.bossKilled = false;
        pushEvent(s, 'boss', { wave: w, name: b.name });
    }
    else {
        const n = waveCount(w);
        const types = [];
        for (let i = 0; i < n; i++)
            types.push('normal');
        let idx = n - 1;
        const W = CONFIG.waves;
        if (w >= W.silencer.fromWave)
            for (let k = 0; k < W.silencer.perWave && idx >= 0; k++)
                types[idx--] = 'silencer';
        if (w >= W.tank.fromWave)
            for (let k = 0; k < W.tank.perWave && idx >= 0; k++)
                types[idx--] = 'tank';
        if (w >= W.fast.fromWave)
            for (let k = 0; k < W.fast.perWave && idx >= 0; k++)
                types[idx--] = 'fast';
        const gap = n > 1 ? W.spawnWindow / (n - 1) : 0;
        types.forEach((t, i) => s.waveQueue.push({ t: i * gap, type: t, wave: w }));
    }
}
function spawnFromQueue(s, q) {
    const W = CONFIG.waves;
    const base = normalHp(q.wave);
    if (q.type === 'normal')
        spawnMonster(s, { type: 'normal', hp: base, wave: q.wave });
    else if (q.type === 'fast')
        spawnMonster(s, { type: 'fast', hp: base * W.fast.hpMul, speedMul: W.fast.speedMul, wave: q.wave });
    else if (q.type === 'tank')
        spawnMonster(s, { type: 'tank', hp: base * W.tank.hpMul, speedMul: W.tank.speedMul, wave: q.wave });
    else if (q.type === 'silencer')
        spawnMonster(s, { type: 'silencer', hp: base * W.silencer.hpMul, speedMul: W.silencer.speedMul, wave: q.wave, silenceEvery: W.silencer.silenceEvery, silenceCount: W.silencer.silenceCount, silenceDuration: W.silencer.silenceDuration });
}
// ---------- geometry ----------
// 逻辑坐标：540 × 960。格子与路径。
const LAYOUT = {
    W: 540, H: 960,
    cell: 64, gap: 4,
    boardY: 372,
};
exports.LAYOUT = LAYOUT;
LAYOUT.boardW = CONFIG.rules.cols * LAYOUT.cell + (CONFIG.rules.cols - 1) * LAYOUT.gap;
LAYOUT.boardH = CONFIG.rules.rows * LAYOUT.cell + (CONFIG.rules.rows - 1) * LAYOUT.gap;
LAYOUT.boardX = (LAYOUT.W - LAYOUT.boardW) / 2;
function cellRect(i) {
    const r = Math.floor(i / CONFIG.rules.cols), c = i % CONFIG.rules.cols;
    return { x: LAYOUT.boardX + c * (LAYOUT.cell + LAYOUT.gap), y: LAYOUT.boardY + r * (LAYOUT.cell + LAYOUT.gap), w: LAYOUT.cell, h: LAYOUT.cell };
}
function cellCenter(i) { const r = cellRect(i); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }
// 顺时针路径：从左下角出发，沿左边向上，再沿上边向右……
const PATH_MARGIN = 38;
const PATH = (() => {
    const L = LAYOUT.boardX - PATH_MARGIN, T = LAYOUT.boardY - PATH_MARGIN;
    const R = LAYOUT.boardX + LAYOUT.boardW + PATH_MARGIN, B = LAYOUT.boardY + LAYOUT.boardH + PATH_MARGIN;
    const pts = [[L, B], [L, T], [R, T], [R, B], [L, B]];
    const segs = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
        const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        segs.push({ a: pts[i], b: pts[i + 1], len, start: total });
        total += len;
    }
    return { pts, segs, total, L, T, R, B };
})();
exports.PATH = PATH;
function pathPos(dist) {
    let d = ((dist % PATH.total) + PATH.total) % PATH.total;
    for (const sg of PATH.segs) {
        if (d <= sg.len) {
            const t = sg.len ? d / sg.len : 0;
            return { x: sg.a[0] + (sg.b[0] - sg.a[0]) * t, y: sg.a[1] + (sg.b[1] - sg.a[1]) * t };
        }
        d -= sg.len;
    }
    return { x: PATH.pts[0][0], y: PATH.pts[0][1] };
}
// ---------- combat ----------
function allUnits(s) {
    const out = [];
    s.cells.forEach((c, i) => {
        if (!c)
            return;
        if (c.kind === 'minion')
            c.units.forEach((u, k) => out.push({ cell: i, unit: u, def: MINION[c.id], hero: false, k, n: c.units.length }));
        else
            out.push({ cell: i, unit: c, def: HERO[c.heroId], hero: true, k: 0, n: 1 });
    });
    return out;
}
function unitStats(s, entry) {
    const d = entry.def;
    const baseAtk = d.atk;
    const baseAspd = 1 / d.interval;
    const modifiers = {
        baseAtkBonus: 0, atk: 0, atkBonus: 0.15 * (s.buffs.atk || 0),
        baseAspdBonus: 0, aspdFlat: 0, aspd: 0.12 * (s.buffs.aspd || 0),
        range: 0.5 * (s.buffs.range || 0), boss: d.bossBonus || 0, effect: 0, bounty: 0,
    };
    const affixes = [];
    if (entry.hero) {
        for (const it of entry.unit.equips) {
            addStats(modifiers, itemStats(it), 1);
            if (it.tier === 'high')
                affixes.push(AFFIX[it.affix]);
        }
    }
    let aura = 0;
    for (let i = 0; i < s.cells.length; i++) {
        const cell = s.cells[i];
        if ((cell === null || cell === void 0 ? void 0 : cell.kind) === 'hero' && adjacentCells(entry.cell, i))
            aura = Math.max(aura, HERO[cell.heroId].aura || 0);
    }
    const atk = (baseAtk + baseAtk * modifiers.baseAtkBonus + modifiers.atk) * (1 + modifiers.atkBonus + aura);
    const aspd = (baseAspd + baseAspd * modifiers.baseAspdBonus + modifiers.aspdFlat) * (1 + modifiers.aspd);
    return { baseAtk, baseAspd, atk, aspd, interval: 1 / aspd, range: d.range + modifiers.range,
        boss: modifiers.boss, effect: modifiers.effect, bounty: modifiers.bounty, affixes };
}
function dealDamage(s, m, dmg, entry, st, type) {
    var _a;
    if (type === void 0) { type = (_a = entry === null || entry === void 0 ? void 0 : entry.def) === null || _a === void 0 ? void 0 : _a.damageType; }
    if (!m.alive)
        return;
    const defense = type === 'physical' ? m.physicalDefense : type === 'magic' ? m.magicDefense : 0;
    let d = dmg * 100 / (100 + Math.max(0, defense || 0));
    if (m.type === 'boss' || m.type === 'elite')
        d *= 1 + st.boss;
    if (m.type === 'boss')
        d *= 1 + 0.2 * (s.buffs.boss || 0);
    for (const a of st.affixes) {
        if (a.id === 'crit' && rnd(s) < a.chance)
            d *= a.mul;
        if (a.id === 'execute' && m.hp / m.maxHp < a.threshold)
            d *= 1 + a.bonus;
    }
    m.hp -= d;
    m.hit = 0.12;
    s.floats.push({ x: m.x, y: m.y - 18, text: String(Math.round(d)), t: 0.7, color: d > dmg * 1.2 ? '#ffd34d' : '#ffffff' });
    if (m.hp <= 0)
        killMonster(s, m, entry, st);
}
function killMonster(s, m, entry, st) {
    m.alive = false;
    s.stats.kills++;
    if (m.type === 'boss') {
        s.gold += CONFIG.economy.bossKillGold;
        onBossKilled(s, m);
    }
    else if (m.type === 'elite') {
        if (s.elite && s.elite.uid === m.uid)
            s.elite = null;
        addEquipment(s, makeLowEquip(s));
    }
    else {
        s.gold += CONFIG.economy.killGold + (s.buffs.killgold || 0);
    }
    // 升级经验：只有小怪给经验（暂定），Boss 和精英野怪不给
    if (CONFIG.level.smallTypes.indexOf(m.type) >= 0)
        gainXp(s, CONFIG.level.xpPerSmallKill);
    if (entry && entry.hero && st && st.bounty)
        s.gold += Math.round(st.bounty);
    s.effects.push({ kind: 'poof', x: m.x, y: m.y, t: 0.35 });
}
function onBossKilled(s, m) {
    if (!s.boss || s.boss.uid !== m.uid)
        return;
    const w = s.boss.wave;
    s.boss = null;
    s.bossKilled = true;
    pushEvent(s, 'bosskill', { wave: w });
    if (w >= CONFIG.rules.totalWaves) {
        // 第 30 波 Boss 击杀后不选 buff；等所有怪物被击杀后胜利
        checkVictory(s);
        return;
    }
    // 第 10、20 波：三选一 buff，选择后进入下一波
    const pool = CONFIG.buffs.slice();
    const choices = [];
    while (choices.length < 3 && pool.length)
        choices.push(pool.splice(Math.floor(rnd(s) * pool.length), 1)[0]);
    s.buffChoices = choices;
    s.buffSource = 'boss';
    s.status = 'buff';
}
function rollBuffChoices(s) {
    const pool = CONFIG.buffs.slice();
    const choices = [];
    while (choices.length < 3 && pool.length)
        choices.push(pool.splice(Math.floor(rnd(s) * pool.length), 1)[0]);
    return choices;
}
// 应用一个 buff。随机装备是即时获得，只记录获得次数，不作为叠层属性。
function applyBuff(s, buffId) {
    s.buffs[buffId] = (s.buffs[buffId] || 0) + 1;
    if (buffId === 'randequip') {
        const item = makeLowEquip(s); // 从 6 件材料装备中均匀随机
        const got = addEquipment(s, item); // 背包满时按已确认规则丢弃并提示
        pushEvent(s, 'randequip', { name: itemName(item), got });
    }
}
// ---------- 升级 ----------
function xpToNext(level) {
    return CONFIG.level.xpBase + CONFIG.level.xpStep * (level - 1);
}
function isEnded(s) { return s.status === 'victory' || s.status === 'defeat'; }
function gainXp(s, n) {
    if (isEnded(s))
        return;
    s.xp += n;
    while (s.xp >= xpToNext(s.level)) {
        s.xp -= xpToNext(s.level); // 溢出经验保留，可连续升级
        s.level++;
        s.pendingLevelUps++;
        pushEvent(s, 'levelup', { level: s.level });
    }
    // 升级选择在本次 update 末尾、胜负判定之后再弹出
}
// 只在战斗进行中弹出升级选择；Boss 选择期间或已结束时不弹，保留排队
function maybeOpenLevelChoice(s) {
    if (s.status !== 'playing' || s.pendingLevelUps <= 0)
        return false;
    s.pendingLevelUps--;
    s.buffChoices = rollBuffChoices(s);
    s.buffSource = 'level';
    s.status = 'levelbuff';
    return true;
}
// 升级 3 选 1：选完继续当前战斗，绝不推进波次
function chooseLevelBuff(s, buffId) {
    if (s.status !== 'levelbuff')
        return { ok: false };
    if (!s.buffChoices.some((b) => b.id === buffId))
        return { ok: false };
    applyBuff(s, buffId);
    s.buffChoices = [];
    s.buffSource = null;
    s.status = 'playing';
    checkVictory(s);
    maybeOpenLevelChoice(s); // 连续升级：选完再显示下一个
    return { ok: true };
}
// Boss 后的 3 选 1：选择后进入下一波
function chooseBuff(s, buffId) {
    if (s.status !== 'buff')
        return { ok: false };
    if (!s.buffChoices.some((b) => b.id === buffId))
        return { ok: false };
    applyBuff(s, buffId);
    s.buffChoices = [];
    s.buffSource = null;
    s.status = 'playing';
    if (s.wave < CONFIG.rules.totalWaves)
        startWave(s, s.wave + 1);
    maybeOpenLevelChoice(s); // Boss 选择期间攒下的升级奖励，进入下一波后依次显示
    return { ok: true };
}
function checkVictory(s) {
    if (s.status !== 'playing')
        return;
    if (s.wave >= CONFIG.rules.totalWaves && s.bossKilled && !s.boss) {
        const remaining = s.monsters.some((m) => m.alive && m.type !== 'elite') || s.waveQueue.length > 0;
        if (!remaining) {
            s.status = 'victory';
            s.pendingLevelUps = 0; // 胜利后不再弹升级选择
            s.buffChoices = [];
            pushEvent(s, 'victory', {});
        }
    }
}
function defeat(s, reason) {
    if (s.status === 'victory' || s.status === 'defeat')
        return;
    s.status = 'defeat';
    s.pendingLevelUps = 0; // 失败后不再弹升级选择
    s.buffChoices = [];
    s.defeatReason = reason;
    pushEvent(s, 'defeat', { reason });
}
function applySlow(m, slow, effectMul) {
    if (!slow)
        return;
    const pct = Math.min(0.9, slow.pct * (1 + effectMul));
    if (m.slowT <= 0 || pct >= m.slow)
        m.slow = pct;
    m.slowT = Math.max(m.slowT, slow.duration);
}
function adjacentCells(a, b) {
    const cols = CONFIG.rules.cols;
    return Math.abs(a % cols - b % cols) + Math.abs(Math.floor(a / cols) - Math.floor(b / cols)) === 1;
}
function nearbyEnemies(s, center, radius, count, excluded = null) {
    return s.monsters.filter(m => m.alive && m !== excluded && Math.hypot(m.x - center.x, m.y - center.y) <= radius * LAYOUT.cell)
        .sort((a, b) => Math.hypot(a.x - center.x, a.y - center.y) - Math.hypot(b.x - center.x, b.y - center.y) || a.uid - b.uid)
        .slice(0, count);
}
function forwardOnPath(from, to) {
    return ((to - from) % PATH.total + PATH.total) % PATH.total;
}
function inFrostLine(field, distance) {
    return Math.min(forwardOnPath(field.dist, distance), forwardOnPath(distance, field.dist)) <= field.radius * LAYOUT.cell;
}
function attack(s, entry, st, target) {
    var _a;
    const d = entry.def;
    const u = entry.unit;
    const from = unitPos(entry);
    if (!entry.hero) {
        const facing = Math.sign(target.x - from.x) || ((_a = entry.unit.attackPose) === null || _a === void 0 ? void 0 : _a.facing) || -1;
        entry.unit.attackPose = { at: s.time, facing, interval: st.interval };
    }
    s.projectiles.push({
        x: from.x, y: from.y - 10, tx: target.uid, tx2: target.x, ty2: target.y, t: 0, dur: 0.18,
        color: projectileColor(d), x0: from.x, y0: from.y - 10, kind: entry.hero ? null : d.kind,
    });
    const eff = st.effect;
    let multiplier = 1;
    if (d.focus) {
        u.focusCount = u.focusUid === target.uid ? Math.min(d.focus.cap, (u.focusCount || 0) + 1) : 0;
        u.focusUid = target.uid;
        multiplier += d.focus.pct * u.focusCount;
    }
    dealDamage(s, target, st.atk * multiplier, entry, st);
    const borrowed = u.borrowedFire;
    if (borrowed && borrowed.expiresAt > s.time && borrowed.charges > 0) {
        borrowed.charges--;
        dealDamage(s, target, borrowed.damage, borrowed.source, borrowed.stats, 'magic');
    }
    if (d.slow) {
        if (d.slow.radius) {
            for (const m of s.monsters)
                if (m.alive && Math.hypot(m.x - target.x, m.y - target.y) <= d.slow.radius * LAYOUT.cell)
                    applySlow(m, d.slow, eff);
        }
        else
            applySlow(target, d.slow, eff);
    }
    if (d.splash) {
        const splashTargets = d.splash.count === undefined
            ? s.monsters.filter(m => m.alive && m !== target && Math.hypot(m.x - target.x, m.y - target.y) <= d.splash.radius * LAYOUT.cell)
            : nearbyEnemies(s, target, d.splash.radius, d.splash.count, target);
        for (const m of splashTargets) {
            dealDamage(s, m, st.atk * d.splash.pct * (1 + eff), entry, st);
        }
    }
    let chain = d.chain;
    u.attacks = (u.attacks || 0) + 1;
    if (entry.hero)
        restoreHeroMana(entry, CONFIG.heroMana.onAttack);
    if (d.burn && target.alive && u.attacks % d.burn.every === 0) {
        const prior = s.heroEffects.find(e => e.kind === 'burn' && e.entry.unit === u && e.target === target);
        if (prior) {
            prior.ticks = d.burn.ticks;
            prior.stats = st;
        }
        else {
            s.heroEffects.push({ kind: 'burn', entry, stats: st, target, ticks: d.burn.ticks, nextAt: s.time + 1, pct: d.burn.pct });
        }
    }
    if (d.trail) {
        let trailing = null, nearest = d.trail.radius * LAYOUT.cell;
        for (const m of s.monsters) {
            if (!m.alive || m === target)
                continue;
            const gap = forwardOnPath(m.dist, target.dist);
            if (gap <= nearest && (gap < nearest || !trailing || m.uid < trailing.uid)) {
                trailing = m;
                nearest = gap;
            }
        }
        if (trailing)
            dealDamage(s, trailing, st.atk * d.trail.pct, entry, st);
    }
    if (d.everyNth && entry.unit.attacks % d.everyNth.n === 0)
        chain = d.everyNth.chain;
    if (chain) {
        const others = s.monsters.filter((m) => m.alive && m !== target)
            .sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y));
        for (let i = 0; i < chain.count && i < others.length; i++) {
            s.effects.push({ kind: 'chain', x: target.x, y: target.y, x2: others[i].x, y2: others[i].y, t: 0.2 });
            dealDamage(s, others[i], st.atk * chain.pct * (1 + eff), entry, st);
        }
    }
    for (const a of st.affixes) {
        if (a.id === 'pierce') {
            const o = s.monsters.filter((m) => m.alive && m !== target && Math.hypot(m.x - target.x, m.y - target.y) <= a.radius * LAYOUT.cell)[0];
            if (o)
                dealDamage(s, o, st.atk * a.pct, entry, st);
        }
        if (a.id === 'combo' && entry.unit.attacks % a.n === 0) {
            const t2 = nearestTarget(s, cellCenter(entry.cell), st.range) || (target.alive ? target : null);
            if (t2)
                dealDamage(s, t2, st.atk, entry, st);
        }
    }
}
function applySlowToMaybe() { }
function restoreHeroMana(entry, amount) {
    var _a;
    const hero = entry.unit;
    hero.mana = Math.min(entry.def.ultimate.manaCost, ((_a = hero.mana) !== null && _a !== void 0 ? _a : 0) + amount);
}
function tryHeroUltimate(s, entry, st, units) {
    var _a;
    const hero = entry.unit, def = entry.def, skill = def.ultimate;
    if (((_a = hero.mana) !== null && _a !== void 0 ? _a : 0) < skill.manaCost)
        return;
    const from = unitPos(entry);
    if (def.kind === 'storm') {
        const allies = units.filter(ally => adjacentCells(entry.cell, ally.cell));
        if (!allies.some(ally => ally.unit.silence <= 0 && nearestTarget(s, unitPos(ally), unitStats(s, ally).range)))
            return;
        for (const ally of allies) {
            const damage = st.atk * skill.pct;
            const buff = ally.unit.borrowedFire;
            if (!buff || buff.expiresAt <= s.time || buff.charges <= 0 || buff.damage <= damage) {
                ally.unit.borrowedFire = { source: entry, stats: st, damage, charges: skill.charges, expiresAt: s.time + skill.duration };
            }
            if (ally.hero)
                restoreHeroMana(ally, skill.restoreMana);
            const to = unitPos(ally);
            s.effects.push({ kind: 'heroLink', x: from.x, y: from.y, x2: to.x, y2: to.y, t: 0.5 });
        }
    }
    else {
        const target = def.kind === 'ranger'
            ? nearbyEnemies(s, from, st.range, Infinity).sort((a, b) => Number(b.type === 'boss' || b.type === 'elite') - Number(a.type === 'boss' || a.type === 'elite') || b.hp - a.hp || a.uid - b.uid)[0]
            : nearestTarget(s, from, st.range);
        if (!target)
            return;
        if (def.kind === 'ranger') {
            s.effects.push({ kind: 'heroArrow', x: from.x, y: from.y - 10, x2: target.x, y2: target.y, t: 0.38 });
            dealDamage(s, target, st.atk * skill.pct, entry, st);
        }
        else if (def.kind === 'forge') {
            const victims = [target, ...nearbyEnemies(s, target, skill.radius, skill.count - 1, target)];
            for (const m of victims) {
                dealDamage(s, m, st.atk * skill.pct, entry, st);
                if (m.alive && m.type !== 'boss' && m.type !== 'elite')
                    m.stunUntil = Math.max(m.stunUntil || 0, s.time + skill.stun);
            }
            s.effects.push({ kind: 'heroImpact', x: target.x, y: target.y, radius: skill.radius * LAYOUT.cell, t: 0.55 });
        }
        else if (def.kind === 'frost') {
            const field = { kind: 'frost', entry, stats: st, dist: target.dist, radius: skill.radius,
                expiresAt: s.time + skill.duration, pct: skill.pct, slow: skill.slow, bossSlow: skill.bossSlow, hit: new Set() };
            s.heroEffects.push(field);
            tickHeroEffect(s, field);
        }
        else if (def.kind === 'flame') {
            const field = { kind: 'fire', entry, stats: st, x: target.x, y: target.y, radius: skill.radius,
                count: skill.count, ticks: skill.ticks, nextAt: s.time, pct: skill.pct, expiresAt: s.time + skill.ticks };
            s.heroEffects.push(field);
            tickHeroEffect(s, field);
        }
        else if (def.kind === 'tempest') {
            const ride = { kind: 'ride', entry, stats: st, start: target.dist, dist: target.dist, startedAt: s.time,
                duration: skill.duration, distance: skill.distance * LAYOUT.cell, count: skill.count, pct: skill.pct, hit: new Set() };
            s.heroEffects.push(ride);
            tickHeroEffect(s, ride);
        }
    }
    hero.mana -= skill.manaCost;
    s.floats.push({ x: from.x, y: from.y - 30, text: skill.name, t: 0.85, color: '#ffc06e' });
}
// 返回 false 表示效果结束。伤害快照取自施放者，持续伤害不会触发普攻技能。
function tickHeroEffect(s, field) {
    var _a;
    const { entry, stats, pct } = field;
    if (field.kind === 'frost') {
        if (field.expiresAt <= s.time + 1e-9)
            return false;
        for (const m of s.monsters) {
            if (!m.alive || field.hit.has(m.uid) || !inFrostLine(field, m.dist))
                continue;
            field.hit.add(m.uid);
            dealDamage(s, m, stats.atk * pct, entry, stats);
        }
    }
    else if (field.kind === 'ride') {
        const elapsed = Math.min(field.duration, s.time - field.startedAt);
        const nextDist = field.start + field.distance * elapsed / field.duration;
        const advance = nextDist - field.dist;
        const candidates = [];
        for (const m of s.monsters) {
            if (!m.alive || field.hit.has(m.uid))
                continue;
            const travel = advance > 0 ? m.dist - ((_a = m.prevDist) !== null && _a !== void 0 ? _a : m.dist) : 0;
            const gap = forwardOnPath(field.dist, m.dist - travel);
            const relative = gap > PATH.total / 2 ? gap - PATH.total : gap;
            const closing = advance - travel;
            if (Math.abs(relative) < 1e-9)
                candidates.push({ m, at: 0 });
            else if (closing !== 0) {
                const at = relative / closing;
                if (at >= 0 && at <= 1 + 1e-9)
                    candidates.push({ m, at });
            }
        }
        candidates.sort((a, b) => a.at - b.at || a.m.uid - b.m.uid);
        for (const { m } of candidates.slice(0, field.count - field.hit.size)) {
            field.hit.add(m.uid);
            dealDamage(s, m, stats.atk * pct, entry, stats);
        }
        field.dist = nextDist;
        if (elapsed >= field.duration - 1e-9)
            return false;
    }
    else if (field.kind === 'fire') {
        if (field.ticks > 0 && s.time + 1e-9 >= field.nextAt) {
            for (const m of nearbyEnemies(s, field, field.radius, field.count))
                dealDamage(s, m, stats.atk * pct, entry, stats);
            field.ticks--;
            field.nextAt += 1;
            s.effects.push({ kind: 'heroEmber', x: field.x, y: field.y, radius: field.radius * LAYOUT.cell, t: 0.35 });
        }
        if (field.expiresAt <= s.time + 1e-9)
            return false;
    }
    else {
        if (!field.target.alive)
            return false;
        if (s.time + 1e-9 >= field.nextAt) {
            dealDamage(s, field.target, stats.atk * pct, entry, stats);
            field.ticks--;
            field.nextAt += 1;
        }
        if (field.ticks <= 0 || !field.target.alive)
            return false;
    }
    return true;
}
function projectileColor(d) {
    const q = d.quality;
    if (q === 'white')
        return '#f4f1ea';
    if (q === 'green')
        return '#a8eab0';
    if (q === 'blue')
        return '#6cc4ff';
    if (q === 'purple')
        return '#c58cff';
    return '#ffe27a';
}
function unitPos(entry) {
    const c = cellCenter(entry.cell);
    if (entry.hero)
        return c;
    const n = entry.n;
    if (n === 1)
        return c;
    const off = [[-15, 8], [15, 8], [0, -12]];
    if (n === 2) {
        const o = [[-14, 2], [14, 2]][entry.k];
        return { x: c.x + o[0], y: c.y + o[1] };
    }
    return { x: c.x + off[entry.k][0], y: c.y + off[entry.k][1] };
}
function nearestTarget(s, from, range) {
    let best = null, bd = Infinity;
    const r = range * LAYOUT.cell;
    for (const m of s.monsters) {
        if (!m.alive)
            continue;
        const dd = Math.hypot(m.x - from.x, m.y - from.y);
        if (dd <= r && dd < bd) {
            bd = dd;
            best = m;
        }
    }
    return best;
}
function silenceRandom(s, count, duration) {
    const units = allUnits(s).filter((e) => e.unit.silence <= 0);
    for (let k = 0; k < count && units.length; k++) {
        const i = Math.floor(rnd(s) * units.length);
        const e = units.splice(i, 1)[0];
        e.unit.silence = duration;
        const p = unitPos(e);
        s.effects.push({ kind: 'silence', x: p.x, y: p.y, t: 0.6 });
    }
}
// ---------- main update ----------
function update(s, dt) {
    var _a, _b;
    if (s.status !== 'playing')
        return;
    dt = Math.min(dt, 0.1);
    s.time += dt;
    // 出怪
    if (s.waveQueue.length) {
        const pending = [];
        for (const q of s.waveQueue) {
            if (q.t <= s.waveTimer + dt + 1e-9)
                spawnFromQueue(s, q);
            else
                pending.push(q);
        }
        // 注意：startWave 会重置 waveTimer，因此用相对时间判断
        s.waveQueue = pending;
    }
    // 怪物移动与技能
    const baseSpeed = PATH.total / CONFIG.waves.lapSeconds;
    const frostLines = s.heroEffects.filter(e => e.kind === 'frost' && e.expiresAt > s.time - dt + 1e-9);
    for (const m of s.monsters) {
        if (!m.alive)
            continue;
        m.prevDist = m.dist;
        if (m.slowT > 0) {
            m.slowT -= dt;
            if (m.slowT <= 0)
                m.slow = 0;
        }
        const activeDt = Math.min(dt, Math.max(0, s.time - ((_a = m.stunUntil) !== null && _a !== void 0 ? _a : -Infinity)));
        let slow = m.slowT > 0 ? m.slow : 0;
        for (const field of frostLines) {
            if (inFrostLine(field, m.dist))
                slow = Math.max(slow, m.type === 'boss' || m.type === 'elite' ? field.bossSlow : field.slow);
        }
        m.dist += baseSpeed * m.speedMul * (1 - slow) * activeDt;
        const p = pathPos(m.dist);
        m.x = p.x;
        m.y = p.y;
        if (m.hit > 0)
            m.hit -= dt;
        if (m.silenceEvery && activeDt > 0) {
            m.skillT -= activeDt;
            if (m.skillT <= 0) {
                m.skillT += m.silenceEvery;
                silenceRandom(s, m.silenceCount, m.silenceDuration);
                s.effects.push({ kind: 'silencewave', x: m.x, y: m.y, t: 0.5 });
            }
        }
    }
    s.heroEffects = s.heroEffects.filter(field => tickHeroEffect(s, field));
    // 单位攻击
    for (const c of s.cells) {
        if (!c)
            continue;
        const list = c.kind === 'minion' ? c.units : [c];
        for (const u of list)
            if (u.silence > 0)
                u.silence -= dt;
    }
    const units = allUnits(s);
    for (const e of units) {
        if (s.status !== 'playing')
            break;
        const u = e.unit;
        const st = unitStats(s, e);
        if (u.cd > 0)
            u.cd -= dt;
        if (u.silence > 0)
            continue;
        if (e.hero)
            tryHeroUltimate(s, e, st, units);
        if (s.status !== 'playing')
            break;
        if (u.cd <= 0) {
            const t = nearestTarget(s, cellCenter(e.cell), st.range);
            if (t) {
                const manaBefore = (_b = u.mana) !== null && _b !== void 0 ? _b : 0;
                attack(s, e, st, t);
                u.cd = st.interval;
                if (e.hero && s.status === 'playing' && manaBefore < e.def.ultimate.manaCost && u.mana >= e.def.ultimate.manaCost) {
                    tryHeroUltimate(s, e, st, units);
                }
            }
        }
    }
    s.monsters = s.monsters.filter((m) => m.alive);
    // 精英时限
    if (s.elite) {
        s.elite.timer -= dt;
        if (s.elite.timer <= 0) {
            const m = s.monsters.find((mm) => mm.uid === s.elite.uid);
            if (m) {
                m.alive = false;
                s.effects.push({ kind: 'poof', x: m.x, y: m.y, t: 0.35 });
            }
            s.monsters = s.monsters.filter((mm) => mm.alive);
            s.elite = null;
            pushEvent(s, 'toast', { text: '精英野怪逃跑了' });
        }
    }
    if (s.eliteCd > 0)
        s.eliteCd = Math.max(0, s.eliteCd - dt);
    // Boss 击杀倒计时
    if (s.boss) {
        s.boss.countdown -= dt;
        if (s.boss.countdown <= 0) {
            defeat(s, 'Boss 击杀倒计时结束');
            return;
        }
    }
    // 波次进度
    if (!s.barPaused) {
        s.waveTimer += dt;
        if (s.waveTimer + 1e-9 >= CONFIG.waves.interval) {
            if (s.boss) {
                s.waveTimer = CONFIG.waves.interval;
                s.barPaused = true; // 进度条走满且 Boss 未死：暂停，不进入下一波
            }
            else if (s.wave < CONFIG.rules.totalWaves) {
                const over = Math.max(0, s.waveTimer - CONFIG.waves.interval);
                startWave(s, s.wave + 1);
                s.waveTimer = over;
            }
            else {
                s.waveTimer = CONFIG.waves.interval;
            }
        }
    }
    // 存活怪物上限（不含 Boss 与精英）
    if (livingNormalCount(s) > CONFIG.waves.monsterCap) {
        defeat(s, '存活怪物超过 ' + CONFIG.waves.monsterCap);
        return;
    }
    checkVictory(s);
    if (isEnded(s))
        s.pendingLevelUps = 0; // 胜利或失败后不再弹升级选择
    // 升级奖励：胜负判定之后再弹，避免胜利或失败后继续弹选择
    else
        maybeOpenLevelChoice(s);
    // 视觉效果计时
    for (const f of s.floats) {
        f.t -= dt;
        f.y -= 24 * dt;
    }
    s.floats = s.floats.filter((f) => f.t > 0);
    for (const f of s.effects)
        f.t -= dt;
    s.effects = s.effects.filter((f) => f.t > 0);
    for (const p of s.projectiles) {
        p.t += dt;
        const m = s.monsters.find((mm) => mm.uid === p.tx);
        if (m) {
            p.tx2 = m.x;
            p.ty2 = m.y;
        }
    }
    s.projectiles = s.projectiles.filter((p) => p.t < p.dur);
}
// ---------- meta ----------
function metaBonusFromPoints(points) {
    return Math.min(CONFIG.meta.maxBonus, Math.floor((points || 0) / CONFIG.meta.pointsPerLevel));
}
const api = {
    CONFIG, MINION, HERO, EQUIP, AFFIX, BUFF, CELLS, LAYOUT, PATH,
    mulberry32, createGame, rnd, pick, uid, isBossWave, pushEvent, population, popCap, cellsAllOccupied, summonCost, sellPrice, emptyCells, countMinions, livingNormalCount, canSummon, rollQuality, newMinionUnit, placeMinion, summon, canMergeCell, mergeCell, sellMinion, moveCell, recipeStatus, craftHero, bagCount, addEquipment, makeLowEquip, itemName, sellEquipment, itemStats, addStats, mergeBag, findHeroByUid, equipFromBag, unequip, eliteAvailable, callElite, normalHp, waveCount, spawnMonster, startWave, spawnFromQueue, cellRect, cellCenter, pathPos, allUnits, unitStats, dealDamage, killMonster, onBossKilled, rollBuffChoices, applyBuff, xpToNext, isEnded, gainXp, maybeOpenLevelChoice, chooseLevelBuff, chooseBuff, checkVictory, defeat, applySlow, attack, applySlowToMaybe, projectileColor, unitPos, nearestTarget, silenceRandom, update, metaBonusFromPoints,
};
exports.default = api;
