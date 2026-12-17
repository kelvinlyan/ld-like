"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GENERAL_CARDS = exports.HERO_CARDS = exports.CARD_TIER_WEIGHTS = exports.CARD_VALUES = void 0;
// Unspecified card values are the first-playtest values, shared by combat and the offer UI.
exports.CARD_VALUES = {
    stunChance: 0.15, stunTime: 1.5, execute: 0.05, teamAttacks: 10, teamAttack: 0.02,
    killSpeed: 0.002, killSpeedCap: 0.50, lifeChance: 0.20, lifeDamage: 0.03, firstHit: 0.40,
    manaPenalty: 0.25, manaAttack: 0.35, afterCast: 0.50, ultChance: 0.20, ultDamage: 0.50,
    rushSpeed: 0.30, rushTime: 3, rushCooldown: 6, healCut: 0.50, focusStep: 0.08, focusCap: 5,
    critAttackPenalty: 0.15, critDamage: 0.60, basicDamage: 0.20, manaPerSecond: 0.10,
    emptyGold: 2, unitSpeed: 0.005, heroSpeed: 0.03, freeSummons: 8, interest: 0.05,
    interestCap: 100, bountyGold: 0.30, bankAttack: 0.001, bankAttackCap: 0.40,
    inventoryGold: 5, equipmentPeriod: 5, minionPeriod: 3,
};
const v = exports.CARD_VALUES;
const pct = (value) => Number((value * 100).toFixed(2)) + '%';
exports.CARD_TIER_WEIGHTS = [
    { tier: 1, weight: 65 },
    { tier: 2, weight: 25 },
    { tier: 3, weight: 10 },
];
const card = (tier, id, name, desc, glyph, detail = desc) => ({ tier, id, name, desc, glyph, detail });
exports.HERO_CARDS = [
    card(2, 'hero_splash', '余波', '普攻对主目标周围 1 格内其他敌人造成 30% 伤害', '波'),
    card(2, 'hero_crit4', '精准打击', '每第 4 次普攻必定暴击', '准'),
    card(2, 'hero_stun', '震荡', '普攻有 ' + pct(v.stunChance) + ' 概率眩晕目标 1.5 秒', '震'),
    card(3, 'hero_mana_clock', '魔力脉冲', '每秒回复 10% 最大魔力，只能由此卡恢复魔力', '魔'),
    card(2, 'hero_chill', '寒气', '普攻附加 1 层寒气，5 层冻结', '霜'),
    card(3, 'hero_execute', '处决', '造成伤害后处决生命值低于 ' + pct(v.execute) + ' 的敌人', '决', '普通敌人的门槛为 5%，Boss 的门槛为 2.5%。'),
    card(3, 'hero_team_attack', '战意', '每 ' + v.teamAttacks + ' 次普攻，全军整体攻击力提高 ' + pct(v.teamAttack), '战', '加成可累积，每波开始清空计数与加成。'),
    card(3, 'hero_kill_speed', '猎手节奏', '每次击杀永久提高 ' + pct(v.killSpeed) + ' 基础攻速', '速', '随本局击杀累计，最多提高 ' + pct(v.killSpeedCap) + ' 基础攻速。'),
    card(2, 'hero_life_damage', '蚀血', '普攻有 20% 概率附加目标当前生命值 3% 的伤害', '血'),
    card(1, 'hero_gold', '赏金猎人', '击杀有 20% 概率额外获得 1 金币', '金'),
    card(1, 'hero_first_hit', '先发制人', '首次普攻每个目标时伤害提高 ' + pct(v.firstHit), '先'),
    card(1, 'hero_mana_trade', '魔力交易', '魔力获得量 −25%，基础攻击力 +35%', '契'),
    card(1, 'hero_after_cast', '蓄势', '施放大招后，下一次普攻伤害提高 ' + pct(v.afterCast), '势'),
    card(2, 'hero_ult_hit', '余响', '大招命中时有 20% 概率额外造成该段伤害的 50%', '响'),
    card(3, 'hero_wave_ult', '先声', '每波首次满足条件时免费发动一次大招', '启', '波次开始后排队。大招须已解锁，获得合适目标后发动，保留已积攒的魔力。'),
    card(2, 'hero_kill_rush', '追击', '击杀后基础攻速 +30%，持续 3 秒，冷却 6 秒', '追'),
    card(3, 'hero_slot', '装备扩容', '装备孔位 +1', '装'),
    card(1, 'hero_heal_cut', '抑疗', '造成伤害后使该敌人的回血量减少 50%', '禁', '效果持续至目标离场，重复命中不叠加。'),
    card(3, 'hero_focus', '专注', '连续伤害同一敌人时，伤害递增 8%，最多 5 层', '专'),
    card(1, 'hero_crit_trade', '重击', '基础攻击力 −15%，暴击伤害加成 +60%', '重'),
    card(1, 'hero_attack', '强化普攻', '普攻伤害 +20%', '刃'),
];
exports.GENERAL_CARDS = [
    { ...card(1, 'rare_minion', '稀有援军', '召唤 1 个随机稀有小兵', '援'), minionQuality: 'blue' },
    { ...card(1, 'rare_minion_roll', '稀有集结', '等概率召唤 0～2 个随机稀有小兵', '援'), minionQuality: 'blue', randomQuantity: true },
    { ...card(3, 'epic_minion', '史诗援军', '召唤 1 个随机史诗小兵', '援'), minionQuality: 'purple' },
    { ...card(2, 'epic_minion_roll', '史诗集结', '等概率召唤 0～2 个随机史诗小兵', '援'), minionQuality: 'purple', randomQuantity: true },
    card(1, 'randequip', '材料补给', '获得 1 件随机材料装备', '材'),
    card(1, 'material_roll', '材料补给箱', '等概率获得 0～2 件随机材料装备', '材'),
    card(3, 'finished_equip', '成品补给', '获得 1 件随机成品装备', '宝'),
    card(2, 'special_tile', '强化地板', '在随机格子生成特殊地板', '阵', '每次生成一块基础攻击力 +20% 或基础攻速 +15% 的地板。只有站在格子上的单位获得加成。'),
    card(2, 'equip_period', '定期补给', '之后每 ' + v.equipmentPeriod + ' 波获得 1 件随机材料装备', '材'),
    card(1, 'empty_gold', '空地收益', '每波开始时，每个空格提供 ' + v.emptyGold + ' 金币', '金'),
    { ...card(3, 'double_gold', '金币翻倍', '立即额外获得当前金币余额的 100%', '金'), oncePerRun: true },
    card(2, 'unit_speed', '人多势众', '每有 1 个单位，全军整体攻速 +0.5%', '速', '同格小兵按个计数。英雄各算一个单位。'),
    card(2, 'hero_speed', '英雄齐聚', '每有 1 名英雄，全军整体攻速 +3%', '速'),
    card(1, 'reroll_bag', '装备换新', '将背包里的装备逐件替换为同阶随机装备', '换', '已经穿戴的装备与背包的占用格数保持原样。'),
    { ...card(3, 'free_summons', '背水召唤', '清空金币，获得 ' + v.freeSummons + ' 次免费召唤', '召'), oncePerRun: true },
    card(2, 'gold_interest', '金币生息', '每波开始时获得金币余额的 5%，每张卡最多 100 金币', '金'),
    card(1, 'minion_period', '高级增援', '之后每 ' + v.minionPeriod + ' 波获得 1 名随机高级小兵', '援'),
    { ...card(3, 'fixed_quality', '薄利多召', '将召唤概率固定在开局档，金币收入 +30%', '召'), oncePerRun: true },
    card(3, 'bank_attack', '财富即力量', '每持有 1 金币，全军整体攻击力 +0.1%', '刃', '每张卡最多提供 40% 整体攻击力。花费金币后按余额即时重算。'),
    card(2, 'inventory_gold', '储备收益', '每波开始时，背包每件装备提供 ' + v.inventoryGold + ' 金币', '宝'),
];
