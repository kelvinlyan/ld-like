"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CONFIG = void 0;
const HeroRoster_1 = require("./HeroRoster");
// 暂定数值与内容：从浏览器版 js/config.js 原样移植（仅改为 TypeScript 模块导出）。
// 已确认规则（30 波、18 格、每格最多 3 个相同小兵、背包 10 格、英雄最多 2 件装备等）也集中在这里。
// 标注“暂定”的数值仍为暂定，并非用户已确认。
const CONFIG = {
    rules: {
        rows: 3,
        cols: 6,
        maxStack: 3, // 每格最多 3 个相同小兵
        totalWaves: 30,
        bossWaves: [10, 20, 30],
        bagSize: 10,
        heroEquipSlots: 2,
        basePopulation: 20,
    },
    economy: {
        startGold: 150,
        summonCost: 30,
        summonCostMin: 15,
        summonRates: { white: 0.70, green: 0.22, blue: 0.07, purple: 0.01 },
        summonRateStages: [
            { fromWave: 11, rates: { white: 0.56, green: 0.28, blue: 0.13, purple: 0.03 } },
            { fromWave: 21, rates: { white: 0.42, green: 0.31, blue: 0.20, purple: 0.07 } },
        ],
        killGold: 3,
        bossKillGold: 100,
        waveGoldBase: 20,
        waveGoldPerWave: 2, // 每波金币 = 20 + 2 × 波次，波次开始时获得
        sellPrice: { white: 8, green: 14, blue: 20, purple: 26 },
        equipmentSellPrice: 100, // 暂定，材料和成品同价
    },
    meta: {
        startingUnitLevel: 6,
        pointsPerLevel: 20,
        maxBonus: 8,
        storageKey: 'roguelike-td-meta-v1',
    },
    waves: {
        interval: 20,
        spawnWindow: 15,
        monsterCap: 50,
        lapSeconds: 16,
        counts: [
            { from: 1, to: 4, count: 39 },
            { from: 5, to: 9, count: 41 },
            { from: 11, to: 19, count: 43 },
            { from: 21, to: 29, count: 45 },
        ],
        hpBase: 30,
        hpPerWave: 10, // 普通怪生命 = 30 + 10 × (w − 1)
        fast: { fromWave: 6, perWave: 1, speedMul: 1.4, hpMul: 0.7 },
        tank: { fromWave: 8, perWave: 1, speedMul: 0.7, hpMul: 1.8 },
        silencer: { fromWave: 12, perWave: 1, speedMul: 1.0, hpMul: 1.2, silenceEvery: 6, silenceCount: 1, silenceDuration: 2 },
    },
    bosses: {
        10: { name: '石甲巨兽', hp: 3600, killTime: 60, speedMul: 0.8, silenceEvery: 8, silenceCount: 1, silenceDuration: 2 },
        20: { name: '寒霜领主', hp: 12000, killTime: 75, speedMul: 0.8, silenceEvery: 7, silenceCount: 2, silenceDuration: 2.5 },
        30: { name: '深渊君王', hp: 28000, killTime: 90, speedMul: 0.8, silenceEvery: 6, silenceCount: 3, silenceDuration: 3 },
    },
    killRewards: {
        firstKills: 30,
        repeatKills: 100,
        monsterTypes: ['normal', 'fast', 'tank', 'silencer'],
    },
    elite: {
        killTime: 30,
        hpMul: 12,
        speedMul: 0.9,
        dropWeights: {
            6: [60, 30, 10],
            16: [45, 40, 15],
            26: [30, 45, 25],
        },
    },
    qualities: ['white', 'green', 'blue', 'purple'],
    qualityNames: { white: '普通', green: '高级', blue: '稀有', purple: '史诗', orange: '传奇' },
    minions: [
        // 配置 ID 继续用于存量资源和英雄配方。
        { id: 'w_bow', name: '枝芽', quality: 'white', damageType: 'physical', atk: 10, interval: 1.0, range: 3.5, trait: '单体', kind: 'bow' },
        { id: 'w_axe', name: '盗贼', quality: 'white', damageType: 'physical', atk: 14, interval: 1.3, range: 1.5, trait: '单体', kind: 'dagger' },
        { id: 'w_fire', name: '煤团', quality: 'white', damageType: 'magic', atk: 8, interval: 1.1, range: 2.5, trait: '溅射周围 0.8 格，50% 伤害', kind: 'ember' },
        { id: 'b_ice', name: '冰蹼', quality: 'green', damageType: 'physical', atk: 20, interval: 1.0, range: 3.5, trait: '命中减速 20%，1.5 秒', kind: 'iceBow' },
        { id: 'b_hammer', name: '柳钉', quality: 'green', damageType: 'physical', atk: 30, interval: 1.4, range: 1.5, trait: '单体', kind: 'hammer' },
        { id: 'b_thunder', name: '响纸', quality: 'green', damageType: 'magic', atk: 18, interval: 1.1, range: 2.5, trait: '连锁 1 个额外目标，50% 伤害', kind: 'rune' },
        { id: 'p_frost', name: '霜扇', quality: 'blue', damageType: 'magic', atk: 36, interval: 1.0, range: 2.5, trait: '范围减速 25%，2 秒', kind: 'fan' },
        { id: 'p_cross', name: '凿甲', quality: 'blue', damageType: 'physical', atk: 48, interval: 1.2, range: 3.5, trait: '对 Boss 和精英伤害 +25%', kind: 'cross' },
        { id: 'p_blast', name: '角炉', quality: 'blue', damageType: 'physical', atk: 40, interval: 1.2, range: 1.5, trait: '溅射周围 1.2 格，60% 伤害', kind: 'fire' },
        { id: 'o_wind', name: '逐岚', quality: 'purple', damageType: 'physical', atk: 62, interval: 0.7, range: 3.5, trait: '单体', kind: 'galeBow' },
        { id: 'o_mount', name: '镇岳', quality: 'purple', damageType: 'physical', atk: 100, interval: 1.5, range: 1.5, trait: '单体', kind: 'shield' },
        { id: 'o_star', name: '星晷', quality: 'purple', damageType: 'magic', atk: 70, interval: 1.1, range: 2.5, trait: '溅射周围 1.6 格，70% 伤害', kind: 'star' },
    ],
    heroMana: { onAttack: 5 },
    heroGrowth: { maxStars: 5, attackPerStar: 0.12, pointsPerLevel: 20, maxLevel: 15 },
    heroes: HeroRoster_1.HERO_ROSTER,
    equipment: [
        { id: 'e_stone', name: '剑', icon: '剑', stat: { baseAtkBonus: 0.05 } },
        { id: 'e_feather', name: '长枪', icon: '枪', stat: { baseAspdBonus: 0.05 } },
        { id: 'e_bow', name: '弓', icon: '弓', stat: { critChance: 0.05 } },
        { id: 'e_scope', name: '戒指', icon: '戒', stat: { procChance: 0.02 } },
        { id: 'e_energy', name: '魔石', icon: '魔', stat: { manaFlat: 5 } },
        { id: 'e_bounty', name: '盾', icon: '盾', stat: { controlReduction: 0.2 } },
    ],
    buffs: [
        { id: 'atk', tier: 2, name: '全体攻击 +15%', desc: '所有小兵和英雄攻击力提高 15%' },
        { id: 'aspd', tier: 3, name: '全体攻速 +12%', desc: '所有小兵和英雄攻击速度提高 12%' },
        { id: 'cost', tier: 3, name: '召唤费用 −5', desc: '每次召唤少花 5 金币，最低 15' },
        { id: 'killgold', tier: 1, name: '击杀金币 +1', desc: '击杀普通怪物多得 1 金币' },
        { id: 'wavegold', tier: 1, name: '每波金币 +15', desc: '每波开始时多得 15 金币' },
        { id: 'range', tier: 2, name: '全体射程 +0.5', desc: '所有小兵和英雄射程 +0.5 格' },
        { id: 'boss', tier: 2, name: '对 Boss 伤害 +20%', desc: '对 Boss 造成的伤害提高 20%' },
        { id: 'sell', tier: 1, name: '售价 +50%', desc: '售出小兵获得的金币提高 50%' },
        { id: 'pop', tier: 3, name: '人口上限 +2', desc: '本局人口上限增加 2' },
        // 用户已提出的新 buff 类型；随机范围与背包满处理按暂定/已确认规则
        { id: 'randequip', tier: 1, name: '随机装备', desc: '立即获得一件随机材料装备（6 件均等，背包满则自动丢弃）', instant: true },
    ],
};
exports.CONFIG = CONFIG;
exports.default = CONFIG;
