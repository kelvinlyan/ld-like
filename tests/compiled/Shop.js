"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShopBook = exports.SHOP_REFRESH_LIMIT = exports.SHOP_REFRESH_COST = exports.CURRENCY_NAMES = void 0;
exports.CURRENCY_NAMES = { gold: '金币', diamond: '钻石', legend: '传说石', recruit: '招募令', key: '钥匙' };
exports.SHOP_REFRESH_COST = 1000;
exports.SHOP_REFRESH_LIMIT = 3;
const FREE_DIAMONDS = { id: 'daily-diamond-free', name: '钻石', currency: 'diamond', amount: 30, cost: 0, limit: 2 };
const RECRUIT_ORDERS = { id: 'daily-recruit', name: '招募令', currency: 'recruit', amount: 100, payment: 'gold', cost: 1000, limit: 1 };
const RELIC_KEYS = { id: 'daily-key', name: '钥匙', currency: 'key', amount: 3, payment: 'gold', cost: 1000, limit: 1 };
const DAILY_OFFERS = [
    { id: 'daily-diamond-small', name: '钻石', currency: 'diamond', amount: 20, payment: 'gold', cost: 500, limit: 1 },
    { id: 'daily-legend-two', name: '传说石', currency: 'legend', amount: 2, payment: 'diamond', cost: 180, limit: 1 },
    { id: 'daily-legend-one', name: '传说石', currency: 'legend', amount: 1, payment: 'gold', cost: 1000, limit: 1 },
    { id: 'daily-gold-large', name: '金币', currency: 'gold', amount: 8000, payment: 'diamond', cost: 360, limit: 1 },
    { id: 'daily-diamond-large', name: '钻石', currency: 'diamond', amount: 80, payment: 'gold', cost: 2200, limit: 1 },
    { id: 'daily-legend-five', name: '传说石', currency: 'legend', amount: 5, payment: 'diamond', cost: 450, limit: 1 },
    { id: 'daily-gold-medium', name: '金币', currency: 'gold', amount: 5000, payment: 'diamond', cost: 230, limit: 1 },
];
const GOLD = [
    { id: 'gold-free', name: '金币补给', currency: 'gold', amount: 2000, cost: 0, limit: 1 },
    { id: 'gold-medium', name: '金币袋', currency: 'gold', amount: 20000, payment: 'diamond', cost: 1000 },
    { id: 'gold-large', name: '金币宝箱', currency: 'gold', amount: 100000, payment: 'diamond', cost: 5000 },
];
const LEGEND = [
    { id: 'legend-small', name: '传说石', currency: 'legend', amount: 5, payment: 'diamond', cost: 500 },
    { id: 'legend-medium', name: '传说石匣', currency: 'legend', amount: 50, payment: 'diamond', cost: 5000 },
    { id: 'legend-large', name: '传说石宝箱', currency: 'legend', amount: 200, payment: 'diamond', cost: 20000 },
];
const DIAMONDS = [1600, 4200, 11000].map(amount => ({
    id: 'diamond-' + amount, name: '钻石', currency: 'diamond', amount, cost: 0, unavailable: true,
}));
function localDay(now) { return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-'); }
class ShopBook {
    constructor(saved, now = new Date()) {
        var _a, _b;
        var _c, _d;
        this.save = saved !== null && saved !== void 0 ? saved : { wallet: { gold: 0, diamond: 0, legend: 0, recruit: 1000, key: 10 }, day: localDay(now), refreshes: 0, bought: {} };
        // Migrate accounts created before recruitment was available.
        (_a = (_c = this.save.wallet).recruit) !== null && _a !== void 0 ? _a : (_c.recruit = 1000);
        (_b = (_d = this.save.wallet).key) !== null && _b !== void 0 ? _b : (_d.key = 10);
        this.refreshDay(now);
    }
    refreshDay(now = new Date()) {
        const day = localDay(now);
        if (day === this.save.day)
            return false;
        this.save.day = day;
        this.save.refreshes = 0;
        this.save.bought = {};
        return true;
    }
    remainingTime(now = new Date()) {
        const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        return Math.max(0, end.getTime() - now.getTime());
    }
    products(section) {
        if (section === 'gold')
            return GOLD;
        if (section === 'legend')
            return LEGEND;
        if (section === 'diamond')
            return DIAMONDS;
        const offset = this.save.refreshes * 3 % DAILY_OFFERS.length;
        return [FREE_DIAMONDS, RECRUIT_ORDERS, RELIC_KEYS, ...Array.from({ length: 3 }, (_, i) => DAILY_OFFERS[(i + offset) % DAILY_OFFERS.length])];
    }
    purchaseKey(product) {
        return product.id.startsWith('daily-') && product.cost > 0
            ? product.id + ':' + this.save.refreshes : product.id;
    }
    remaining(product) {
        var _a;
        return product.limit == null ? Infinity : Math.max(0, product.limit - ((_a = this.save.bought[this.purchaseKey(product)]) !== null && _a !== void 0 ? _a : 0));
    }
    purchase(id, now = new Date()) {
        var _a;
        this.refreshDay(now);
        const item = ['daily', 'gold', 'legend', 'diamond']
            .flatMap(section => this.products(section)).find(product => product.id === id);
        if (!item || item.unavailable)
            return { ok: false, message: '该商品暂未开放' };
        if (!this.remaining(item))
            return { ok: false, message: '今日领取或购买次数已用完' };
        if (item.payment && this.save.wallet[item.payment] < item.cost) {
            return { ok: false, message: exports.CURRENCY_NAMES[item.payment] + '不足' };
        }
        if (item.payment)
            this.save.wallet[item.payment] -= item.cost;
        this.save.wallet[item.currency] += item.amount;
        if (item.limit != null) {
            const key = this.purchaseKey(item);
            this.save.bought[key] = ((_a = this.save.bought[key]) !== null && _a !== void 0 ? _a : 0) + 1;
        }
        return { ok: true, message: '获得 ' + item.amount + ' ' + exports.CURRENCY_NAMES[item.currency] };
    }
    reroll(now = new Date()) {
        this.refreshDay(now);
        if (this.save.refreshes >= exports.SHOP_REFRESH_LIMIT)
            return { ok: false, message: '今日刷新次数已用完' };
        if (this.save.wallet.gold < exports.SHOP_REFRESH_COST)
            return { ok: false, message: '金币不足' };
        this.save.wallet.gold -= exports.SHOP_REFRESH_COST;
        this.save.refreshes++;
        return { ok: true, message: '每日商品已刷新' };
    }
}
exports.ShopBook = ShopBook;
