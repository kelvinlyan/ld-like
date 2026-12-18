"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BattlePass = exports.PASS_REWARDS = exports.PASS_TIERS = exports.PASS_STEP = void 0;
exports.PASS_STEP = 25;
exports.PASS_TIERS = 20;
const DAY = 86400000;
// Consecutive two-week periods beginning on a Monday, local calendar midnight.
const ANCHOR = Date.UTC(2026, 0, 5);
exports.PASS_REWARDS = Array.from({ length: exports.PASS_TIERS }, (_, i) => {
    const rewards = [
        { currency: 'diamond', amount: 30 },
        { currency: 'gold', amount: 1500 },
        { currency: 'recruit', amount: 100 },
        { currency: 'legend', amount: 2 },
        { currency: 'key', amount: 1 },
    ];
    const free = { ...rewards[i % rewards.length], amount: rewards[i % rewards.length].amount * (1 + Math.floor(i / 8)) };
    return { level: i + 1, trophies: (i + 1) * exports.PASS_STEP, free, premium: { currency: free.currency, amount: free.amount * 5 } };
});
function calendarPeriod(now) {
    const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.floor((day - ANCHOR) / (14 * DAY));
}
class BattlePass {
    constructor(saved, now = new Date()) {
        this.save = saved !== null && saved !== void 0 ? saved : { period: calendarPeriod(now), trophies: 0, claimed: [] };
        this.refresh(now);
    }
    refresh(now = new Date()) {
        const period = calendarPeriod(now);
        if (this.save.period === period)
            return false;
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
    addTrophies(amount, now = new Date()) {
        const reset = this.refresh(now);
        if (!Number.isFinite(amount) || amount < 1)
            return reset;
        this.save.trophies += Math.floor(amount);
        return true;
    }
    isClaimed(level) { return this.save.claimed.includes(level); }
    isReady(tier) { return !this.isClaimed(tier.level) && this.save.trophies >= tier.trophies; }
    claim(level, wallet, now = new Date()) {
        this.refresh(now);
        const tier = exports.PASS_REWARDS.find(item => item.level === level);
        if (!tier || !this.isReady(tier))
            return null;
        this.save.claimed.push(level);
        wallet[tier.free.currency] += tier.free.amount;
        return tier.free;
    }
}
exports.BattlePass = BattlePass;
