import { Currency } from './Shop';

export const PASS_STEP = 25;
export const PASS_TIERS = 20;
const DAY = 86_400_000;
// Consecutive two-week periods beginning on a Monday, local calendar midnight.
const ANCHOR = Date.UTC(2026, 0, 5);

export interface PassReward { currency: Currency; amount: number }
export interface PassTier { level: number; trophies: number; free: PassReward; premium: PassReward }
export interface PassSave { period: number; trophies: number; claimed: number[] }

export const PASS_REWARDS: PassTier[] = Array.from({ length: PASS_TIERS }, (_, i) => {
    const rewards: PassReward[] = [
        { currency: 'diamond', amount: 30 },
        { currency: 'gold', amount: 1500 },
        { currency: 'recruit', amount: 100 },
        { currency: 'legend', amount: 2 },
        { currency: 'key', amount: 1 },
    ];
    const free = { ...rewards[i % rewards.length], amount: rewards[i % rewards.length].amount * (1 + Math.floor(i / 8)) };
    return { level: i + 1, trophies: (i + 1) * PASS_STEP, free, premium: { currency: free.currency, amount: free.amount * 5 } };
});

function calendarPeriod(now: Date) {
    const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.floor((day - ANCHOR) / (14 * DAY));
}

export class BattlePass {
    readonly save: PassSave;
    constructor(saved?: PassSave, now = new Date()) {
        this.save = saved ?? { period: calendarPeriod(now), trophies: 0, claimed: [] };
        this.refresh(now);
    }

    refresh(now = new Date()) {
        const period = calendarPeriod(now);
        if (this.save.period === period) return false;
        this.save.period = period;
        this.save.trophies = 0;
        this.save.claimed = [];
        return true;
    }

    remaining(now = new Date()) {
        const next = new Date(ANCHOR + (calendarPeriod(now) + 1) * 14 * DAY);
        const localEnd = new Date(next.getUTCFullYear(), next.getUTCMonth(), next.getUTCDate());
        return Math.max(0, localEnd.getTime() - now.getTime());
    }

    addTrophies(amount: number, now = new Date()) {
        const reset = this.refresh(now);
        if (!Number.isFinite(amount) || amount < 1) return reset;
        this.save.trophies += Math.floor(amount);
        return true;
    }

    isClaimed(level: number) { return this.save.claimed.includes(level); }
    isReady(tier: PassTier) { return !this.isClaimed(tier.level) && this.save.trophies >= tier.trophies; }

    claim(level: number, wallet: Record<Currency, number>, now = new Date()): PassReward | null {
        this.refresh(now);
        const tier = PASS_REWARDS.find(item => item.level === level);
        if (!tier || !this.isReady(tier)) return null;
        this.save.claimed.push(level);
        wallet[tier.free.currency] += tier.free.amount;
        return tier.free;
    }
}
