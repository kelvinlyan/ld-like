"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RelicBook = exports.RELICS = void 0;
const relic = (id, name, icon, description, growth, percent = true, max = 10) => ({ id, name, icon, description, growth, percent, max });
exports.RELICS = [
    relic('attack', '战力长剑', 'sword', '基础攻击力', .02),
    relic('speed', '疾风羽靴', 'boot', '基础攻速', .015),
    relic('critRate', '鹰眼镜', 'target', '暴击率', .005),
    relic('critDamage', '碎锋匕首', 'dagger', '暴击伤害', .03),
    relic('basicDamage', '铁拳手套', 'fist', '普攻伤害', .02),
    relic('skillDamage', '符文秘卷', 'scroll', '技能伤害', .02),
    relic('ultimateFlat', '星辰权杖', 'staff', '每段大招额外伤害', 15, false),
    relic('proc', '幸运骰子', 'dice', '技能发动机率', .005),
    relic('bossDamage', '猎王勋章', 'medal', '对首领和精英怪伤害', .03),
    relic('monsterSlow', '寒冰沙漏', 'hourglass', '怪物移动速度', .005),
    relic('defenseDown', '破甲战斧', 'axe', '怪物防御', .02),
    relic('physical', '钢铁徽记', 'shield', '物理伤害', .02),
    relic('magic', '秘法晶球', 'orb', '魔法伤害', .02),
    relic('startGold', '先行钱袋', 'purse', '开局金币数', 5, false),
    relic('monsterCap', '守城壁垒', 'gate', '怪物上限', 1, false),
    relic('waveGold', '丰收号角', 'horn', '每波开始金币', 2, false),
    relic('stunDamage', '雷霆重锤', 'hammer', '对眩晕敌人伤害', .035),
    relic('rareRate', '稀有罗盘', 'compass', '稀有品质召唤概率', .0025),
    relic('killGold', '掠夺金币', 'coin', '击杀敌人获得金币', 1, false, 5),
    relic('manaRefund', '回魔水晶', 'gem', '使用大招返还魔力', 1, false),
    relic('population', '军团旗帜', 'flag', '人口上限', 1, false),
];
class RelicBook {
    constructor(saved, wallet) {
        this.wallet = wallet;
        this.save = saved !== null && saved !== void 0 ? saved : { fragments: {}, levels: {} };
    }
    level(id) { var _a; return (_a = this.save.levels[id]) !== null && _a !== void 0 ? _a : 0; }
    fragments(id) { var _a; return (_a = this.save.fragments[id]) !== null && _a !== void 0 ? _a : 0; }
    value(relic, level = this.level(relic.id)) { return +(relic.growth * level).toFixed(4); }
    valueText(relic, level = this.level(relic.id)) {
        const prefix = relic.id === 'monsterSlow' || relic.id === 'defenseDown' ? '-' : '+';
        const value = this.value(relic, level);
        return prefix + (relic.percent ? +(value * 100).toFixed(2) + '%' : String(value));
    }
    cost(id) {
        const level = this.level(id);
        return { level, fragments: level === 0 ? 2 : 2 + level * 2, gold: level === 0 ? 500 : 500 * (level + 1), owned: this.fragments(id) };
    }
    draw(rng = Math.random) {
        if (this.wallet.key < 1)
            return null;
        const result = exports.RELICS[Math.min(exports.RELICS.length - 1, Math.floor(rng() * exports.RELICS.length))];
        this.wallet.key--;
        this.save.fragments[result.id] = this.fragments(result.id) + 1;
        return result;
    }
    upgrade(id) {
        const relic = exports.RELICS.find(r => r.id === id);
        if (!relic)
            return { ok: false, message: '宝物不存在' };
        const cost = this.cost(id);
        if (cost.level >= relic.max)
            return { ok: false, message: '已达到最高等级' };
        if (cost.owned < cost.fragments)
            return { ok: false, message: '对应宝物碎片不足' };
        if (this.wallet.gold < cost.gold)
            return { ok: false, message: '金币不足' };
        this.wallet.gold -= cost.gold;
        this.save.fragments[id] = cost.owned - cost.fragments;
        this.save.levels[id] = cost.level + 1;
        return { ok: true, message: cost.level === 0 ? '宝物已激活' : '已提升至 Lv.' + (cost.level + 1) };
    }
    bonuses() {
        const result = {};
        for (const r of exports.RELICS)
            if (this.level(r.id) > 0)
                result[r.id] = this.value(r);
        return result;
    }
}
exports.RelicBook = RelicBook;
