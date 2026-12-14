"use strict";
// 暂定数值与内容：从浏览器版 js/config.js 原样移植（仅改为 TypeScript 模块导出）。
// 已确认规则（30 波、18 格、每格最多 3 个相同小兵、背包 10 格、英雄最多 2 件装备等）也集中在这里。
// 标注“暂定”的数值仍为暂定，并非用户已确认。
Object.defineProperty(exports, "__esModule", { value: true });
exports.CONFIG = void 0;
const CONFIG = {
    rules: {
        rows: 3,
        cols: 6,
        maxStack: 3, // 每格最多 3 个相同小兵
        totalWaves: 30,
        bossWaves: [10, 20, 30],
        eliteFromWave: 5,
        bagSize: 10,
        heroEquipSlots: 2,
        basePopulation: 20,
    },
    economy: {
        startGold: 150,
        summonCost: 30,
        summonCostMin: 15,
        summonRates: { white: 0.70, green: 0.22, blue: 0.07, purple: 0.01 },
        killGold: 3,
        bossKillGold: 100,
        waveGoldBase: 20,
        waveGoldPerWave: 2, // 每波金币 = 20 + 2 × 波次，波次开始时获得
        sellPrice: { white: 8, green: 14, blue: 20, purple: 26 },
    },
    meta: {
        pointsPerLevel: 20,
        maxBonus: 8,
        storageKey: 'roguelike-td-meta-v1',
    },
    waves: {
        interval: 18,
        spawnWindow: 4,
        monsterCap: 50,
        lapSeconds: 16,
        counts: [
            { from: 1, to: 4, count: 6 },
            { from: 5, to: 9, count: 8 },
            { from: 11, to: 19, count: 10 },
            { from: 21, to: 29, count: 12 },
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
    // 升级系统（用户已提出：击杀小怪获得经验，升级后 3 选 1 buff）。以下数值全部为项目负责人暂定。
    level: {
        startLevel: 1,
        startXp: 0,
        xpPerSmallKill: 1, // 暂定：每击杀一只小怪 +1 经验
        xpBase: 6, // 暂定：从 L 级升到 L+1 级需要 xpBase + xpStep × (L − 1)，即 6、8、10、12……
        xpStep: 2,
        smallTypes: ['normal', 'fast', 'tank', 'silencer'], // 暂定：「小怪」= 普通波次怪物（普通怪、疾行怪、厚皮怪、沉默怪）；Boss 和精英野怪不给经验
    },
    elite: {
        killTime: 20,
        cooldown: 40,
        hpMul: 12,
        speedMul: 0.9,
    },
    qualities: ['white', 'green', 'blue', 'purple'],
    qualityNames: { white: '白色', green: '绿色', blue: '蓝色', purple: '紫色' },
    minions: [
        // 配置 ID 继续用于存量资源和英雄配方。
        { id: 'w_bow', name: '枝芽', quality: 'white', atk: 10, interval: 1.0, range: 3.5, trait: '单体', kind: 'bow' },
        { id: 'w_axe', name: '盗贼', quality: 'white', atk: 14, interval: 1.3, range: 2.5, trait: '单体', kind: 'dagger' },
        { id: 'w_fire', name: '煤团', quality: 'white', atk: 8, interval: 1.1, range: 3.0, trait: '溅射周围 0.8 格，50% 伤害', kind: 'ember', splash: { radius: 0.8, pct: 0.5 } },
        { id: 'b_ice', name: '冰蹼', quality: 'green', atk: 20, interval: 1.0, range: 3.5, trait: '命中减速 20%，1.5 秒', kind: 'iceBow', slow: { pct: 0.2, duration: 1.5 } },
        { id: 'b_hammer', name: '铆钉', quality: 'green', atk: 30, interval: 1.4, range: 2.5, trait: '单体', kind: 'hammer' },
        { id: 'b_thunder', name: '响纸', quality: 'green', atk: 18, interval: 1.1, range: 3.2, trait: '连锁 1 个额外目标，50% 伤害', kind: 'rune', chain: { count: 1, pct: 0.5 } },
        { id: 'p_frost', name: '霜扇', quality: 'blue', atk: 36, interval: 1.0, range: 3.8, trait: '范围减速 25%，2 秒', kind: 'fan', slow: { pct: 0.25, duration: 2, radius: 1.0 } },
        { id: 'p_cross', name: '凿甲', quality: 'blue', atk: 48, interval: 1.2, range: 4.0, trait: '对 Boss 和精英伤害 +25%', kind: 'cross', bossBonus: 0.25 },
        { id: 'p_blast', name: '角炉', quality: 'blue', atk: 40, interval: 1.2, range: 3.2, trait: '溅射周围 1.2 格，60% 伤害', kind: 'fire', splash: { radius: 1.2, pct: 0.6 } },
        { id: 'o_wind', name: '逐岚', quality: 'purple', atk: 62, interval: 0.7, range: 4.0, trait: '单体', kind: 'galeBow' },
        { id: 'o_mount', name: '镇岳', quality: 'purple', atk: 100, interval: 1.5, range: 2.8, trait: '单体', kind: 'shield' },
        { id: 'o_star', name: '星晷', quality: 'purple', atk: 70, interval: 1.1, range: 3.6, trait: '溅射周围 1.6 格，70% 伤害', kind: 'star', splash: { radius: 1.6, pct: 0.7 } },
    ],
    heroes: [
        { id: 'h_ranger', name: '林间游侠', recipe: { w_bow: 1, b_ice: 1 }, atk: 80, interval: 0.8, range: 4.2, trait: '单体，命中减速 15%，1.5 秒', kind: 'ranger', slow: { pct: 0.15, duration: 1.5 } },
        { id: 'h_forge', name: '熔炉战士', recipe: { w_axe: 1, b_hammer: 1 }, atk: 120, interval: 1.2, range: 2.8, trait: '溅射周围 1.0 格，50% 伤害', kind: 'forge', splash: { radius: 1.0, pct: 0.5 } },
        { id: 'h_storm', name: '雷火法师', recipe: { w_fire: 1, b_thunder: 1 }, atk: 90, interval: 1.0, range: 3.6, trait: '连锁 2 个额外目标，50% 伤害', kind: 'storm', chain: { count: 2, pct: 0.5 } },
        { id: 'h_frost', name: '霜刃统领', recipe: { b_ice: 1, p_frost: 1, p_cross: 1 }, atk: 140, interval: 1.0, range: 4.2, trait: '减速 30%，对 Boss 和精英伤害 +20%', kind: 'frost', slow: { pct: 0.3, duration: 1.5 }, bossBonus: 0.2 },
        { id: 'h_flame', name: '赤焰贤者', recipe: { w_fire: 1, p_blast: 1, o_star: 1 }, atk: 160, interval: 1.1, range: 3.8, trait: '溅射周围 1.8 格，80% 伤害', kind: 'flame', splash: { radius: 1.8, pct: 0.8 } },
        { id: 'h_tempest', name: '风暴主宰', recipe: { o_wind: 1, o_mount: 1, b_thunder: 1 }, atk: 190, interval: 0.9, range: 4.0, trait: '每第 3 次攻击连锁 2 个目标，60% 伤害', kind: 'tempest', everyNth: { n: 3, chain: { count: 2, pct: 0.6 } } },
    ],
    equipment: [
        { id: 'e_bow', name: '短弓', icon: '弓', stat: { atk: 8 }, desc: '攻击 +8' },
        { id: 'e_feather', name: '疾风羽', icon: '羽', stat: { aspd: 0.08 }, desc: '攻速 +8%' },
        { id: 'e_scope', name: '远望镜', icon: '镜', stat: { range: 0.4 }, desc: '射程 +0.4 格' },
        { id: 'e_stone', name: '裂石坠', icon: '坠', stat: { boss: 0.12 }, desc: '对 Boss 和精英伤害 +12%' },
        { id: 'e_energy', name: '聚能石', icon: '能', stat: { effect: 0.10 }, desc: '减速、连锁和溅射效果 +10%' },
        { id: 'e_bounty', name: '赏金徽', icon: '赏', stat: { bounty: 1 }, desc: '该英雄每次击杀额外 +1 金币' },
    ],
    highTier: {
        statMul: 1.25,
        affixes: [
            { id: 'crit', name: '暴击', desc: '15% 概率造成双倍伤害', chance: 0.15, mul: 2 },
            { id: 'pierce', name: '穿透', desc: '攻击额外命中附近 1 个怪物，40% 伤害', pct: 0.4, radius: 1.5 },
            { id: 'execute', name: '处决', desc: '对生命低于 20% 的怪物伤害 +30%', threshold: 0.2, bonus: 0.3 },
            { id: 'combo', name: '连击', desc: '每第 4 次攻击额外攻击 1 次', n: 4 },
        ],
    },
    buffs: [
        { id: 'atk', name: '全体攻击 +15%', desc: '所有小兵和英雄攻击力提高 15%' },
        { id: 'aspd', name: '全体攻速 +12%', desc: '所有小兵和英雄攻击速度提高 12%' },
        { id: 'cost', name: '召唤费用 −5', desc: '每次召唤少花 5 金币，最低 15' },
        { id: 'killgold', name: '击杀金币 +1', desc: '击杀普通怪物多得 1 金币' },
        { id: 'wavegold', name: '每波金币 +15', desc: '每波开始时多得 15 金币' },
        { id: 'range', name: '全体射程 +0.5', desc: '所有小兵和英雄射程 +0.5 格' },
        { id: 'boss', name: '对 Boss 伤害 +20%', desc: '对 Boss 造成的伤害提高 20%' },
        { id: 'sell', name: '售价 +50%', desc: '售出小兵获得的金币提高 50%' },
        { id: 'pop', name: '人口上限 +2', desc: '本局人口上限增加 2' },
        { id: 'elite', name: '野怪时限 +5 秒', desc: '精英野怪的击杀时限增加 5 秒' },
        // 用户已提出的新 buff 类型；随机范围与背包满处理按暂定/已确认规则
        { id: 'randequip', name: '随机装备', desc: '立即获得一件随机低阶装备（6 件均等；背包满则自动丢弃）', instant: true },
    ],
};
exports.CONFIG = CONFIG;
exports.default = CONFIG;
