"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ActivityBook = exports.WHEEL_REWARDS = exports.WHEEL_SLICES = exports.LUCKY_REWARDS = exports.WHEEL_COST = exports.WHEEL_PER_WAVE = exports.LUCKY_BY_QUALITY = exports.LUCKY_MAX = void 0;
exports.battleSettlement = battleSettlement;
exports.LUCKY_MAX = 10000;
exports.LUCKY_BY_QUALITY = { white: 2, green: 8, blue: 25, purple: 333 };
exports.WHEEL_PER_WAVE = 20;
exports.WHEEL_COST = 50;
exports.LUCKY_REWARDS = [100, 300, 500, 900, 1000, 1200, 1400, 2000, 3000, 4000, 5000, 6500, 8000, 10000]
    .map((threshold, i) => {
    const currencies = ['recruit', 'gold', 'diamond', 'gold', 'recruit', 'diamond', 'gold', 'key'];
    const currency = currencies[i % currencies.length];
    const amounts = { recruit: 30, gold: 1000, diamond: 30, legend: 2, key: 1 };
    return { threshold, currency, amount: amounts[currency] * (1 + Math.floor(i / 5)) };
});
exports.WHEEL_SLICES = [
    { points: 50, weight: 38 }, { points: 100, weight: 27 }, { points: 200, weight: 17 },
    { points: 300, weight: 10 }, { points: 500, weight: 6 }, { points: 1000, weight: 2 },
];
exports.WHEEL_REWARDS = Array.from({ length: 30 }, (_, i) => {
    const currency = i % 10 === 9 ? 'key' : i % 5 === 4 ? 'recruit' : i % 2 === 1 ? 'diamond' : 'gold';
    return { threshold: (i + 1) * 100, currency, amount: currency === 'gold' ? 500 : currency === 'diamond' ? 10 : currency === 'key' ? 1 : 30 };
});
function dayKey(now) { return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-'); }
function battleSettlement(waves, lucky, rng = Math.random) {
    const completed = Math.max(0, Math.floor(waves));
    let legend = 0;
    for (let i = 0; i < completed; i++)
        if (rng() < .05)
            legend++;
    return {
        waves: completed, gold: completed * 160, experience: completed * 7, recruit: completed * 2,
        trophies: completed, legend, lucky, wheel: completed * exports.WHEEL_PER_WAVE,
    };
}
class ActivityBook {
    constructor(saved, now = new Date()) {
        this.save = saved !== null && saved !== void 0 ? saved : { lucky: { day: dayKey(now), points: 0, claimed: [] }, wheel: { tokens: 0, points: 0, claimed: [] } };
        this.refreshLucky(now);
    }
    refreshLucky(now = new Date()) {
        const day = dayKey(now);
        if (this.save.lucky.day === day)
            return false;
        this.save.lucky = { day, points: 0, claimed: [] };
        return true;
    }
    luckyRemaining(now = new Date()) {
        return Math.max(0, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime());
    }
    addLucky(amount, now = new Date()) {
        this.refreshLucky(now);
        const gained = Math.max(0, Math.min(exports.LUCKY_MAX - this.save.lucky.points, Math.floor(amount)));
        this.save.lucky.points += gained;
        return gained;
    }
    addWaves(count) { this.save.wheel.tokens += Math.max(0, Math.floor(count)) * exports.WHEEL_PER_WAVE; }
    getRewards(type) { return type === 'lucky' ? exports.LUCKY_REWARDS : exports.WHEEL_REWARDS; }
    claimable(type, threshold) {
        const progress = this.save[type];
        return progress.points >= threshold && !progress.claimed.includes(threshold);
    }
    claim(type, wallet, threshold, now = new Date()) {
        if (type === 'lucky')
            this.refreshLucky(now);
        const claimed = [];
        for (const reward of this.getRewards(type)) {
            if ((threshold != null && reward.threshold !== threshold) || !this.claimable(type, reward.threshold))
                continue;
            this.save[type].claimed.push(reward.threshold);
            wallet[reward.currency] += reward.amount;
            claimed.push(reward);
        }
        return claimed;
    }
    spin(count, rng = Math.random) {
        if ((count !== 1 && count !== 10) || this.save.wheel.tokens < count * exports.WHEEL_COST)
            return null;
        this.save.wheel.tokens -= count * exports.WHEEL_COST;
        const indices = [];
        let points = 0;
        for (let i = 0; i < count; i++) {
            let r = rng() * 100;
            let index = exports.WHEEL_SLICES.findIndex(s => (r -= s.weight) < 0);
            if (index < 0)
                index = exports.WHEEL_SLICES.length - 1;
            indices.push(index);
            points += exports.WHEEL_SLICES[index].points;
        }
        this.save.wheel.points += points;
        return { indices, points };
    }
}
exports.ActivityBook = ActivityBook;
