// 图鉴短文案来自已确认的小兵技能设计案。基础攻击和间隔复用战斗配置。
export interface GuideAbility {
    name: string;
    level: number;
    text: string;
    at6?: string;
    at12?: string;
}

export interface GuideEntry {
    id: string;
    race: string;
    range: string;
    damage: string;
    abilities: GuideAbility[];
    level6: string;
    level12: string;
}

export const GUIDE_LEVELS = Array.from({ length: 15 }, (_, index) => index + 1);

export const MINION_GUIDE: GuideEntry[] = [
    {
        id: 'w_axe', race: '兽人', range: '近程', damage: '物理',
        abilities: [{ name: '掠夺', level: 6, text: '普攻有 5% 概率获得 5 金币。', at12: '普攻有 5% 概率获得 10 金币。' }],
        level6: '解锁掠夺', level12: '掠夺金币 5 → 10',
    },
    {
        id: 'w_bow', race: '精灵', range: '远程', damage: '物理',
        abilities: [{ name: '连击', level: 6, text: '普攻有 20% 概率补射一箭，造成 50% 伤害。',
            at12: '普攻有 50% 概率补射一箭，造成 50% 伤害。' }],
        level6: '解锁连击', level12: '连击概率 20% → 50%',
    },
    {
        id: 'w_fire', race: '动物', range: '中程', damage: '魔法',
        abilities: [{ name: '溅射', level: 6, text: '主目标周围 0.5 格内最多 2 敌，各受 80% 伤害。',
            at12: '主目标周围 0.75 格内最多 2 敌，各受 80% 伤害。' }],
        level6: '解锁溅射', level12: '溅射半径 0.5 → 0.75 格',
    },
    {
        id: 'b_hammer', race: '人类', range: '近程', damage: '物理',
        abilities: [{ name: '重锤', level: 1, text: '12% 概率打出 300% 伤害，眩晕 0.5 秒。',
            at6: '12% 概率打出 300% 伤害，眩晕 0.75 秒。', at12: '20% 概率打出 300% 伤害，眩晕 0.75 秒。' }],
        level6: '重锤眩晕 0.5 → 0.75 秒', level12: '重锤概率 12% → 20%',
    },
    {
        id: 'b_ice', race: '人类', range: '远程', damage: '魔法',
        abilities: [
            { name: '冰箭', level: 1, text: '12% 概率打出 150% 伤害，减速 30%（1 秒）。' },
            { name: '碎冰箭', level: 6, text: '对已受局部减速的目标额外造成 50% 伤害。',
                at12: '对已受局部减速的目标额外造成 75% 伤害。' },
        ],
        level6: '解锁碎冰箭', level12: '碎冰箭伤害 50% → 75%',
    },
    {
        id: 'b_thunder', race: '精灵', range: '中程', damage: '魔法',
        abilities: [{ name: '跳雷符', level: 1, text: '普攻连锁到 1 格内另一名敌人，造成 50% 伤害。',
            at6: '普攻连锁到 1 格内另一名敌人，造成 75% 伤害。', at12: '普攻连锁最多 2 跳，每跳 1 格、75% 伤害。' }],
        level6: '每跳伤害 50% → 75%', level12: '最多 1 跳 → 2 跳',
    },
    {
        id: 'p_blast', race: '精灵', range: '近程', damage: '魔法',
        abilities: [
            { name: '破甲', level: 1, text: '全场敌人物防 −5 点。', at12: '全场敌人物防 −7.5 点。' },
            { name: '爆裂', level: 1, text: '10% 概率爆裂，0.75 格内最多 4 敌，各受 200% 伤害。',
                at6: '10% 概率爆裂，0.75 格内最多 4 敌，分两段造成 200% 与 100% 伤害。' },
        ],
        level6: '爆裂追加一段 100% 伤害', level12: '全场物防减益 5 → 7.5 点',
    },
    {
        id: 'p_cross', race: '巨魔', range: '远程', damage: '物理',
        abilities: [
            { name: '加速', level: 1, text: '全体我军攻速 +5%。' },
            { name: '贯穿', level: 1, text: '每第 4 次普攻贯穿最多 3 敌，各受 150% 伤害。',
                at6: '每第 3 次普攻贯穿最多 3 敌，各受 150% 伤害。', at12: '每第 3 次普攻贯穿最多 3 敌，各受 225% 伤害。' },
        ],
        level6: '贯穿每 4 次 → 每 3 次', level12: '贯穿伤害 150% → 225%',
    },
    {
        id: 'p_frost', race: '机械', range: '中程', damage: '魔法',
        abilities: [
            { name: '迟钝', level: 1, text: '全场敌人移速 −5%。', at12: '全场敌人移速 −7.5%。' },
            { name: '强风', level: 1, text: '10% 概率起风（1.5 秒），每 0.5 秒造成 70% 伤害并减速 35%。',
                at6: '10% 概率起风（2 秒），每 0.5 秒造成 70% 伤害并减速 35%。' },
        ],
        level6: '强风 1.5 → 2 秒（3 → 4 跳）', level12: '全场移速减益 5% → 7.5%',
    },
    {
        id: 'o_mount', race: '精灵', range: '近程', damage: '物理',
        abilities: [
            { name: '破甲', level: 1, text: '全场敌人物防 −5 点。' },
            { name: '镇地', level: 1, text: '10% 概率震击最多 4 敌，各受 350% 伤害并眩晕 1 秒。',
                at12: '10% 概率震击最多 4 敌，各受 350% 伤害并眩晕 1.5 秒。' },
            { name: '动摇', level: 6, text: '10% 概率使主目标物防 −20 点，持续 3 秒。' },
        ],
        level6: '解锁动摇', level12: '镇地眩晕 1 → 1.5 秒',
    },
    {
        id: 'o_wind', race: '机械', range: '远程', damage: '魔法',
        abilities: [
            { name: '加速', level: 1, text: '全体我军攻速 +5%。' },
            { name: '分裂', level: 1, text: '30% 概率攻击最多 3 名额外敌人，各受 60% 伤害。',
                at12: '30% 概率攻击最多 4 名额外敌人，各受 60% 伤害。' },
            { name: '狂暴', level: 6, text: '10% 概率使自身攻速 +50%，持续 3 秒。' },
        ],
        level6: '解锁狂暴', level12: '分裂额外目标 3 → 4 名',
    },
    {
        id: 'o_star', race: '精灵', range: '中程', damage: '魔法',
        abilities: [
            { name: '减速', level: 1, text: '全场敌人移速 −5%。' },
            { name: '星落', level: 1, text: '10% 概率降下流星雨，持续 3 秒，每秒 220% 伤害并减速 40%。',
                at12: '10% 概率降下流星雨，持续 3 秒，每秒 330% 伤害并减速 40%。' },
            { name: '星爆', level: 6, text: '星落击杀引爆目标，周围最多 3 敌各受 200% 伤害。' },
        ],
        level6: '解锁星爆', level12: '星落每跳伤害 220% → 330%',
    },
];

export function guideStats(attack: number, interval: number, level: number) {
    const attackBonus = (level >= 3 ? 0.1 : 0) + (level >= 15 ? 0.1 : 0);
    const speedBonus = (level >= 9 ? 0.1 : 0) + (level >= 15 ? 0.1 : 0);
    return { attack: attack * (1 + attackBonus), speed: (1 + speedBonus) / interval };
}
