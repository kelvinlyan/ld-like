"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RecruitmentBook = exports.DRAW_RATES = exports.GUARANTEE = exports.DRAW_COST = void 0;
exports.DRAW_COST = 100;
exports.GUARANTEE = 99;
exports.DRAW_RATES = [
    { quality: 'white', weight: 35, label: '普通小兵碎片', amount: 20 },
    { quality: 'green', weight: 20, label: '高级小兵碎片', amount: 20 },
    { quality: 'blue', weight: 10, label: '稀有小兵碎片', amount: 20 },
    { quality: 'purple', weight: 5, label: '史诗小兵碎片', amount: 20 },
    { currency: 'legend', weight: 10, label: '传说石', amount: 3 },
    { currency: 'gold', weight: 15, label: '金币', amount: 1500 },
    { currency: 'diamond', weight: 5, label: '钻石', amount: 30 },
];
class RecruitmentBook {
    constructor(saved, units, heroes, wallet, baseline, oldMinions = {}) {
        this.units = units;
        this.wallet = wallet;
        this.save = saved !== null && saved !== void 0 ? saved : {
            shards: {}, progress: 0,
            minionLevels: Object.fromEntries(units.map(u => { var _a; return [u.id, (_a = oldMinions[u.id]) !== null && _a !== void 0 ? _a : baseline]; })),
            heroLevels: Object.fromEntries(heroes.map(h => [h.id, baseline])),
        };
    }
    level(id, hero) { var _a; return (_a = (hero ? this.save.heroLevels : this.save.minionLevels)[id]) !== null && _a !== void 0 ? _a : 1; }
    draw(count, rng = Math.random) {
        var _a, _b;
        if ((count !== 1 && count !== 10) || this.wallet.recruit < count * exports.DRAW_COST)
            return null;
        this.wallet.recruit -= count * exports.DRAW_COST;
        const rewards = [];
        for (let i = 0; i < count; i++) {
            let reward;
            if (++this.save.progress >= exports.GUARANTEE) {
                reward = { currency: 'legend', amount: 10 };
                this.save.progress = 0;
            }
            else {
                let r = rng() * 100;
                const tier = (_a = exports.DRAW_RATES.find(t => (r -= t.weight) < 0)) !== null && _a !== void 0 ? _a : exports.DRAW_RATES[exports.DRAW_RATES.length - 1];
                if ('quality' in tier) {
                    const candidates = this.units.filter(unit => unit.quality === tier.quality);
                    reward = { unit: candidates[Math.min(candidates.length - 1, Math.floor(rng() * candidates.length))].id, amount: tier.amount };
                }
                else
                    reward = { currency: tier.currency, amount: tier.amount };
            }
            if ('unit' in reward)
                this.save.shards[reward.unit] = ((_b = this.save.shards[reward.unit]) !== null && _b !== void 0 ? _b : 0) + reward.amount;
            else
                this.wallet[reward.currency] += reward.amount;
            rewards.push(reward);
        }
        return rewards;
    }
    upgradeCost(id, hero) {
        var _a;
        const level = this.level(id, hero);
        return { level, gold: (hero ? 500 : 250) * level, material: hero ? level : level * 5,
            owned: hero ? this.wallet.legend : (_a = this.save.shards[id]) !== null && _a !== void 0 ? _a : 0 };
    }
    upgrade(id, hero) {
        const levels = hero ? this.save.heroLevels : this.save.minionLevels;
        if (!(id in levels))
            return { ok: false, message: '角色不存在' };
        const cost = this.upgradeCost(id, hero);
        if (cost.level >= 15)
            return { ok: false, message: '已达到最高等级' };
        if (cost.owned < cost.material)
            return { ok: false, message: hero ? '传说石不足' : '小兵碎片不足' };
        if (this.wallet.gold < cost.gold)
            return { ok: false, message: '金币不足' };
        this.wallet.gold -= cost.gold;
        if (hero)
            this.wallet.legend -= cost.material;
        else
            this.save.shards[id] -= cost.material;
        levels[id]++;
        return { ok: true, message: '已提升至 Lv.' + levels[id] };
    }
}
exports.RecruitmentBook = RecruitmentBook;
