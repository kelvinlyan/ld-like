type DamageType = 'physical' | 'magic';
type Skill = readonly [name: string, text: string];

function hero(kind: string, name: string, title: string, range: number, damageType: DamageType,
    art: string, materials: readonly string[], atk: number, interval: number,
    skills: readonly [Skill, Skill, Skill], ultimateName: string, manaCost: number, ultimateText: string) {
    const recipe: Record<string, number> = {};
    for (const material of materials) recipe[material] = 1;
    return {
        id: 'h_' + kind, kind, name, title, quality: 'orange', range, damageType, art, atk, interval,
        recipe,
        trait: skills[0][1],
        skills: skills.map(([name, text], i) => ({ name, text, level: i === 2 ? 12 : 1 })),
        ultimate: { name: ultimateName, manaCost, text: ultimateText, level: 6 },
    };
}

export const HERO_ROSTER = [
    hero('bloodblade', '血刃', '击杀成长', 1.5, 'physical', 'h_bloodblade', ['o_mount', 'p_cross', 'p_blast'], 135, 1.1,
        [['嗜血', '每击杀 1 个敌人永久获得 1 层，每层按星级增加 1% / 1.5% / 2% / 2.5% / 3% 基础攻击力，最多 100 层。'], ['致命一击', '普攻有 10% 概率打出 200%～1000% 伤害。'], ['处刑', '伤害后有 30% 概率处决残血敌人，Boss 门槛减半。']],
        '血色旋风', 95, '打击攻击范围内全体敌人，造成 300%～1500% 伤害。'),
    hero('berserker', '狂魁', '逆境爆发', 1.5, 'physical', 'h_berserker', ['o_mount', 'p_frost', 'b_ice'], 140, 1.1,
        [['背水一战', '怪物数量达到上限 70% 时，暂时提高攻击和攻速。'], ['横扫', '普攻有 10% 概率横扫主目标及周围敌人。'], ['战吼', '狂化时眩晕攻击范围内敌人。']],
        '狂化', 100, '基础攻击力提高 100%～500%，持续 5 秒，期间无法回魔。'),
    hero('thunder', '雷狱', '高频施法', 1.5, 'magic', 'h_thunder', ['o_star', 'p_blast', 'b_thunder'], 115, 0.9,
        [['雷能', '普攻额外回复 1～5 点魔力。'], ['电弧', '普攻有 15% 概率额外打击攻击范围内最多 3 个敌人。'], ['过载', '每第 4 次大招伤害翻倍。']],
        '雷狱', 90, '打击攻击范围内全体敌人，造成 300%～1500% 伤害。'),
    hero('nightmare', '夜魇', '魔力调度', 1.5, 'magic', 'h_nightmare', ['o_wind', 'p_blast', 'b_hammer'], 120, 1,
        [['汲能', '普攻从魔力最高的相邻英雄汲取 1～5 点魔力，冷却 1 秒。'], ['暗蚀', '每汲取 10 点魔力，强化下一次普攻并波及附近敌人。'], ['返流', '大招返还 25% 汲取的魔力，最多返还 10 点。']],
        '魇潮', 90, '打击攻击范围内全体敌人，造成 270%～990% 伤害。'),
    hero('frostsong', '霜语', '寒气冻结', 2.5, 'magic', 'h_frostsong', ['o_star', 'p_frost', 'b_ice'], 105, 0.95,
        [['寒气', '普攻施加 1 层寒气，5 层时冻结 1 秒。'], ['冰刺', '普攻对减速或冻结的目标造成额外伤害。'], ['冰封', '冻结结束后向周围扩散 1 层寒气。']],
        '极寒领域', 105, '在主目标附近持续 3 秒，每半秒伤害并叠加寒气。'),
    hero('fireling', '炎灵', '灼烧引爆', 2.5, 'magic', 'h_fireling', ['o_star', 'p_cross', 'w_fire'], 110, 1.05,
        [['火种', '普攻使敌人灼烧 3 秒，重复命中刷新时间。'], ['引燃', '每第 3 次普攻可将灼烧扩散给附近敌人。'], ['余火', '引爆击杀后留下持续 2 秒的火区。']],
        '焚潮', 100, '打击主目标及其周围敌人，并引爆剩余灼烧伤害。'),
    hero('wardrum', '战鼓', '邻位协同', 2.5, 'physical', 'h_wardrum', ['o_mount', 'b_hammer', 'w_bow'], 100, 1.1,
        [['鼓舞', '相邻友军获得 5%～17% 整体攻速。'], ['合击', '相邻友军合计命中 6 次普攻后，战鼓追加攻击。'], ['破阵', '合击使目标受到相邻友军的物理伤害增加 10%。']],
        '进军令', 95, '为自身和相邻友军提高 15%～43% 整体攻速，持续 5 秒。'),
    hero('goldfang', '金牙', '金币经营', 2.5, 'physical', 'h_goldfang', ['o_mount', 'p_blast', 'w_axe'], 100, 1.05,
        [['贪婪', '击杀有 10%～50% 概率额外获得 1 金币。'], ['财富', '每持有 10 金币提高基础攻击力，最多计 500 金币。'], ['利息', '每波获得 5% 金币余额，最多 50 金币。']],
        '黄金风暴', 120, '打击主目标及其周围敌人，造成 500%～2500% 伤害。'),
    hero('hawkeye', '鹰眼', '猎杀首领', 3.5, 'physical', 'h_hawkeye', ['o_wind', 'p_cross', 'b_ice'], 80, 0.8,
        [['锁定', '连续攻击同一目标时伤害递增，最多 10 层。'], ['猎杀', '对 Boss 和精英怪增伤 20%～100%。'], ['弱点', '连续命中同一目标 5 次后，对其暴击率增加 30 个百分点。']],
        '狙击', 115, '优先狙击 Boss 或精英，造成 1000%～5000% 伤害。'),
    hero('shadowbow', '影弓', '分裂暴击', 3.5, 'physical', 'h_shadowbow', ['o_wind', 'p_frost', 'w_bow'], 105, 0.9,
        [['分裂箭', '普攻额外射击附近 1～3 个敌人。'], ['影袭', '暴击率提高 5～17 个百分点，分裂箭独立暴击。'], ['追影', '主箭暴击使下次普攻的分裂箭多打一个目标。']],
        '影雨', 100, '向主目标周围最多 6 个敌人分别射箭，每支独立暴击。'),
    hero('starprayer', '星祷', '团队回魔', 3.5, 'magic', 'h_starprayer', ['o_star', 'p_frost', 'b_thunder'], 95, 1,
        [['祈愿', '相邻英雄的魔力获得量提高 10%～50%。'], ['共鸣', '相邻英雄释放大招时，回复自身 5 点魔力，冷却 1 秒。'], ['祝福', '相邻英雄释放大招后，整体攻击力提高 20%，持续 3 秒。']],
        '星之恩赐', 110, '为所有其他英雄回复 10～50 点魔力。'),
    hero('void', '虚空', '全场爆发', 3.5, 'magic', 'h_void', ['o_wind', 'p_cross', 'b_thunder'], 125, 1,
        [['蓄积', '每进行 4 次普攻获得 1 层蓄积，最多 5 层。'], ['裂隙', '每第 4 次普攻额外打击主目标附近最多 3 个敌人。'], ['折叠', '满蓄积释放大招时，额外打击生命值最高的敌人。']],
        '坍缩', 120, '伤害场上所有敌人，消耗蓄积提高伤害系数。'),
];
