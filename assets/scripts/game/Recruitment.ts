import { Currency } from './Shop';

export const DRAW_COST = 100;
export const GUARANTEE = 99;
export const DRAW_RATES = [
    { quality: 'white', weight: 35, label: '普通小兵碎片', amount: 20 },
    { quality: 'green', weight: 20, label: '高级小兵碎片', amount: 20 },
    { quality: 'blue', weight: 10, label: '稀有小兵碎片', amount: 20 },
    { quality: 'purple', weight: 5, label: '史诗小兵碎片', amount: 20 },
    { currency: 'legend', weight: 10, label: '传说石', amount: 3 },
    { currency: 'gold', weight: 15, label: '金币', amount: 1500 },
    { currency: 'diamond', weight: 5, label: '钻石', amount: 30 },
] as const;
export type RecruitmentReward = { unit: string; amount: number } | { currency: Currency; amount: number };
export interface RecruitmentSave {
    shards: Record<string, number>;
    minionLevels: Record<string, number>;
    heroLevels: Record<string, number>;
    progress: number;
}

export class RecruitmentBook {
    readonly save: RecruitmentSave;
    constructor(saved: RecruitmentSave | undefined, private units: { id: string; quality: string }[],
        heroes: { id: string }[], private wallet: Record<Currency, number>, baseline: number,
        oldMinions: Record<string, number> = {}) {
        this.save = saved ?? {
            shards: {}, progress: 0,
            minionLevels: Object.fromEntries(units.map(u => [u.id, oldMinions[u.id] ?? baseline])),
            heroLevels: Object.fromEntries(heroes.map(h => [h.id, baseline])),
        };
    }
    level(id: string, hero: boolean) { return (hero ? this.save.heroLevels : this.save.minionLevels)[id] ?? 1; }
    draw(count: number, rng = Math.random): RecruitmentReward[] | null {
        if ((count !== 1 && count !== 10) || this.wallet.recruit < count * DRAW_COST) return null;
        this.wallet.recruit -= count * DRAW_COST;
        const rewards: RecruitmentReward[] = [];
        for (let i = 0; i < count; i++) {
            let reward: RecruitmentReward;
            if (++this.save.progress >= GUARANTEE) {
                reward = { currency: 'legend', amount: 10 };
                this.save.progress = 0;
            } else {
                let r = rng() * 100;
                const tier = DRAW_RATES.find(t => (r -= t.weight) < 0) ?? DRAW_RATES[DRAW_RATES.length-1];
                if ('quality' in tier) {
                    const candidates = this.units.filter(unit => unit.quality === tier.quality);
                    reward = { unit: candidates[Math.min(candidates.length-1, Math.floor(rng()*candidates.length))].id, amount: tier.amount };
                } else reward = { currency: tier.currency, amount: tier.amount };
            }
            if ('unit' in reward) this.save.shards[reward.unit] = (this.save.shards[reward.unit] ?? 0) + reward.amount;
            else this.wallet[reward.currency] += reward.amount;
            rewards.push(reward);
        }
        return rewards;
    }
    upgradeCost(id: string, hero: boolean) {
        const level = this.level(id, hero);
        return { level, gold: (hero ? 500 : 250) * level, material: hero ? level : level * 5,
            owned: hero ? this.wallet.legend : this.save.shards[id] ?? 0 };
    }
    upgrade(id: string, hero: boolean): { ok: boolean; message: string } {
        const levels = hero ? this.save.heroLevels : this.save.minionLevels;
        if (!(id in levels)) return { ok: false, message: '角色不存在' };
        const cost = this.upgradeCost(id, hero);
        if (cost.level >= 15) return { ok: false, message: '已达到最高等级' };
        if (cost.owned < cost.material) return { ok: false, message: hero ? '传说石不足' : '小兵碎片不足' };
        if (this.wallet.gold < cost.gold) return { ok: false, message: '金币不足' };
        this.wallet.gold -= cost.gold;
        if (hero) this.wallet.legend -= cost.material;
        else this.save.shards[id] -= cost.material;
        levels[id]++;
        return { ok: true, message: '已提升至 Lv.' + levels[id] };
    }
}
