"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PATH = exports.LAYOUT = exports.CELLS = exports.HERO_CARDS = exports.GENERAL_CARDS = exports.BUFF = exports.EQUIP = exports.HERO = exports.MINION = exports.CONFIG = void 0;
exports.newHeroUnit = newHeroUnit;
exports.mulberry32 = mulberry32;
exports.createGame = createGame;
exports.rnd = rnd;
exports.pick = pick;
exports.uid = uid;
exports.isBossWave = isBossWave;
exports.pushEvent = pushEvent;
exports.population = population;
exports.popCap = popCap;
exports.monsterCap = monsterCap;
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
exports.heroRecipeOrder = heroRecipeOrder;
exports.equipmentRecipeOrder = equipmentRecipeOrder;
exports.craftHero = craftHero;
exports.bagCount = bagCount;
exports.addEquipment = addEquipment;
exports.makeLowEquip = makeLowEquip;
exports.itemName = itemName;
exports.sellEquipment = sellEquipment;
exports.equipmentSalePrice = equipmentSalePrice;
exports.previewEquipmentMerge = previewEquipmentMerge;
exports.itemStats = itemStats;
exports.makeFinishedEquip = makeFinishedEquip;
exports.heroManaCost = heroManaCost;
exports.heroUltimateUnlocked = heroUltimateUnlocked;
exports.addStats = addStats;
exports.mergeBag = mergeBag;
exports.findHeroByUid = findHeroByUid;
exports.equipFromBag = equipFromBag;
exports.unequip = unequip;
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
exports.isEnded = isEnded;
exports.recordRewardKills = recordRewardKills;
exports.openKillReward = openKillReward;
exports.canRefreshLevelReward = canRefreshLevelReward;
exports.refreshLevelReward = refreshLevelReward;
exports.chooseKillReward = chooseKillReward;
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
exports.heroLevelFromPoints = heroLevelFromPoints;
exports.chooseHeroCard = chooseHeroCard;
// @ts-nocheck  —— 从浏览器版 js/logic.js 原样移植的 JavaScript 代码，保持逐行一致，不做类型标注。
// 游戏逻辑（不依赖引擎与 DOM）。从浏览器版 js/logic.js 原样移植，仅把全局挂载 / CommonJS 导出改为 ES 模块导出。
// 所有状态修改都通过这里的函数。
const Config_1 = require("./Config");
const BattleCards_1 = require("./BattleCards");
Object.defineProperty(exports, "GENERAL_CARDS", { enumerable: true, get: function () { return BattleCards_1.GENERAL_CARDS; } });
Object.defineProperty(exports, "HERO_CARDS", { enumerable: true, get: function () { return BattleCards_1.HERO_CARDS; } });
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
const BUFF = {};
exports.BUFF = BUFF;
[...CONFIG.buffs, ...BattleCards_1.GENERAL_CARDS].forEach((b) => { BUFF[b.id] = b; });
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
    var _a, _b;
    opts = opts || {};
    const relics = { ...(opts.relicBonuses || {}) };
    const seed = opts.seed != null ? opts.seed : Math.floor(Math.random() * 1e9);
    const s = {
        seed,
        rng: mulberry32(seed),
        time: 0,
        status: 'playing', // playing | buff | victory | defeat
        defeatReason: '',
        gold: CONFIG.economy.startGold + (relics.startGold || 0),
        relics,
        metaPopBonus: Math.max(0, Math.min(CONFIG.meta.maxBonus, opts.metaPopBonus || 0)),
        heroLevel: Math.max(1, Math.min(CONFIG.heroGrowth.maxLevel, Math.floor((_a = opts.heroLevel) !== null && _a !== void 0 ? _a : CONFIG.meta.startingUnitLevel))),
        heroLevels: opts.heroLevels || {},
        minionLevels: opts.minionLevels || {},
        minionLevel: Math.max(1, Math.min(15, Math.floor((_b = opts.minionLevel) !== null && _b !== void 0 ? _b : CONFIG.meta.startingUnitLevel))),
        tiles: new Array(CELLS).fill(null),
        periodicCards: [],
        reinforcementQueue: [],
        freeSummons: 0,
        teamWaveAttack: 0,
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
        killRewardProgress: 0,
        killRewardGoal: CONFIG.killRewards.firstKills,
        pendingKillRewards: 0,
        levelRewardRefreshes: 0,
        buffSource: null, // 'boss' | 'kills' | 'hero'：当前 3 选 1 的来源
        elite: null, // { uid, timer, total }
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
    var _a;
    return CONFIG.rules.basePopulation + s.metaPopBonus + 2 * (s.buffs.pop || 0) + (((_a = s.relics) === null || _a === void 0 ? void 0 : _a.population) || 0);
}
function monsterCap(s) { var _a; return CONFIG.waves.monsterCap + (((_a = s.relics) === null || _a === void 0 ? void 0 : _a.monsterCap) || 0); }
function cellsAllOccupied(s) { return s.cells.every((c) => !!c); }
function summonCost(s) {
    if (s.freeSummons > 0)
        return 0;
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
    var _a;
    const r = rnd(s);
    let rates = CONFIG.economy.summonRates;
    for (const stage of CONFIG.economy.summonRateStages) {
        if (!s.buffs.fixed_quality && s.wave >= stage.fromWave)
            rates = stage.rates;
    }
    // An added rare chance is taken from the ordinary pool, preserving 100% total probability.
    const rareBonus = Math.min(rates.white, ((_a = s.relics) === null || _a === void 0 ? void 0 : _a.rareRate) || 0);
    if (rareBonus)
        rates = { ...rates, white: rates.white - rareBonus, blue: rates.blue + rareBonus };
    let acc = 0;
    for (const q of CONFIG.qualities) {
        acc += rates[q];
        if (r < acc)
            return q;
    }
    return 'white';
}
function newMinionUnit(s, id) {
    var _a;
    const savedLevel = (_a = s.minionLevels) === null || _a === void 0 ? void 0 : _a[id];
    const level = savedLevel == null ? s.minionLevel
        : Math.min(15, Math.max(CONFIG.meta.startingUnitLevel, Math.floor(savedLevel)));
    return { uid: uid(s), cd: 0, silence: 0, attacks: 0, level };
}
function fullestPartialStack(s, id) {
    let best = -1, bestCount = 0;
    s.cells.forEach((c, i) => {
        if (c && c.kind === 'minion' && c.id === id && c.units.length < CONFIG.rules.maxStack) {
            if (c.units.length > bestCount) {
                best = i;
                bestCount = c.units.length;
            }
        }
    });
    return best;
}
// 优先并入数量最多的同类未满格。空格按列从左到右，同列从上到下。
function placeMinion(s, id) {
    const best = fullestPartialStack(s, id);
    if (best >= 0) {
        s.cells[best].units.push(newMinionUnit(s, id));
        return { cell: best, joined: true };
    }
    const empties = emptyCells(s);
    if (!empties.length)
        return null;
    const { cols } = CONFIG.rules;
    const cell = empties.reduce((first, i) => i % cols < first % cols ? i : first);
    s.cells[cell] = { kind: 'minion', id, units: [newMinionUnit(s, id)] };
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
    if (s.freeSummons > 0)
        s.freeSummons--;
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
    const stack = fullestPartialStack(s, next.id);
    const unit = newMinionUnit(s, next.id);
    const cell = stack < 0 ? i : stack;
    if (stack < 0) {
        s.cells[i] = { kind: 'minion', id: next.id, units: [unit] };
    }
    else {
        s.cells[stack].units.push(unit);
        s.cells[i] = null;
    }
    if (s.selected === i)
        s.selected = null;
    s.stats.merges++;
    pushEvent(s, 'merge', { cell, id: next.id });
    return { ok: true, id: next.id, cell };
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
function recipeStatus(s, heroId, counts = countMinions(s)) {
    var _a;
    const h = HERO[heroId];
    if (!h)
        return { ok: false, missing: [], cell: -1, stars: 0 };
    const cell = s.cells.findIndex(c => (c === null || c === void 0 ? void 0 : c.kind) === 'hero' && c.heroId === heroId);
    const stars = cell < 0 ? 0 : (_a = s.cells[cell].stars) !== null && _a !== void 0 ? _a : 1;
    const missing = [];
    for (const [id, n] of Object.entries(h.recipe)) {
        if ((counts[id] || 0) < n)
            missing.push(id);
    }
    const hasRoom = cell >= 0 || !cellsAllOccupied(s) || Object.entries(h.recipe).some(([id, n]) => { var _a; return ((_a = s.cells.find(c => (c === null || c === void 0 ? void 0 : c.kind) === 'minion' && c.id === id)) === null || _a === void 0 ? void 0 : _a.units.length) <= n; });
    return { ok: missing.length === 0 && hasRoom && stars < CONFIG.heroGrowth.maxStars, missing, cell, stars, hasRoom };
}
function heroRecipeOrder(s) {
    const counts = countMinions(s);
    return CONFIG.heroes.map((hero, index) => {
        const status = recipeStatus(s, hero.id, counts);
        const qualities = [];
        let total = 0;
        for (const [id, n] of Object.entries(hero.recipe)) {
            total += n;
            const have = Math.min(counts[id] || 0, n);
            const quality = CONFIG.qualities.indexOf(MINION[id].quality);
            for (let i = 0; i < have; i++)
                qualities.push(quality);
        }
        qualities.sort((a, b) => b - a);
        return { index, status, total, have: qualities.length, missing: total - qualities.length, qualities };
    }).sort((a, b) => {
        var _a, _b;
        const maxStars = CONFIG.heroGrowth.maxStars;
        const priority = Number(b.status.ok) - Number(a.status.ok)
            || Number(a.status.stars >= maxStars) - Number(b.status.stars >= maxStars)
            || a.missing - b.missing;
        if (priority)
            return priority;
        for (let i = 0; i < Math.max(a.qualities.length, b.qualities.length); i++) {
            const quality = ((_a = b.qualities[i]) !== null && _a !== void 0 ? _a : -1) - ((_b = a.qualities[i]) !== null && _b !== void 0 ? _b : -1);
            if (quality)
                return quality;
        }
        return a.index - b.index;
    });
}
function equipmentRecipeOrder(s) {
    const materialCounts = EquipmentRecipes_1.EQUIPMENT_MATERIALS.map(() => 0);
    for (const item of s.bag) {
        if ((item === null || item === void 0 ? void 0 : item.tier) !== 'low')
            continue;
        const index = (0, EquipmentRecipes_1.battleEquipmentArtwork)(item);
        if (index >= 0)
            materialCounts[index]++;
    }
    return EquipmentRecipes_1.EQUIPMENT_RECIPES.map((recipe, index) => {
        const [first, second] = recipe.materials;
        const ready = [materialCounts[first] > 0, materialCounts[second] > Number(first === second)];
        const have = ready.filter(Boolean).length;
        return { index, ready, have, total: ready.length, missing: ready.length - have };
    }).sort((a, b) => a.missing - b.missing || a.index - b.index);
}
function chooseHeroCard(s, id) {
    var _a;
    if (s.status !== 'herobuff' || !s.buffChoices.some(card => card.id === id))
        return { ok: false };
    const hero = s.cells[findHeroByUid(s, s.heroBuffUid)];
    if (!hero || ((_a = hero.cards) === null || _a === void 0 ? void 0 : _a.includes(id)))
        return { ok: false };
    hero.cards = [...(hero.cards || []), id];
    s.buffChoices = [];
    s.heroBuffUid = null;
    s.buffSource = null;
    s.status = 'playing';
    return { ok: true };
}
function craftHero(s, heroId) {
    const h = HERO[heroId];
    if (!h || s.status !== 'playing')
        return { ok: false };
    const st = recipeStatus(s, heroId);
    if (!st.ok) {
        const reason = st.stars >= CONFIG.heroGrowth.maxStars ? '已满星' : st.missing.length ? '材料不足' : '没有空格放置英雄';
        pushEvent(s, 'toast', { text: reason });
        return { ok: false, reason };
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
    if (st.cell >= 0) {
        const hero = cells[st.cell];
        hero.stars = st.stars + 1;
        s.cells = cells;
        if (s.selected != null && !cells[s.selected])
            s.selected = null;
        s.buffChoices = drawTierCards(s, BattleCards_1.HERO_CARDS.filter(card => { var _a; return !((_a = hero.cards) === null || _a === void 0 ? void 0 : _a.includes(card.id)); }));
        s.heroBuffUid = hero.uid;
        s.buffSource = 'hero';
        s.status = 'herobuff';
        pushEvent(s, 'herostar', { heroId, stars: hero.stars });
        return { ok: true, cell: st.cell, stars: hero.stars, upgraded: true };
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
    cells[target] = newHeroUnit(s, heroId);
    s.cells = cells;
    s.stats.heroes++;
    s.selected = null;
    pushEvent(s, 'hero', { heroId, cell: target });
    return { ok: true, cell: target };
}
function newHeroUnit(s, heroId) {
    var _a, _b;
    const level = Math.max(1, Math.min(CONFIG.heroGrowth.maxLevel, Math.floor((_b = (_a = s.heroLevels) === null || _a === void 0 ? void 0 : _a[heroId]) !== null && _b !== void 0 ? _b : s.heroLevel)));
    return { kind: 'hero', heroId, uid: uid(s), cd: 0, silence: 0, attacks: 0, equips: [], mana: 0, stars: 1, level };
}
const RECIPE = {
    BLOOD: 0, HEART: 1, STAR_BOW: 2, SPLIT: 3, ECHO: 4, DAWN: 5, DOUBLE_SPEAR: 6,
    CRIT_SPEED: 7, RECAST: 8, MANA_ON_HIT: 9, CROWD: 10, LONG_BOW: 11, CRIT_POWER: 12,
    LIGHTNING: 13, CONTROL: 14, BOX: 15, WAVE_MANA: 16, COLUMN_ATK: 17,
    MANA_PERCENT: 18, ROW_SPEED: 19, IMMUNITY: 20,
};
function recipeIndex(item) {
    return item.tier === 'high' ? (0, EquipmentRecipes_1.battleEquipmentArtwork)(item) - EquipmentRecipes_1.EQUIPMENT_MATERIALS.length : -1;
}
function equipmentCount(unit, recipe) {
    var _a;
    return ((_a = unit === null || unit === void 0 ? void 0 : unit.equips) === null || _a === void 0 ? void 0 : _a.filter(item => recipeIndex(item) === recipe).length) || 0;
}
function makeFinishedEquip(s, index) {
    if (index == null || index === RECIPE.BOX) {
        const candidates = EquipmentRecipes_1.EQUIPMENT_RECIPES.map((_, i) => i).filter(i => i !== RECIPE.BOX);
        index = pick(s, candidates);
    }
    const parts = EquipmentRecipes_1.EQUIPMENT_RECIPES[index].materials.map(i => CONFIG.equipment[i].id);
    return { uid: uid(s), tier: 'high', parts };
}
function gainGold(s, amount) {
    s.gold += amount * (s.buffs.fixed_quality ? 1 + BattleCards_1.CARD_VALUES.bountyGold : 1);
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
    const gold = equipmentSalePrice(s.bag[slot]);
    const remaining = s.bag.filter((item, index) => item && index !== slot);
    s.bag.fill(null);
    remaining.forEach((item, index) => { s.bag[index] = item; });
    s.gold += gold;
    return { ok: true, gold };
}
function equipmentSalePrice(item) {
    return item ? CONFIG.economy.equipmentSellPrice * (item.tier === 'high' ? 2 : 1) : 0;
}
function itemStats(item) {
    const out = {};
    if (!item)
        return out;
    for (const id of item.tier === 'low' ? [item.base] : item.parts) {
        if (EQUIP[id])
            addStats(out, EQUIP[id].stat, 1);
    }
    const effect = recipeIndex(item);
    if (effect === RECIPE.BLOOD)
        out.baseAtkBonus = (out.baseAtkBonus || 0) + (item.bloodBonus || 0);
    if (effect === RECIPE.CRIT_POWER)
        out.critDamage = 0.5;
    if (effect === RECIPE.CONTROL)
        out.controlBonus = 0.2;
    return out;
}
function addStats(out, stat, mul) {
    for (const [k, v] of Object.entries(stat))
        out[k] = (out[k] || 0) + v * mul;
    return out;
}
function mergeBag(s, a, b) {
    if (s.status !== 'playing' || a === b)
        return { ok: false };
    const ia = s.bag[a], ib = s.bag[b];
    if (!ia || !ib)
        return { ok: false };
    if (ia.tier !== 'low' || ib.tier !== 'low') {
        pushEvent(s, 'toast', { text: '成品装备不能再合成' });
        return { ok: false, reason: '成品装备不能再合成' };
    }
    const preview = previewEquipmentMerge(ia, ib);
    if (!preview)
        return { ok: false };
    s.bag[a] = null;
    s.bag[b] = makeFinishedEquip(s, recipeIndex(preview));
    pushEvent(s, 'equipmerge', { slot: b });
    return { ok: true, item: s.bag[b] };
}
function previewEquipmentMerge(first, second) {
    if (first === second || (first === null || first === void 0 ? void 0 : first.tier) !== 'low' || (second === null || second === void 0 ? void 0 : second.tier) !== 'low')
        return null;
    const result = { tier: 'high', parts: [first.base, second.base] };
    return recipeIndex(result) >= 0 ? result : null;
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
    if (s.status !== 'playing' || !item)
        return { ok: false };
    if (!hero || hero.kind !== 'hero') {
        pushEvent(s, 'toast', { text: '只能装备到英雄身上' });
        return { ok: false, reason: '只能装备到英雄身上' };
    }
    const materialSlot = item.tier === 'low' ? hero.equips.findIndex(equip => equip.tier === 'low') : -1;
    if (materialSlot >= 0) {
        const preview = previewEquipmentMerge(item, hero.equips[materialSlot]);
        if (!preview)
            return { ok: false };
        hero.equips[materialSlot] = makeFinishedEquip(s, recipeIndex(preview));
        pushEvent(s, 'equipmerge', { cell: cellIdx });
    }
    else {
        if (hero.equips.length >= CONFIG.rules.heroEquipSlots + Number(hasCard(hero, 'hero_slot'))) {
            pushEvent(s, 'toast', { text: '该英雄的装备孔已满' });
            return { ok: false, reason: '该英雄的装备孔已满' };
        }
        hero.equips.push(item);
    }
    hero.mana = Math.min(hero.mana || 0, heroManaCost(hero));
    s.bag[slot] = null;
    s.stats.equips++;
    pushEvent(s, 'equip', { cell: cellIdx });
    return { ok: true, merged: materialSlot >= 0 };
}
function unequip() {
    return { ok: false, reason: '已装上的装备不能卸下' };
}
// ---------- elite ----------
function spawnScheduledElite(s, w) {
    if (!CONFIG.elite.dropWeights[w] || s.elite)
        return;
    const hp = normalHp(w) * CONFIG.elite.hpMul;
    const m = spawnMonster(s, { type: 'elite', hp, speedMul: CONFIG.elite.speedMul, wave: w, physicalDefense: 10, magicDefense: 10 });
    s.elite = { uid: m.uid, timer: CONFIG.elite.killTime, total: CONFIG.elite.killTime };
    pushEvent(s, 'elite', { wave: w });
}
function awardEliteEquipment(s, wave) {
    const weights = CONFIG.elite.dropWeights[wave];
    if (!weights)
        return;
    const roll = rnd(s) * 100;
    const count = roll < weights[0] ? 1 : roll < weights[0] + weights[1] ? 2 : 3;
    let added = 0;
    for (let i = 0; i < count; i++) {
        if (addEquipment(s, makeLowEquip(s)))
            added++;
    }
    const discarded = count - added;
    const message = discarded ? '获得 ' + added + ' 件，背包满丢弃 ' + discarded + ' 件' : '精英掉落 ' + added + ' 件材料装备';
    pushEvent(s, 'toast', { text: message });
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
    var _a, _b;
    const m = {
        uid: uid(s),
        type: o.type,
        hp: o.hp,
        maxHp: o.hp,
        speedMul: (_a = o.speedMul) !== null && _a !== void 0 ? _a : 1,
        healPerSecond: (_b = o.healPerSecond) !== null && _b !== void 0 ? _b : (o.type === 'tank' ? o.hp * 0.01 : 0),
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
    var _a;
    s.wave = w;
    s.waveTimer = 0;
    s.barPaused = false;
    s.teamWaveAttack = 0;
    const balance = s.gold;
    const interest = Math.min(50, Math.floor(balance * 0.05));
    gainGold(s, CONFIG.economy.waveGoldBase + CONFIG.economy.waveGoldPerWave * w + 15 * (s.buffs.wavegold || 0)
        + (((_a = s.relics) === null || _a === void 0 ? void 0 : _a.waveGold) || 0)
        + (s.buffs.empty_gold || 0) * emptyCells(s).length * BattleCards_1.CARD_VALUES.emptyGold
        + (s.buffs.inventory_gold || 0) * bagCount(s) * BattleCards_1.CARD_VALUES.inventoryGold
        + (s.buffs.gold_interest || 0) * Math.min(BattleCards_1.CARD_VALUES.interestCap, Math.floor(balance * BattleCards_1.CARD_VALUES.interest)));
    for (const entry of allUnits(s)) {
        if (!entry.hero)
            continue;
        const unit = entry.unit;
        unit.teamHits = 0;
        if (entry.def.kind === 'goldfang' && unlocked(unit, 12) && interest > 0) {
            gainGold(s, interest);
            skillFx(s, 'coins', unitPos(entry), unitPos(entry), 0.65);
        }
        if (hasCard(unit, 'hero_wave_ult'))
            unit.freeWaveCast = true;
        const mana = 10 * equipmentCount(unit, RECIPE.WAVE_MANA);
        if (mana)
            restoreHeroMana(s, entry, mana);
    }
    for (const reward of s.periodicCards) {
        if (w < reward.next)
            continue;
        reward.next += reward.period;
        if (reward.id === 'equip_period')
            addEquipment(s, makeLowEquip(s));
        else
            s.reinforcementQueue.push({ minionId: pick(s, CONFIG.minions.filter(m => m.quality === 'green')).id });
    }
    deployReinforcements(s);
    pushEvent(s, 'wave', { wave: w });
    s.waveQueue = [];
    if (isBossWave(w)) {
        const b = CONFIG.bosses[w];
        const m = spawnMonster(s, { type: 'boss', hp: b.hp, speedMul: b.speedMul, wave: w, name: b.name, silenceEvery: b.silenceEvery, silenceCount: b.silenceCount, silenceDuration: b.silenceDuration, physicalDefense: 10, magicDefense: 10 });
        s.boss = { wave: w, uid: m.uid, countdown: b.killTime, total: b.killTime, name: b.name };
        s.bossKilled = false;
        pushEvent(s, 'boss', { wave: w, name: b.name });
    }
    else {
        spawnScheduledElite(s, w);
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
        spawnMonster(s, { type: 'tank', hp: base * W.tank.hpMul, speedMul: W.tank.speedMul, wave: q.wave, physicalDefense: 10, magicDefense: 5 });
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
function unlocked(unit, level) { var _a; return ((_a = unit.level) !== null && _a !== void 0 ? _a : 1) >= level; }
function heroUltimateUnlocked(unit) { return unlocked(unit, HERO[unit.heroId].ultimate.level); }
function star(unit) { var _a; return Math.max(1, Math.min(5, (_a = unit.stars) !== null && _a !== void 0 ? _a : 1)); }
function scaled(unit, values) { return values[star(unit) - 1]; }
function hasCard(unit, id) { var _a, _b; return (_b = (_a = unit.cards) === null || _a === void 0 ? void 0 : _a.includes(id)) !== null && _b !== void 0 ? _b : false; }
function unitStats(s, entry) {
    const d = entry.def;
    const baseAtk = d.atk;
    const baseAspd = 1 / d.interval;
    const modifiers = {
        baseAtkBonus: 0, atk: 0, atkBonus: 0.15 * (s.buffs.atk || 0),
        baseAspdBonus: 0, aspdFlat: 0, aspd: 0.12 * (s.buffs.aspd || 0),
        range: 0.5 * (s.buffs.range || 0), boss: d.bossBonus || 0, effect: 0, bounty: 0,
    };
    const u = entry.unit;
    const relics = s.relics || {};
    modifiers.baseAtkBonus += relics.attack || 0;
    modifiers.baseAspdBonus += relics.speed || 0;
    modifiers.critChance = relics.critRate || 0;
    modifiers.critDamage = relics.critDamage || 0;
    modifiers.procChance = relics.proc || 0;
    modifiers.boss += relics.bossDamage || 0;
    modifiers.baseAtkBonus += 0.1 * (Number(unlocked(u, 3)) + Number(unlocked(u, 15)));
    modifiers.baseAspdBonus += 0.1 * (Number(unlocked(u, 9)) + Number(unlocked(u, 15)));
    const tile = s.tiles[entry.cell];
    if (tile === 'attack')
        modifiers.baseAtkBonus += 0.20;
    if (tile === 'speed')
        modifiers.baseAspdBonus += 0.15;
    modifiers.atkBonus += s.teamWaveAttack + (s.buffs.bank_attack || 0) * Math.min(BattleCards_1.CARD_VALUES.bankAttackCap, s.gold * BattleCards_1.CARD_VALUES.bankAttack);
    if (s.buffs.unit_speed)
        modifiers.aspd += population(s) * BattleCards_1.CARD_VALUES.unitSpeed * s.buffs.unit_speed;
    if (s.buffs.hero_speed)
        modifiers.aspd += s.cells.filter(c => (c === null || c === void 0 ? void 0 : c.kind) === 'hero').length * BattleCards_1.CARD_VALUES.heroSpeed * s.buffs.hero_speed;
    modifiers.aspd += minionAuras(s).speed;
    if (!entry.hero && u.rageUntil > s.time)
        modifiers.aspd += 0.5;
    if (entry.hero) {
        for (const it of u.equips) {
            addStats(modifiers, itemStats(it), 1);
            if (recipeIndex(it) === RECIPE.DOUBLE_SPEAR && it.speedUntil > s.time)
                modifiers.baseAspdBonus += 0.5;
            if (recipeIndex(it) === RECIPE.CRIT_SPEED && it.speedUntil > s.time)
                modifiers.baseAspdBonus += 0.2;
        }
        const crowd = equipmentCount(u, RECIPE.CROWD);
        if (crowd) {
            const bonus = crowd * s.monsters.filter(m => m.alive).length * 0.002;
            modifiers.baseAtkBonus += bonus;
            modifiers.baseAspdBonus += bonus;
        }
        modifiers.range += equipmentCount(u, RECIPE.LONG_BOW) * (d.range >= 3.5 ? 0.5 : 1);
        modifiers.baseAtkBonus += (star(u) - 1) * CONFIG.heroGrowth.attackPerStar;
        if (hasCard(u, 'hero_mana_trade'))
            modifiers.baseAtkBonus += BattleCards_1.CARD_VALUES.manaAttack;
        if (hasCard(u, 'hero_crit_trade')) {
            modifiers.baseAtkBonus -= BattleCards_1.CARD_VALUES.critAttackPenalty;
            modifiers.critDamage = (modifiers.critDamage || 0) + BattleCards_1.CARD_VALUES.critDamage;
        }
        modifiers.baseAspdBonus += u.killSpeed || 0;
        if (u.rushUntil > s.time)
            modifiers.baseAspdBonus += BattleCards_1.CARD_VALUES.rushSpeed;
        if (d.kind === 'bloodblade')
            modifiers.baseAtkBonus += (u.bloodStacks || 0) * scaled(u, [0.01, 0.015, 0.02, 0.025, 0.03]);
        if (d.kind === 'goldfang')
            modifiers.baseAtkBonus += Math.min(50, Math.floor(s.gold / 10)) * 0.01 * star(u);
        if (d.kind === 'hawkeye')
            modifiers.boss += 0.2 * star(u);
        if (u.frenzyUntil > s.time)
            modifiers.baseAtkBonus += star(u);
        if (u.lastStandUntil > s.time) {
            modifiers.atkBonus += 0.2 * star(u);
            modifiers.aspd += 0.12 * star(u);
        }
        if (u.starBlessingUntil > s.time)
            modifiers.atkBonus += 0.2;
    }
    for (let i = 0; i < s.cells.length; i++) {
        const drum = s.cells[i];
        if ((drum === null || drum === void 0 ? void 0 : drum.kind) !== 'hero')
            continue;
        const adjacent = adjacentCells(entry.cell, i);
        if (adjacent && entry.cell % CONFIG.rules.cols === i % CONFIG.rules.cols)
            modifiers.baseAtkBonus += 0.20 * equipmentCount(drum, RECIPE.COLUMN_ATK);
        if (adjacent && entry.cell % CONFIG.rules.cols !== i % CONFIG.rules.cols)
            modifiers.baseAspdBonus += 0.10 * equipmentCount(drum, RECIPE.ROW_SPEED);
        if (drum.heroId !== 'h_wardrum')
            continue;
        if (adjacent)
            modifiers.aspd += scaled(drum, [0.05, 0.08, 0.11, 0.14, 0.17]);
        if ((adjacent || i === entry.cell) && drum.marchUntil > s.time)
            modifiers.aspd += scaled(drum, [0.15, 0.22, 0.29, 0.36, 0.43]);
    }
    const atk = (baseAtk + baseAtk * modifiers.baseAtkBonus + modifiers.atk) * (1 + modifiers.atkBonus);
    const aspd = (baseAspd + baseAspd * modifiers.baseAspdBonus + modifiers.aspdFlat) * (1 + modifiers.aspd);
    return { baseAtk, baseAspd, atk, aspd, interval: 1 / aspd, range: d.range + modifiers.range,
        boss: modifiers.boss, effect: modifiers.effect, bounty: modifiers.bounty,
        critChance: modifiers.critChance || 0, critDamage: 1 + (modifiers.critDamage || 0),
        procChance: modifiers.procChance || 0, controlBonus: modifiers.controlBonus || 0,
        controlReduction: Math.min(1, modifiers.controlReduction || 0),
        damageBonus: entry.hero && s.waveTimer < 5 ? 0.5 * equipmentCount(u, RECIPE.DAWN) : 0 };
}
function dealDamage(s, m, dmg, entry, st, type, critChance, context) {
    var _a, _b, _c, _d;
    if (type === void 0) { type = (_a = entry === null || entry === void 0 ? void 0 : entry.def) === null || _a === void 0 ? void 0 : _a.damageType; }
    if (critChance === void 0) { critChance = 0; }
    if (context === void 0) { context = 'skill'; }
    if (!m.alive)
        return false;
    const relics = s.relics || {};
    const armorBreak = minionAuras(s).armor + (m.armorBreakUntil > s.time ? m.armorBreak : 0);
    const defenseFactor = 1 - Math.min(1, relics.defenseDown || 0);
    const defense = type === 'physical' ? (m.physicalDefense || 0) * defenseFactor - armorBreak : type === 'magic' ? (m.magicDefense || 0) * defenseFactor : 0;
    if (context === 'ultimate')
        dmg += relics.ultimateFlat || 0;
    else if (context === 'basic')
        dmg *= 1 + (relics.basicDamage || 0);
    else
        dmg *= 1 + (relics.skillDamage || 0);
    let d = dmg * 100 / (100 + Math.max(0, defense || 0));
    if (type === 'physical')
        d *= 1 + (relics.physical || 0);
    if (type === 'magic')
        d *= 1 + (relics.magic || 0);
    if (m.stunUntil > s.time)
        d *= 1 + (relics.stunDamage || 0);
    d *= 1 + (st.damageBonus || 0);
    if (m.type === 'boss' || m.type === 'elite')
        d *= 1 + st.boss;
    if (m.type === 'boss')
        d *= 1 + 0.2 * (s.buffs.boss || 0);
    const markCell = m.breaker ? findHeroByUid(s, m.breaker.uid) : -1;
    if (type === 'physical' && ((_b = m.breaker) === null || _b === void 0 ? void 0 : _b.until) > s.time && markCell >= 0 && entry && adjacentCells(entry.cell, markCell))
        d *= 1.1;
    const u = entry === null || entry === void 0 ? void 0 : entry.unit;
    if (u && hasCard(u, 'hero_focus')) {
        u.focusStacks = u.focusTarget === m.uid ? Math.min(BattleCards_1.CARD_VALUES.focusCap, (u.focusStacks || 0) + 1) : 0;
        u.focusTarget = m.uid;
        d *= 1 + BattleCards_1.CARD_VALUES.focusStep * u.focusStacks;
    }
    if (u && hasCard(u, 'hero_heal_cut'))
        m.healReduction = Math.max(m.healReduction || 0, BattleCards_1.CARD_VALUES.healCut);
    if (context === 'basic' || context === 'skillBasic' || (context === 'ultimate' && equipmentCount(u, RECIPE.STAR_BOW)))
        critChance += st.critChance || 0;
    const didCrit = critChance > 0 && rnd(s) < Math.min(1, critChance);
    if (didCrit) {
        d *= 1 + ((_c = st.critDamage) !== null && _c !== void 0 ? _c : 1);
        for (const item of (u === null || u === void 0 ? void 0 : u.equips) || []) {
            if (recipeIndex(item) !== RECIPE.CRIT_SPEED || (item.speedReadyAt || 0) > s.time)
                continue;
            item.speedReadyAt = s.time + 3;
            item.speedUntil = s.time + 1.5;
        }
    }
    if (context === 'ultimate' && u && hasCard(u, 'hero_ult_hit') && rnd(s) < BattleCards_1.CARD_VALUES.ultChance)
        d *= 1 + BattleCards_1.CARD_VALUES.ultDamage;
    m.hp -= d;
    m.hit = 0.12;
    // 同一帧命中同一怪物的多段伤害合并显示，密集怪群上下错行，留出血条。
    const floating = s.floats.find(f => f.victim === m.uid && f.at === s.time);
    if (floating) {
        floating.amount += d;
        floating.text = String(Math.round(floating.amount));
        if (didCrit)
            floating.color = '#ffd34d';
    }
    else {
        const height = m.type === 'boss' ? 87 : m.type === 'elite' ? 70 : 39 + (m.uid % 2) * 16;
        s.floats.push({ x: m.x, y: m.y - height, text: String(Math.round(d)), t: 0.7, color: didCrit ? '#ffd34d' : '#ffffff',
            amount: d, at: s.time, victim: m.uid });
    }
    const bossFactor = m.type === 'boss' ? 0.5 : 1;
    const fraction = m.hp / m.maxHp;
    const executeCard = u && hasCard(u, 'hero_execute') && fraction < BattleCards_1.CARD_VALUES.execute * bossFactor;
    const executeSkill = ((_d = entry === null || entry === void 0 ? void 0 : entry.def) === null || _d === void 0 ? void 0 : _d.kind) === 'bloodblade' && unlocked(u, 12)
        && fraction < star(u) * 0.02 * bossFactor;
    if (m.hp <= 0 || executeCard || (executeSkill && rnd(s) < Math.min(1, 0.3 + (st.procChance || 0)))) {
        if (m.hp > 0)
            skillFx(s, 'execute', m, m, 0.44);
        m.hp = 0;
        killMonster(s, m, entry, st);
    }
    return didCrit;
}
function killMonster(s, m, entry, st) {
    var _a, _b;
    if (!m.alive)
        return;
    m.alive = false;
    s.stats.kills++;
    if ((_a = s.relics) === null || _a === void 0 ? void 0 : _a.killGold)
        gainGold(s, s.relics.killGold);
    if (m.type === 'boss') {
        gainGold(s, CONFIG.economy.bossKillGold);
        onBossKilled(s, m);
    }
    else if (m.type === 'elite') {
        if (((_b = s.elite) === null || _b === void 0 ? void 0 : _b.uid) === m.uid) {
            s.elite = null;
            awardEliteEquipment(s, m.wave);
        }
    }
    else {
        gainGold(s, CONFIG.economy.killGold + (s.buffs.killgold || 0));
    }
    if (CONFIG.killRewards.monsterTypes.includes(m.type))
        recordRewardKills(s, 1);
    if (entry && entry.hero && st && st.bounty)
        s.gold += Math.round(st.bounty);
    if (entry === null || entry === void 0 ? void 0 : entry.hero) {
        const u = entry.unit;
        if (entry.def.kind === 'bloodblade' && (u.bloodStacks || 0) < 100) {
            u.bloodStacks = (u.bloodStacks || 0) + 1;
            skillFx(s, 'blood', m, unitPos(entry), 0.42);
        }
        if (entry.def.kind === 'goldfang' && rnd(s) < 0.1 * star(u) + (st.procChance || 0)) {
            gainGold(s, 1);
            skillFx(s, 'coins', m, m, 0.65);
        }
        if (hasCard(u, 'hero_gold') && rnd(s) < 0.2)
            gainGold(s, 1);
        if (hasCard(u, 'hero_kill_speed'))
            u.killSpeed = Math.min(BattleCards_1.CARD_VALUES.killSpeedCap, (u.killSpeed || 0) + BattleCards_1.CARD_VALUES.killSpeed);
        if (hasCard(u, 'hero_kill_rush') && (u.rushReadyAt || 0) <= s.time) {
            u.rushReadyAt = s.time + BattleCards_1.CARD_VALUES.rushCooldown;
            u.rushUntil = s.time + BattleCards_1.CARD_VALUES.rushTime;
        }
        for (const item of u.equips || []) {
            if (recipeIndex(item) === RECIPE.BLOOD)
                item.bloodBonus = Math.min(0.8, (item.bloodBonus || 0) + 0.005);
        }
    }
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
    pushEvent(s, 'waveclear', { wave: w });
    s.buffChoices = drawTierCards(s, eligibleLevelCards(s, [], true));
    s.levelRewardRefreshes = 1;
    s.buffSource = 'boss';
    s.status = 'buff';
}
function canClaimBuff(s, card) {
    if (!card || (card.oncePerRun && s.buffs[card.id]))
        return false;
    return card.id !== 'special_tile' || s.tiles.some(tile => !tile);
}
function drawTierCards(s, eligible) {
    const pools = BattleCards_1.CARD_TIER_WEIGHTS.map(({ tier, weight }) => ({
        weight, cards: eligible.filter(card => card.tier === tier),
    })).filter(pool => pool.cards.length >= 3);
    if (!pools.length)
        return [];
    const total = pools.reduce((sum, pool) => sum + pool.weight, 0);
    let roll = rnd(s) * total;
    let selected = pools[pools.length - 1];
    for (const pool of pools) {
        if (roll < pool.weight) {
            selected = pool;
            break;
        }
        roll -= pool.weight;
    }
    const choices = [];
    while (choices.length < 3) {
        choices.push(selected.cards.splice(Math.floor(rnd(s) * selected.cards.length), 1)[0]);
    }
    return choices;
}
function rollBuffChoices(s, excluded = []) {
    return assignLevelCardTargets(s, drawTierCards(s, eligibleLevelCards(s, excluded)));
}
function eligibleLevelCards(s, excluded, bossOnly = false) {
    const general = BattleCards_1.GENERAL_CARDS.filter(card => (!bossOnly || card.tier === 3)
        && !excluded.includes(card.id) && canClaimBuff(s, card));
    if (bossOnly)
        return general;
    const heroes = s.cells.filter(unit => (unit === null || unit === void 0 ? void 0 : unit.kind) === 'hero');
    return [...general, ...BattleCards_1.HERO_CARDS.filter(card => !excluded.includes(card.id))
            .map(card => ({ ...card, eligibleHeroes: heroes.filter(hero => { var _a; return !((_a = hero.cards) === null || _a === void 0 ? void 0 : _a.includes(card.id)); }) }))
            .filter(card => card.eligibleHeroes.length > 0)];
}
function assignLevelCardTargets(s, choices) {
    return choices.map(card => {
        if (!card.eligibleHeroes)
            return card;
        const { eligibleHeroes, ...offer } = card;
        return { ...offer, targetUid: pick(s, eligibleHeroes).uid };
    });
}
function deployReinforcements(s) {
    const pending = [];
    for (const reward of s.reinforcementQueue) {
        if (population(s) >= popCap(s) || !placeMinion(s, reward.minionId))
            pending.push(reward);
    }
    s.reinforcementQueue = pending;
}
function applyBuff(s, buffId) {
    const card = BUFF[buffId];
    if (!canClaimBuff(s, card))
        return false;
    s.buffs[buffId] = (s.buffs[buffId] || 0) + 1;
    if (card === null || card === void 0 ? void 0 : card.minionQuality) {
        const candidates = CONFIG.minions.filter(minion => minion.quality === card.minionQuality);
        const n = card.randomQuantity ? Math.floor(rnd(s) * 3) : 1;
        for (let i = 0; i < n; i++) {
            s.reinforcementQueue.push({ minionId: pick(s, candidates).id });
        }
        deployReinforcements(s);
    }
    else if (buffId === 'randequip' || buffId === 'material_roll') {
        const count = buffId === 'randequip' ? 1 : Math.floor(rnd(s) * 3);
        for (let i = 0; i < count; i++) {
            const item = makeLowEquip(s);
            const got = addEquipment(s, item);
            pushEvent(s, 'randequip', { name: itemName(item), got });
        }
    }
    else if (buffId === 'finished_equip')
        addEquipment(s, makeFinishedEquip(s));
    else if (buffId === 'special_tile') {
        const candidates = s.tiles.map((tile, i) => tile ? -1 : i).filter(i => i >= 0);
        if (candidates.length)
            s.tiles[pick(s, candidates)] = rnd(s) < 0.5 ? 'attack' : 'speed';
    }
    else if (buffId === 'equip_period' || buffId === 'minion_period') {
        const period = buffId === 'equip_period' ? BattleCards_1.CARD_VALUES.equipmentPeriod : BattleCards_1.CARD_VALUES.minionPeriod;
        s.periodicCards.push({ id: buffId, period, next: s.wave + period });
    }
    else if (buffId === 'double_gold')
        s.gold *= 2;
    else if (buffId === 'reroll_bag')
        s.bag = s.bag.map(item => !item ? null : item.tier === 'low' ? makeLowEquip(s) : makeFinishedEquip(s));
    else if (buffId === 'free_summons') {
        s.gold = 0;
        s.freeSummons += BattleCards_1.CARD_VALUES.freeSummons;
    }
    return true;
}
// ---------- 击杀奖励 ----------
function isEnded(s) { return s.status === 'victory' || s.status === 'defeat'; }
function recordRewardKills(s, count) {
    if (isEnded(s))
        return;
    s.killRewardProgress += count;
    while (s.killRewardProgress >= s.killRewardGoal) {
        s.killRewardProgress -= s.killRewardGoal;
        s.killRewardGoal = CONFIG.killRewards.repeatKills;
        s.pendingKillRewards++;
        pushEvent(s, 'killRewardReady', {});
    }
}
// 点领取后才抽选项，并暂停战斗。
function openKillReward(s) {
    if (s.status !== 'playing' || s.pendingKillRewards <= 0)
        return false;
    const choices = rollBuffChoices(s);
    if (!choices.length)
        return false;
    s.pendingKillRewards--;
    s.buffChoices = choices;
    s.levelRewardRefreshes = 1;
    s.buffSource = 'kills';
    s.status = 'killbuff';
    return true;
}
function refreshCandidates(s) {
    return eligibleLevelCards(s, s.buffChoices.map(buff => buff.id), s.status === 'buff');
}
function canRefreshLevelReward(s) {
    if ((s.status !== 'killbuff' && s.status !== 'buff') || s.levelRewardRefreshes <= 0)
        return false;
    const pool = refreshCandidates(s);
    return BattleCards_1.CARD_TIER_WEIGHTS.some(({ tier }) => pool.filter(card => card.tier === tier).length >= 3);
}
function refreshLevelReward(s) {
    if (!canRefreshLevelReward(s))
        return false;
    const choices = drawTierCards(s, refreshCandidates(s));
    s.buffChoices = assignLevelCardTargets(s, choices);
    s.levelRewardRefreshes--;
    return true;
}
// 击杀奖励 3 选 1：选完继续当前战斗，绝不推进波次
function chooseKillReward(s, buffId) {
    var _a;
    if (s.status !== 'killbuff')
        return { ok: false };
    const offer = s.buffChoices.find(card => card.id === buffId);
    if (!offer)
        return { ok: false };
    if (offer.targetUid != null) {
        const hero = s.cells[findHeroByUid(s, offer.targetUid)];
        if (!hero || ((_a = hero.cards) === null || _a === void 0 ? void 0 : _a.includes(buffId)))
            return { ok: false };
        hero.cards = [...(hero.cards || []), buffId];
    }
    else if (!applyBuff(s, buffId))
        return { ok: false };
    s.levelRewardRefreshes = 0;
    s.buffChoices = [];
    s.buffSource = null;
    s.status = 'playing';
    checkVictory(s);
    return { ok: true };
}
// Boss 后的 3 选 1：选择后进入下一波
function chooseBuff(s, buffId) {
    if (s.status !== 'buff')
        return { ok: false };
    if (!s.buffChoices.some((b) => b.id === buffId))
        return { ok: false };
    if (!applyBuff(s, buffId))
        return { ok: false };
    s.levelRewardRefreshes = 0;
    s.buffChoices = [];
    s.buffSource = null;
    s.status = 'playing';
    if (s.wave < CONFIG.rules.totalWaves)
        startWave(s, s.wave + 1);
    return { ok: true };
}
function checkVictory(s) {
    if (s.status !== 'playing')
        return;
    if (s.wave >= CONFIG.rules.totalWaves && s.bossKilled && !s.boss) {
        const remaining = s.monsters.some((m) => m.alive && m.type !== 'elite') || s.waveQueue.length > 0;
        if (!remaining) {
            s.status = 'victory';
            s.pendingKillRewards = 0; // 结算时清空待领次数
            s.buffChoices = [];
            pushEvent(s, 'waveclear', { wave: s.wave });
            pushEvent(s, 'victory', {});
        }
    }
}
function defeat(s, reason) {
    if (s.status === 'victory' || s.status === 'defeat')
        return;
    s.status = 'defeat';
    s.pendingKillRewards = 0; // 结算时清空待领次数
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
function minionAuras(s) {
    let armor = 0, slow = 0, speed = 0;
    for (const cell of s.cells) {
        if ((cell === null || cell === void 0 ? void 0 : cell.kind) !== 'minion')
            continue;
        if (cell.id === 'p_cross' || cell.id === 'o_wind')
            speed = 0.05;
        if (cell.id === 'p_blast' || cell.id === 'o_mount') {
            armor = Math.max(armor, cell.id === 'p_blast' && cell.units.some(u => unlocked(u, 12)) ? 7.5 : 5);
        }
        if (cell.id === 'p_frost' || cell.id === 'o_star')
            slow = Math.max(slow, cell.units.some(u => unlocked(u, 12)) ? 0.075 : 0.05);
    }
    return { armor, slow, speed };
}
// 只记录这次结算的坐标快照。死亡、换位和后续攻击不会改写已发出的特效。
function skillFx(s, key, from, to, dur, radius = 0, delay = 0) {
    const effect = {
        kind: 'skill', key, x0: from.x, y0: from.y, x: to.x, y: to.y, dur, t: dur + delay,
        radius: radius * LAYOUT.cell, points: [],
    };
    // 出手前的等待与动作使用同一时钟，避免创建特效的这一帧提前扣掉 dt。
    if (delay > 0)
        effect.endAt = s.time + delay + dur;
    s.effects.push(effect);
    return effect;
}
function chainedHit(s, target, radius, count, hit, includeFirst = false) {
    const seen = new Set([target]);
    let origin = target;
    if (includeFirst && target.alive) {
        hit(target);
        count--;
    }
    while (count-- > 0) {
        const next = nearbyEnemies(s, origin, radius, Infinity).find(m => !seen.has(m));
        if (!next)
            break;
        seen.add(next);
        skillFx(s, 'arc', origin, next, 0.26, 0, 0.09 + (seen.size - 2) * 0.065);
        hit(next);
        origin = next;
    }
}
function minionAttack(s, entry, st, target, shot) {
    const u = entry.unit, id = entry.def.id;
    const lv6 = unlocked(u, 6), lv12 = unlocked(u, 12);
    const center = cellCenter(entry.cell);
    const proc = (key, dur, radius = 0, delay = 0.08, to = target) => {
        u.attackPose.power = true;
        return skillFx(s, key, unitPos(entry), to, dur, radius, delay);
    };
    const hit = (enemy, pct) => dealDamage(s, enemy, st.atk * pct, entry, st);
    const roll = chance => rnd(s) < Math.min(1, chance + (st.procChance || 0));
    const wasSlowed = target.slowT > 0;
    let primary = 1;
    const ice = id === 'b_ice' && roll(0.12);
    const hammer = id === 'b_hammer' && roll(lv12 ? 0.20 : 0.12);
    const pierce = id === 'p_cross' && u.attacks % (lv6 ? 3 : 4) === 0;
    if (ice)
        primary = 1.5;
    if (hammer)
        primary = 3;
    if (pierce)
        primary = lv12 ? 2.25 : 1.5;
    if (id === 'o_mount' && lv6 && roll(0.1)) {
        target.armorBreak = 20;
        target.armorBreakUntil = s.time + 3;
        proc('shatter', 0.48);
    }
    dealDamage(s, target, st.atk * primary, entry, st, entry.def.damageType, 0, ice || hammer || pierce ? 'skillBasic' : 'basic');
    if (ice) {
        proc('iceShot', 0.42, 0, 0);
        if (target.alive)
            applySlow(target, { pct: 0.30, duration: 1 }, 0);
    }
    if (id === 'b_ice' && lv6 && wasSlowed && target.alive) {
        proc('iceBreak', 0.35, 0, 0.21);
        hit(target, lv12 ? 0.75 : 0.5);
    }
    if (hammer) {
        proc('hammer', 0.4);
        stunEnemy(s, target, lv6 ? 0.75 : 0.5);
    }
    if (id === 'w_axe' && lv6 && roll(0.05)) {
        gainGold(s, lv12 ? 10 : 5);
        proc('coins', 0.65);
    }
    if (id === 'w_bow' && lv6 && target.alive && roll(lv12 ? 0.5 : 0.2)) {
        shot.volley = true;
        u.attackPose.power = true;
        hit(target, 0.5);
    }
    if (id === 'w_fire' && lv6) {
        const radius = lv12 ? 0.75 : 0.5;
        proc('sonic', 0.34, radius, 0.18);
        for (const enemy of nearbyEnemies(s, target, radius, 2, target))
            hit(enemy, 0.8);
    }
    if (id === 'b_thunder')
        chainedHit(s, target, 1, lv12 ? 2 : 1, enemy => { u.attackPose.power = true; hit(enemy, lv6 ? 0.75 : 0.5); });
    if (id === 'p_blast' && roll(0.1)) {
        proc('blast', 0.38, 0.75);
        if (lv6)
            proc('blast', 0.38, 0.75, 0.25).second = true;
        for (const enemy of nearbyEnemies(s, target, 0.75, 4))
            hit(enemy, 2);
        if (lv6)
            for (const enemy of nearbyEnemies(s, target, 0.75, 4))
                hit(enemy, 1);
    }
    if (pierce) {
        const dx = target.x - center.x, dy = target.y - center.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 0) {
            const linedUp = nearbyEnemies(s, center, st.range, Infinity, target).filter(enemy => {
                const x = enemy.x - center.x, y = enemy.y - center.y;
                return (dx * x + dy * y) / distance > distance && Math.abs(dx * y - dy * x) / distance <= LAYOUT.cell * 0.25;
            });
            const pierced = linedUp.slice(0, 2);
            const reach = Math.max(distance, ...pierced.map(m => Math.hypot(m.x - center.x, m.y - center.y))) + 14;
            proc('pierce', 0.34, 0, 0.03, { x: center.x + dx * reach / distance, y: center.y + dy * reach / distance });
            shot.piercing = true;
            for (const enemy of pierced)
                hit(enemy, primary);
        }
    }
    if (id === 'o_wind') {
        if (roll(0.30)) {
            const extra = nearbyEnemies(s, center, st.range, lv12 ? 4 : 3, target);
            for (const [i, enemy] of extra.entries()) {
                proc('splitShell', 0.48, 0, 0.025 * i, enemy).bend = i % 2 ? 1 : -1;
                hit(enemy, 0.60);
            }
        }
        if (lv6 && roll(0.10)) {
            u.rageUntil = s.time + 3;
            proc('rage', 0.5, 0, 0, unitPos(entry));
        }
    }
    if (id === 'o_mount' && roll(0.10)) {
        proc('quake', 0.58, 1, 0.14);
        for (const enemy of nearbyEnemies(s, target, 1, 4)) {
            hit(enemy, 3.5);
            stunEnemy(s, enemy, lv12 ? 1.5 : 1);
        }
    }
    if ((id === 'p_frost' || id === 'o_star') && roll(0.10)) {
        const wind = id === 'p_frost';
        const kind = wind ? 'minionWind' : 'minionStars';
        const existing = s.heroEffects.find(effect => effect.kind === kind && effect.entry.unit === u);
        const field = existing || { kind, nextAt: s.time };
        Object.assign(field, {
            x: target.x, y: target.y, entry, stats: st, startedAt: s.time,
            radius: wind ? 0.75 : 1, ticks: wind && lv6 ? 4 : 3,
            pct: wind ? 0.7 : lv12 ? 3.3 : 2.2,
        });
        u.attackPose.power = true;
        if (!existing && tickHeroEffect(s, field))
            s.heroEffects.push(field);
    }
}
// 英雄八帧普攻的总时长、出手帧（从 0 开始）和远程弹道起点相对格子中心的偏移。
const HERO_ATTACK_TIMING = {
    bloodblade: [0.44, 3], berserker: [0.35, 3], thunder: [0.41, 3], nightmare: [0.38, 3],
    frostsong: [0.45, 3, 21, -7], fireling: [0.32, 3, 20, -2],
    wardrum: [0.44, 3, 20, -6], goldfang: [0.42, 3, 15, -16],
    hawkeye: [0.40, 4, 17, -13], shadowbow: [0.36, 3, 22, -8],
    starprayer: [0.48, 3, 19, -12], void: [0.50, 4, 18, -6],
};
function attackPose(s, entry, st, target) {
    var _a;
    const center = unitPos(entry);
    const facing = Math.sign(target.x - center.x) || ((_a = entry.unit.attackPose) === null || _a === void 0 ? void 0 : _a.facing) || 1;
    if (!entry.hero)
        return { at: s.time, facing, interval: st.interval, origin: { x: center.x, y: center.y - 10 } };
    const [seconds, frame, dx = 0, dy = 0] = HERO_ATTACK_TIMING[entry.def.kind];
    const duration = Math.min(seconds, st.interval * 0.85);
    return { at: s.time, facing, duration, release: duration * frame / 8,
        origin: { x: center.x + facing * dx, y: center.y + dy } };
}
function attack(s, entry, st, target) {
    const d = entry.def;
    const u = entry.unit;
    u.attackPose = attackPose(s, entry, st, target);
    const from = u.attackPose.origin;
    const shot = {
        x: from.x, y: from.y, tx: target.uid, tx2: target.x, ty2: target.y, t: 0,
        dur: d.kind === 'bow' ? Math.min(0.42, st.interval * 0.8) : 0.28,
        melee: d.range < 2, color: projectileColor(d), x0: from.x, y0: from.y, kind: d.kind,
    };
    if (entry.hero) {
        shot.startAt = s.time + (shot.melee ? 0 : u.attackPose.release);
        shot.t = s.time - shot.startAt;
        shot.dur = shot.melee ? u.attackPose.release : 0.18;
    }
    s.projectiles.push(shot);
    u.attacks = (u.attacks || 0) + 1;
    if (entry.hero)
        heroAttack(s, entry, st, target);
    else
        minionAttack(s, entry, st, target, shot);
    assistWardrum(s, entry, target);
}
function applySlowToMaybe() { }
function heroManaCost(hero) {
    const cost = HERO[hero.heroId].ultimate.manaCost;
    const flat = (hero.equips || []).reduce((sum, item) => sum + (itemStats(item).manaFlat || 0), 0);
    return Math.max(1, (cost - flat) * (1 - Math.min(0.9, 0.1 * equipmentCount(hero, RECIPE.MANA_PERCENT))));
}
function heroManaRoom(entry) {
    return Math.max(0, heroManaCost(entry.unit) - (entry.unit.mana || 0));
}
function restoreHeroMana(s, entry, amount, transfer = false, fromClock = false) {
    const u = entry.unit;
    if (u.frenzyUntil > s.time || hasCard(u, 'hero_mana_clock') !== fromClock)
        return 0;
    if (!transfer && !fromClock) {
        for (const ally of s.cells) {
            if ((ally === null || ally === void 0 ? void 0 : ally.heroId) !== 'h_starprayer')
                continue;
            const cell = findHeroByUid(s, ally.uid);
            if (adjacentCells(cell, entry.cell))
                amount *= 1 + 0.1 * star(ally);
        }
    }
    if (hasCard(u, 'hero_mana_trade'))
        amount *= 1 - BattleCards_1.CARD_VALUES.manaPenalty;
    const gained = Math.min(Math.max(0, amount), heroManaRoom(entry));
    u.mana = (u.mana || 0) + gained;
    return gained;
}
function stunEnemy(s, m, duration, controlBonus = 0) {
    if (!m.alive || m.type === 'boss' || m.type === 'elite')
        return false;
    m.stunUntil = Math.max(m.stunUntil || 0, s.time + duration * (1 + controlBonus));
    return true;
}
function addChill(s, m, source) {
    if (!m.alive)
        return;
    m.chill = (m.chill || 0) + 1;
    if (m.chill < 5)
        return;
    m.chill = 0;
    if (stunEnemy(s, m, 1, source ? 0.2 * equipmentCount(source.unit, RECIPE.CONTROL) : 0)) {
        m.frozenUntil = m.stunUntil;
        skillFx(s, 'iceBreak', m, m, 0.4);
        if ((source === null || source === void 0 ? void 0 : source.def.kind) === 'frostsong' && unlocked(source.unit, 12))
            m.spreadChill = true;
    }
}
function applyBurn(s, target, entry, stats) {
    if (!target.alive)
        return;
    const existing = target.burning;
    const field = existing || { kind: 'burn', target, nextAt: s.time + 1 };
    Object.assign(field, { entry, stats, pct: scaled(entry.unit, [0.25, 0.4, 0.55, 0.7, 0.85]), ticks: 3 });
    if (!existing) {
        target.burning = field;
        s.heroEffects.push(field);
    }
}
function heroAttack(s, entry, st, target) {
    var _a, _b, _c, _d;
    const u = entry.unit, kind = entry.def.kind;
    const center = cellCenter(entry.cell);
    let pct = hasCard(u, 'hero_attack') ? 1.2 : 1;
    let crit = hasCard(u, 'hero_crit4') && u.attacks % 4 === 0 ? 1 : 0;
    if (hasCard(u, 'hero_first_hit')) {
        (_a = u.attackedTargets) !== null && _a !== void 0 ? _a : (u.attackedTargets = new Set());
        if (!u.attackedTargets.has(target.uid)) {
            u.attackedTargets.add(target.uid);
            pct *= 1 + BattleCards_1.CARD_VALUES.firstHit;
        }
    }
    if (u.afterCast) {
        pct *= 1 + BattleCards_1.CARD_VALUES.afterCast;
        u.afterCast = false;
    }
    if (hasCard(u, 'hero_team_attack')) {
        u.teamHits = (u.teamHits || 0) + 1;
        if (u.teamHits % BattleCards_1.CARD_VALUES.teamAttacks === 0)
            s.teamWaveAttack += BattleCards_1.CARD_VALUES.teamAttack;
    }
    const extraPct = hasCard(u, 'hero_life_damage') && rnd(s) < BattleCards_1.CARD_VALUES.lifeChance ? target.hp * BattleCards_1.CARD_VALUES.lifeDamage : 0;
    const roll = chance => rnd(s) < Math.min(1, chance + st.procChance);
    const proc = (key, dur, radius = 0, to = target, delay = 0) => {
        u.attackPose.power = true;
        return skillFx(s, key, u.attackPose.origin, to, dur, radius, u.attackPose.release + delay);
    };
    const swing = kind === 'berserker' && roll(0.1);
    const deadly = kind === 'bloodblade' && roll(0.1);
    if (deadly)
        pct *= 2 * star(u);
    if (swing)
        pct *= star(u);
    if (kind === 'hawkeye') {
        u.lockHits = u.lockUid === target.uid ? u.lockHits + 1 : 1;
        u.lockUid = target.uid;
        pct *= 1 + Math.min(10, u.lockHits - 1) * 0.02 * star(u);
        if (u.lockHits > 1)
            proc('lock', 0.45).weak = u.lockHits > 5 && unlocked(u, 12);
        if (u.lockHits > 5 && unlocked(u, 12))
            crit += 0.3;
    }
    const arrowCrit = kind === 'shadowbow' ? scaled(u, [0.05, 0.08, 0.11, 0.14, 0.17]) : 0;
    const splitBonus = u.extraSplit || 0;
    const wasDebuffed = target.slowT > 0 || target.frozenUntil > s.time;
    const wasBurning = !!target.burning;
    const primaryCrit = dealDamage(s, target, st.atk * pct, entry, st, entry.def.damageType, crit + arrowCrit, deadly || swing ? 'skillBasic' : 'basic');
    restoreHeroMana(s, entry, CONFIG.heroMana.onAttack + (kind === 'thunder' ? star(u) : 0) + equipmentCount(u, RECIPE.MANA_ON_HIT));
    if (extraPct)
        dealDamage(s, target, extraPct, entry, st);
    if (hasCard(u, 'hero_stun') && roll(BattleCards_1.CARD_VALUES.stunChance))
        stunEnemy(s, target, BattleCards_1.CARD_VALUES.stunTime, st.controlBonus);
    attackEquipment(s, entry, st, target);
    const hit = (m, multiplier, chance = 0) => dealDamage(s, m, st.atk * multiplier, entry, st, entry.def.damageType, chance);
    const around = (count = Infinity) => nearbyEnemies(s, target, 1, count, target);
    if (deadly) {
        proc('deadly', 0.32);
        if (shouldRecast(s, u)) {
            proc('deadly', 0.32, 0, target, 0.19).second = true;
            hit(target, pct);
        }
    }
    if (swing)
        repeatSkill(s, u, () => {
            proc('sweep', 0.35, 1);
            around().forEach(m => hit(m, pct));
        }, () => {
            proc('sweep', 0.35, 1, target, 0.2).second = true;
            for (const m of [target, ...around()])
                hit(m, pct);
        });
    if (kind === 'thunder' && roll(0.15))
        repeatSkill(s, u, () => {
            for (const m of nearbyEnemies(s, center, st.range, 3)) {
                proc('arc', 0.34, 0, m);
                hit(m, star(u));
            }
        });
    if (kind === 'nightmare') {
        if (u.darkStrike) {
            u.darkStrike = false;
            proc('eclipse', 0.5, 1);
            repeatSkill(s, u, () => { for (const m of [target, ...around(2)])
                hit(m, scaled(u, [0.8, 1.2, 1.6, 2, 2.4])); });
        }
        if (((_b = u.drainReadyAt) !== null && _b !== void 0 ? _b : 0) <= s.time) {
            const donors = allUnits(s).filter(e => e.hero && adjacentCells(e.cell, entry.cell) && e.unit.mana > 0)
                .sort((a, b) => b.unit.mana - a.unit.mana || a.cell - b.cell);
            const donor = (_c = donors[0]) === null || _c === void 0 ? void 0 : _c.unit;
            if (donor) {
                const gained = restoreHeroMana(s, entry, Math.min(star(u), donor.mana), true);
                if (gained > 0) {
                    u.attackPose.power = true;
                    skillFx(s, 'drain', unitPos(donors[0]), center, 0.52);
                    donor.mana -= gained;
                    u.drainReadyAt = s.time + 1;
                    u.drainProgress = (u.drainProgress || 0) + gained;
                    if (u.drainProgress >= 10) {
                        u.darkStrike = true;
                        u.drainProgress -= 10;
                    }
                    (_d = u.drained) !== null && _d !== void 0 ? _d : (u.drained = {});
                    u.drained[donor.uid] = (u.drained[donor.uid] || 0) + gained;
                }
            }
        }
    }
    if (kind === 'frostsong') {
        if (wasDebuffed) {
            if (target.alive)
                proc('iceSpike', 0.37, 0, target, 0.13);
            repeatSkill(s, u, () => hit(target, 0.5 * star(u)));
        }
        repeatSkill(s, u, () => addChill(s, target, entry));
    }
    if (kind === 'fireling') {
        repeatSkill(s, u, () => applyBurn(s, target, entry, st));
        if (wasBurning && u.attacks % 3 === 0)
            repeatSkill(s, u, () => {
                u.attackPose.power = true;
                for (const m of around(3)) {
                    skillFx(s, 'ember', target, m, 0.36, 0, 0.1);
                    applyBurn(s, m, entry, st);
                }
            });
    }
    if (kind === 'shadowbow') {
        repeatSkill(s, u, () => {
            for (const m of around(scaled(u, [1, 1, 2, 2, 3]) + splitBonus)) {
                proc('splitArrow', 0.3, 0, m, 0).second = splitBonus > 0;
                dealDamage(s, m, st.atk * scaled(u, [0.45, 0.55, 0.65, 0.75, 0.85]), entry, st, entry.def.damageType, arrowCrit, 'skillBasic');
                attackEquipment(s, entry, st, m, true);
            }
        });
        u.extraSplit = Number(primaryCrit && unlocked(u, 12));
    }
    if (kind === 'void' && u.attacks % 4 === 0) {
        u.voidStacks = Math.min(5, (u.voidStacks || 0) + 1);
        proc('rift', 0.52, 1);
        repeatSkill(s, u, () => { for (const m of around(3))
            hit(m, scaled(u, [0.6, 0.9, 1.2, 1.5, 1.8])); });
    }
    if (hasCard(u, 'hero_splash'))
        around().forEach(m => hit(m, 0.3));
    if (hasCard(u, 'hero_chill'))
        addChill(s, target, entry);
}
function shouldRecast(s, u) {
    const count = equipmentCount(u, RECIPE.RECAST);
    return count > 0 && rnd(s) < Math.min(1, count * 0.2);
}
function repeatSkill(s, u, resolve, replay = resolve) {
    resolve();
    if (shouldRecast(s, u))
        replay();
}
function attackEquipment(s, entry, st, target, additional = false) {
    const u = entry.unit;
    const heart = equipmentCount(u, RECIPE.HEART);
    if (heart && target.alive)
        dealDamage(s, target, target.hp * 0.001 * heart, entry, st);
    if (additional)
        return;
    const split = equipmentCount(u, RECIPE.SPLIT);
    for (const m of nearbyEnemies(s, cellCenter(entry.cell), st.range, split, target)) {
        dealDamage(s, m, st.atk * 0.6, entry, st, entry.def.damageType, 0, 'basic');
        attackEquipment(s, entry, st, m, true);
    }
    const lightning = equipmentCount(u, RECIPE.LIGHTNING);
    if (lightning && u.attacks % 3 === 0) {
        chainedHit(s, target, 1.5, 3, m => dealDamage(s, m, st.atk * 0.6 * lightning, entry, st, 'magic'), true);
    }
}
function assistWardrum(s, attacker, target) {
    for (let cell = 0; cell < s.cells.length; cell++) {
        const unit = s.cells[cell];
        if ((unit === null || unit === void 0 ? void 0 : unit.heroId) !== 'h_wardrum' || unit.silence > 0 || !adjacentCells(cell, attacker.cell))
            continue;
        const entry = { cell, unit, def: HERO[unit.heroId], hero: true };
        unit.assistHits = Math.min(6, (unit.assistHits || 0) + 1);
        if (unit.assistHits < 6)
            continue;
        const st = unitStats(s, entry), center = cellCenter(cell);
        const victim = target.alive && Math.hypot(target.x - center.x, target.y - center.y) <= st.range * LAYOUT.cell
            ? target : nearestTarget(s, center, st.range);
        if (!victim)
            continue;
        unit.assistHits = 0;
        unit.attackPose = attackPose(s, entry, st, victim);
        unit.attackPose.power = true;
        skillFx(s, 'assist', unit.attackPose.origin, victim, 0.34, 0, unit.attackPose.release);
        repeatSkill(s, unit, () => {
            dealDamage(s, victim, st.atk * scaled(unit, [0.8, 1.2, 1.6, 2, 2.4]), entry, st);
            attackEquipment(s, entry, st, victim, true);
        });
        if (victim.alive && unlocked(unit, 12))
            victim.breaker = { uid: unit.uid, until: s.time + 3 };
    }
}
function tryHeroUltimate(s, entry, st, units, replay = false, priorTarget) {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    const u = entry.unit, def = entry.def, skill = def.ultimate, kind = def.kind;
    const cost = heroManaCost(u);
    const free = u.freeWaveCast;
    if (!heroUltimateUnlocked(u) || (!replay && (u.frenzyUntil > s.time || (!free && ((_a = u.mana) !== null && _a !== void 0 ? _a : 0) + 1e-9 < cost))))
        return;
    const from = cellCenter(entry.cell);
    const inRange = nearbyEnemies(s, from, st.range, Infinity);
    const others = units.filter(ally => ally.hero && ally.unit !== u);
    let target = inRange[0];
    if (kind === 'hawkeye')
        target = (_c = (_b = inRange.find(m => m.type === 'boss')) !== null && _b !== void 0 ? _b : inRange.find(m => m.type === 'elite')) !== null && _c !== void 0 ? _c : target;
    if (replay && priorTarget && !target)
        target = priorTarget;
    if (kind === 'starprayer') {
        if (!replay && !others.some(e => heroManaRoom(e) > 0
            && !hasCard(e.unit, 'hero_mana_clock') && !(e.unit.frenzyUntil > s.time)))
            return;
    }
    else if (kind === 'void') {
        if (!s.monsters.some(m => m.alive))
            return;
    }
    else if (!target)
        return;
    if (!replay) {
        if (free)
            u.freeWaveCast = false;
        else
            u.mana = Math.max(0, (u.mana || 0) - cost);
    }
    if ((_d = s.relics) === null || _d === void 0 ? void 0 : _d.manaRefund)
        restoreHeroMana(s, entry, s.relics.manaRefund, true);
    u.casts = (u.casts || 0) + 1;
    if (hasCard(u, 'hero_after_cast'))
        u.afterCast = true;
    for (const item of u.equips || [])
        if (recipeIndex(item) === RECIPE.DOUBLE_SPEAR)
            item.speedUntil = s.time + 3;
    const level = star(u);
    const aimed = ['frostsong', 'fireling', 'goldfang', 'shadowbow', 'hawkeye'].includes(kind);
    const cast = skillFx(s, kind, from, aimed ? target : from, 0.8, aimed ? 1.5 : st.range, replay ? 0.19 : 0);
    cast.kind = 'ultimate';
    cast.second = replay;
    u.castPose = { at: s.time, facing: Math.sign(((_e = target === null || target === void 0 ? void 0 : target.x) !== null && _e !== void 0 ? _e : from.x) - from.x) || ((_f = u.attackPose) === null || _f === void 0 ? void 0 : _f.facing) || 1 };
    const hit = (m, pct, crit = 0) => dealDamage(s, m, st.atk * pct, entry, st, def.damageType, crit, 'ultimate');
    const local = () => nearbyEnemies(s, target, 1.5, Infinity);
    if (kind === 'bloodblade' || kind === 'thunder' || kind === 'nightmare') {
        cast.points = inRange.map(({ x, y }) => ({ x, y }));
        cast.overload = kind === 'thunder' && unlocked(u, 12) && u.casts % 4 === 0;
        const pct = kind === 'nightmare' ? scaled(u, [2.7, 4.5, 6.3, 8.1, 9.9])
            : 3 * level * (cast.overload ? 2 : 1);
        inRange.forEach(m => hit(m, pct));
        if (kind === 'nightmare') {
            if (unlocked(u, 12)) {
                let left = 10;
                for (const ally of others) {
                    const amount = (((_g = u.drained) === null || _g === void 0 ? void 0 : _g[ally.unit.uid]) || 0) * 0.25;
                    const restored = restoreHeroMana(s, ally, Math.min(left, amount), true);
                    if (restored > 0)
                        skillFx(s, 'drain', from, unitPos(ally), 0.52);
                    left -= restored;
                }
            }
            u.drained = {};
        }
    }
    else if (kind === 'berserker') {
        u.frenzyUntil = s.time + 5;
        if (unlocked(u, 12))
            inRange.forEach(m => stunEnemy(s, m, 0.6 * level, st.controlBonus));
    }
    else if (kind === 'frostsong') {
        s.heroEffects.push({ kind: 'frostField', x: target.x, y: target.y, radius: 1.5, startedAt: s.time,
            entry, stats: st, ticks: 6, nextAt: s.time + 0.5, pct: level });
    }
    else if (kind === 'fireling') {
        for (const m of local()) {
            const burn = m.burning;
            hit(m, scaled(u, [2, 3.2, 4.4, 5.6, 6.8]));
            if (!m.alive || !burn)
                continue;
            m.burning = null;
            skillFx(s, 'ignite', m, m, 0.38, 0, 0.14);
            dealDamage(s, m, burn.stats.atk * burn.pct * burn.ticks, entry, st, def.damageType, 0, 'ultimate');
            if (!m.alive && unlocked(u, 12))
                s.heroEffects.push({ kind: 'firePatch', x: m.x, y: m.y,
                    radius: 1, entry, stats: st, expiresAt: s.time + 2, seen: new Set() });
        }
    }
    else if (kind === 'wardrum') {
        u.marchUntil = s.time + 5;
        cast.points = units.filter(e => adjacentCells(e.cell, entry.cell)).map(unitPos);
    }
    else if (kind === 'goldfang') {
        local().forEach(m => hit(m, 5 * level));
    }
    else if (kind === 'hawkeye') {
        hit(target, 10 * level);
    }
    else if (kind === 'shadowbow') {
        for (const m of local().slice(0, 6)) {
            cast.points.push({ x: m.x, y: m.y });
            hit(m, scaled(u, [2.2, 3.6, 5, 6.4, 7.8]), scaled(u, [0.05, 0.08, 0.11, 0.14, 0.17]));
        }
    }
    else if (kind === 'starprayer') {
        for (const ally of others) {
            if (restoreHeroMana(s, ally, 10 * level) > 0)
                cast.points.push(unitPos(ally));
        }
    }
    else if (kind === 'void') {
        const victims = s.monsters.filter(m => m.alive);
        cast.points = victims.map(({ x, y }) => ({ x, y }));
        const stacks = u.voidStacks || 0;
        u.voidStacks = 0;
        if (stacks === 5 && unlocked(u, 12)) {
            const highest = victims.reduce((best, m) => m.hp > best.hp ? m : best);
            skillFx(s, 'rift', from, highest, 0.62, 0.75, 0.12);
            hit(highest, scaled(u, [1.2, 2, 2.8, 3.6, 4.4]));
        }
        victims.forEach(m => hit(m, scaled(u, [1.5, 2.4, 3.3, 4.2, 5.1]) + stacks * scaled(u, [0.15, 0.2, 0.25, 0.3, 0.35])));
    }
    for (const priest of others) {
        if (priest.def.kind !== 'starprayer' || priest.unit.silence > 0 || !adjacentCells(entry.cell, priest.cell))
            continue;
        if (((_h = priest.unit.echoReadyAt) !== null && _h !== void 0 ? _h : 0) <= s.time && restoreHeroMana(s, priest, 5) > 0) {
            priest.unit.echoReadyAt = s.time + 1;
            skillFx(s, 'echo', from, unitPos(priest), 0.5);
        }
        if (unlocked(priest.unit, 12))
            u.starBlessingUntil = s.time + 3;
    }
    if (!replay)
        s.floats.push({ x: from.x, y: from.y - 35, text: skill.name, t: 0.85, color: '#ffc06e' });
    const echoes = equipmentCount(u, RECIPE.ECHO);
    if (!replay && echoes && rnd(s) < Math.min(1, echoes * 0.16))
        tryHeroUltimate(s, entry, unitStats(s, entry), units, true, target);
}
function tickHeroEffect(s, field) {
    const { kind, entry, stats, pct, target } = field;
    if (kind === 'minionWind' || kind === 'minionStars') {
        if (s.time + 1e-9 < field.nextAt)
            return true;
        if (!s.cells.some(c => { var _a; return (_a = c === null || c === void 0 ? void 0 : c.units) === null || _a === void 0 ? void 0 : _a.includes(entry.unit); }))
            return false;
        const wind = kind === 'minionWind';
        skillFx(s, wind ? 'gust' : 'meteor', field, field, wind ? 0.52 : 0.72, field.radius);
        const killed = [];
        for (const m of nearbyEnemies(s, field, field.radius, 4)) {
            dealDamage(s, m, stats.atk * pct, entry, stats);
            if (m.alive)
                applySlow(m, { pct: wind ? 0.35 : 0.40, duration: wind ? 0.5 : 1 }, 0);
            else
                killed.push(m);
        }
        if (!wind && unlocked(entry.unit, 6)) {
            const exploded = new Set();
            for (const corpse of killed) {
                skillFx(s, 'nova', corpse, corpse, 0.48, 0.75, 0.2);
                for (const enemy of nearbyEnemies(s, corpse, 0.75, 3)) {
                    if (exploded.has(enemy))
                        continue;
                    exploded.add(enemy);
                    dealDamage(s, enemy, stats.atk * 2, entry, stats);
                }
            }
        }
        field.nextAt += wind ? 0.5 : 1;
        return --field.ticks > 0;
    }
    if (kind === 'firePatch') {
        if (s.time >= field.expiresAt)
            return false;
        for (const m of nearbyEnemies(s, field, field.radius, Infinity)) {
            if (field.seen.has(m.uid))
                continue;
            field.seen.add(m.uid);
            applyBurn(s, m, entry, stats);
        }
        return true;
    }
    if (kind === 'burn' && (!target.alive || target.burning !== field))
        return false;
    if (s.time + 1e-9 < field.nextAt)
        return true;
    field.ticks--;
    if (kind === 'frostField') {
        field.nextAt += 0.5;
        skillFx(s, 'frostPulse', field, field, 0.46, field.radius);
        for (const m of nearbyEnemies(s, field, field.radius, Infinity)) {
            dealDamage(s, m, stats.atk * pct, entry, stats, entry.def.damageType, 0, 'ultimate');
            addChill(s, m, entry);
        }
    }
    else {
        field.nextAt += 1;
        dealDamage(s, target, stats.atk * pct, entry, stats);
        if (!field.ticks && target.burning === field)
            target.burning = null;
    }
    return field.ticks > 0;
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
    var _a;
    const units = allUnits(s).filter((e) => e.unit.silence <= 0);
    for (let k = 0; k < count && units.length; k++) {
        const i = Math.floor(rnd(s) * units.length);
        const e = units.splice(i, 1)[0];
        const shield = (_a = e.unit.equips) === null || _a === void 0 ? void 0 : _a.find(item => recipeIndex(item) === RECIPE.IMMUNITY && item.immunityWave !== s.wave);
        if (shield) {
            shield.immunityWave = s.wave;
            continue;
        }
        e.unit.silence = duration * (1 - unitStats(s, e).controlReduction);
        const p = unitPos(e);
        s.effects.push({ kind: 'silence', x: p.x, y: p.y, t: 0.6 });
    }
}
// ---------- main update ----------
function update(s, dt) {
    var _a, _b, _c, _d;
    if (s.status !== 'playing')
        return;
    dt = Math.min(dt, 0.1);
    s.time += dt;
    if (s.reinforcementQueue.length)
        deployReinforcements(s);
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
    const auraSlow = minionAuras(s).slow;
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
        const slow = Math.min(0.5, auraSlow + (m.slowT > 0 ? m.slow : 0));
        if (m.healPerSecond > 0)
            m.hp = Math.min(m.maxHp, m.hp + dt * m.healPerSecond * (1 - (m.healReduction || 0)));
        if (m.frozenUntil > 0 && m.frozenUntil <= s.time) {
            m.frozenUntil = 0;
            if (m.spreadChill) {
                m.spreadChill = false;
                skillFx(s, 'frostPulse', m, m, 0.35, 1);
                for (const enemy of nearbyEnemies(s, m, 1, Infinity, m))
                    addChill(s, enemy);
            }
        }
        m.dist += baseSpeed * m.speedMul * (1 - slow) * (1 - Math.min(0.9, ((_b = s.relics) === null || _b === void 0 ? void 0 : _b.monsterSlow) || 0)) * activeDt;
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
    const effects = s.heroEffects;
    s.heroEffects = [];
    for (const field of effects)
        if (tickHeroEffect(s, field))
            s.heroEffects.push(field);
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
        if (e.def.kind === 'berserker' && ((_c = u.lastStandReadyAt) !== null && _c !== void 0 ? _c : 0) <= s.time
            && livingNormalCount(s) >= Math.ceil(CONFIG.waves.monsterCap * 0.7)) {
            u.lastStandUntil = s.time + 5;
            u.lastStandReadyAt = s.time + 20;
            skillFx(s, 'rage', unitPos(e), unitPos(e), 0.56);
        }
        let st = unitStats(s, e);
        if (u.cd > 0)
            u.cd -= dt;
        if (e.hero && hasCard(u, 'hero_mana_clock')) {
            u.manaClock = (u.manaClock || 0) + dt;
            if (u.manaClock + 1e-9 >= 1) {
                u.manaClock = Math.max(0, u.manaClock - 1);
                restoreHeroMana(s, e, heroManaCost(u) * BattleCards_1.CARD_VALUES.manaPerSecond, false, true);
            }
        }
        if (u.silence > 0)
            continue;
        if (e.hero) {
            tryHeroUltimate(s, e, st, units);
            st = unitStats(s, e);
        }
        if (s.status !== 'playing')
            break;
        if (u.cd <= 0) {
            const t = nearestTarget(s, cellCenter(e.cell), st.range);
            if (t) {
                const manaBefore = (_d = u.mana) !== null && _d !== void 0 ? _d : 0;
                attack(s, e, st, t);
                u.cd = st.interval;
                if (e.hero && s.status === 'playing' && manaBefore < heroManaCost(u) && u.mana + 1e-9 >= heroManaCost(u)) {
                    tryHeroUltimate(s, e, unitStats(s, e), units);
                }
            }
        }
    }
    s.monsters = s.monsters.filter((m) => m.alive);
    // 精英时限
    if (s.elite) {
        s.elite.timer -= dt;
        if (s.elite.timer <= 1e-9) {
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
                pushEvent(s, 'waveclear', { wave: s.wave });
                startWave(s, s.wave + 1);
                s.waveTimer = over;
            }
            else {
                s.waveTimer = CONFIG.waves.interval;
            }
        }
    }
    // 存活怪物上限（不含 Boss 与精英）
    if (livingNormalCount(s) > monsterCap(s)) {
        defeat(s, '存活怪物超过 ' + monsterCap(s));
        return;
    }
    checkVictory(s);
    if (isEnded(s))
        s.pendingKillRewards = 0; // 结算时清空待领次数
    // 视觉效果计时
    for (const f of s.floats) {
        f.t -= dt;
        f.y -= 24 * dt;
    }
    s.floats = s.floats.filter((f) => f.t > 0);
    for (const f of s.effects)
        f.t = f.endAt == null ? f.t - dt : f.endAt - s.time;
    s.effects = s.effects.filter((f) => f.t > 0);
    for (const p of s.projectiles) {
        p.t = p.startAt == null ? p.t + dt : s.time - p.startAt;
        const m = s.monsters.find((mm) => mm.uid === p.tx);
        if (m) {
            p.tx2 = m.x;
            p.ty2 = m.y;
        }
        if (p.t >= p.dur && !p.piercing) {
            const at = { x: p.tx2, y: p.ty2 };
            skillFx(s, 'impact', at, at, 0.16).double = p.volley;
        }
    }
    s.projectiles = s.projectiles.filter((p) => p.t < p.dur);
}
// ---------- meta ----------
function heroLevelFromPoints(points) {
    const earnedLevel = 1 + Math.floor(Math.max(0, points || 0) / CONFIG.heroGrowth.pointsPerLevel);
    return Math.min(CONFIG.heroGrowth.maxLevel, Math.max(CONFIG.meta.startingUnitLevel, earnedLevel));
}
function metaBonusFromPoints(points) {
    return Math.min(CONFIG.meta.maxBonus, Math.floor((points || 0) / CONFIG.meta.pointsPerLevel));
}
const api = {
    CONFIG, MINION, HERO, EQUIP, BUFF, GENERAL_CARDS: BattleCards_1.GENERAL_CARDS, HERO_CARDS: BattleCards_1.HERO_CARDS, CELLS, LAYOUT, PATH,
    mulberry32, createGame, rnd, pick, uid, isBossWave, pushEvent, population, popCap, monsterCap, cellsAllOccupied, summonCost, sellPrice, emptyCells, countMinions, livingNormalCount, canSummon, rollQuality, newMinionUnit, placeMinion, summon, canMergeCell, mergeCell, sellMinion, moveCell, recipeStatus, heroRecipeOrder, equipmentRecipeOrder, craftHero, bagCount, addEquipment, makeLowEquip, itemName, sellEquipment, equipmentSalePrice, previewEquipmentMerge, itemStats, makeFinishedEquip, heroManaCost, heroUltimateUnlocked, addStats, mergeBag, findHeroByUid, equipFromBag, unequip, normalHp, waveCount, spawnMonster, startWave, spawnFromQueue, cellRect, cellCenter, pathPos, allUnits, unitStats, dealDamage, killMonster, onBossKilled, rollBuffChoices, applyBuff, isEnded, recordRewardKills, openKillReward, canRefreshLevelReward, refreshLevelReward, chooseKillReward, chooseBuff, checkVictory, defeat, applySlow, attack, applySlowToMaybe, projectileColor, unitPos, nearestTarget, silenceRandom, update, metaBonusFromPoints, heroLevelFromPoints, chooseHeroCard,
};
exports.default = api;
