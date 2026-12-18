export type Currency = 'gold' | 'diamond' | 'legend' | 'recruit' | 'key';
export type ShopSection = 'daily' | 'gold' | 'legend' | 'diamond';

export interface ShopProduct {
    readonly id: string;
    readonly name: string;
    readonly currency: Currency;
    readonly amount: number;
    readonly cost: number;
    readonly payment?: Currency;
    readonly limit?: number;
    readonly unavailable?: boolean;
}

export interface ShopSave {
    wallet: Record<Currency, number>;
    day: string;
    refreshes: number;
    bought: Record<string, number>;
}

export const CURRENCY_NAMES: Record<Currency, string> = { gold: '金币', diamond: '钻石', legend: '传说石', recruit: '招募令', key: '钥匙' };
export const SHOP_REFRESH_COST = 1000;
export const SHOP_REFRESH_LIMIT = 3;

const FREE_DIAMONDS: ShopProduct = { id: 'daily-diamond-free', name: '钻石', currency: 'diamond', amount: 30, cost: 0, limit: 2 };
const RECRUIT_ORDERS: ShopProduct = { id: 'daily-recruit', name: '招募令', currency: 'recruit', amount: 100, payment: 'gold', cost: 1000, limit: 1 };
const RELIC_KEYS: ShopProduct = { id: 'daily-key', name: '钥匙', currency: 'key', amount: 3, payment: 'gold', cost: 1000, limit: 1 };
const DAILY_OFFERS: ShopProduct[] = [
    { id: 'daily-diamond-small', name: '钻石', currency: 'diamond', amount: 20, payment: 'gold', cost: 500, limit: 1 },
    { id: 'daily-legend-two', name: '传说石', currency: 'legend', amount: 2, payment: 'diamond', cost: 180, limit: 1 },
    { id: 'daily-legend-one', name: '传说石', currency: 'legend', amount: 1, payment: 'gold', cost: 1000, limit: 1 },
    { id: 'daily-gold-large', name: '金币', currency: 'gold', amount: 8000, payment: 'diamond', cost: 360, limit: 1 },
    { id: 'daily-diamond-large', name: '钻石', currency: 'diamond', amount: 80, payment: 'gold', cost: 2200, limit: 1 },
    { id: 'daily-legend-five', name: '传说石', currency: 'legend', amount: 5, payment: 'diamond', cost: 450, limit: 1 },
    { id: 'daily-gold-medium', name: '金币', currency: 'gold', amount: 5000, payment: 'diamond', cost: 230, limit: 1 },
];

const GOLD: ShopProduct[] = [
    { id: 'gold-free', name: '金币补给', currency: 'gold', amount: 2000, cost: 0, limit: 1 },
    { id: 'gold-medium', name: '金币袋', currency: 'gold', amount: 20000, payment: 'diamond', cost: 1000 },
    { id: 'gold-large', name: '金币宝箱', currency: 'gold', amount: 100000, payment: 'diamond', cost: 5000 },
];
const LEGEND: ShopProduct[] = [
    { id: 'legend-small', name: '传说石', currency: 'legend', amount: 5, payment: 'diamond', cost: 500 },
    { id: 'legend-medium', name: '传说石匣', currency: 'legend', amount: 50, payment: 'diamond', cost: 5000 },
    { id: 'legend-large', name: '传说石宝箱', currency: 'legend', amount: 200, payment: 'diamond', cost: 20000 },
];
const DIAMONDS: ShopProduct[] = [1600, 4200, 11000].map(amount => ({
    id: 'diamond-' + amount, name: '钻石', currency: 'diamond', amount, cost: 0, unavailable: true,
}));

function localDay(now: Date) { return [now.getFullYear(), now.getMonth() + 1, now.getDate()].join('-'); }

export class ShopBook {
    readonly save: ShopSave;

    constructor(saved?: ShopSave, now = new Date()) {
        this.save = saved ?? { wallet: { gold: 0, diamond: 0, legend: 0, recruit: 1000, key: 10 }, day: localDay(now), refreshes: 0, bought: {} };
        // Migrate accounts created before recruitment was available.
        this.save.wallet.recruit ??= 1000;
        this.save.wallet.key ??= 10;
        this.refreshDay(now);
    }

    refreshDay(now = new Date()) {
        const day = localDay(now);
        if (day === this.save.day) return false;
        this.save.day = day;
        this.save.refreshes = 0;
        this.save.bought = {};
        return true;
    }

    remainingTime(now = new Date()) {
        const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        return Math.max(0, end.getTime() - now.getTime());
    }

    products(section: ShopSection): ShopProduct[] {
        if (section === 'gold') return GOLD;
        if (section === 'legend') return LEGEND;
        if (section === 'diamond') return DIAMONDS;
        const offset = this.save.refreshes * 3 % DAILY_OFFERS.length;
        return [FREE_DIAMONDS, RECRUIT_ORDERS, RELIC_KEYS, ...Array.from({ length: 3 }, (_, i) => DAILY_OFFERS[(i + offset) % DAILY_OFFERS.length])];
    }

    private purchaseKey(product: ShopProduct) {
        return product.id.startsWith('daily-') && product.cost > 0
            ? product.id + ':' + this.save.refreshes : product.id;
    }

    remaining(product: ShopProduct) {
        return product.limit == null ? Infinity : Math.max(0, product.limit - (this.save.bought[this.purchaseKey(product)] ?? 0));
    }

    purchase(id: string, now = new Date()): { ok: boolean; message: string } {
        this.refreshDay(now);
        const item = (['daily', 'gold', 'legend', 'diamond'] as const)
            .flatMap(section => this.products(section)).find(product => product.id === id);
        if (!item || item.unavailable) return { ok: false, message: '该商品暂未开放' };
        if (!this.remaining(item)) return { ok: false, message: '今日领取或购买次数已用完' };
        if (item.payment && this.save.wallet[item.payment] < item.cost) {
            return { ok: false, message: CURRENCY_NAMES[item.payment] + '不足' };
        }
        if (item.payment) this.save.wallet[item.payment] -= item.cost;
        this.save.wallet[item.currency] += item.amount;
        if (item.limit != null) {
            const key = this.purchaseKey(item);
            this.save.bought[key] = (this.save.bought[key] ?? 0) + 1;
        }
        return { ok: true, message: '获得 ' + item.amount + ' ' + CURRENCY_NAMES[item.currency] };
    }

    reroll(now = new Date()): { ok: boolean; message: string } {
        this.refreshDay(now);
        if (this.save.refreshes >= SHOP_REFRESH_LIMIT) return { ok: false, message: '今日刷新次数已用完' };
        if (this.save.wallet.gold < SHOP_REFRESH_COST) return { ok: false, message: '金币不足' };
        this.save.wallet.gold -= SHOP_REFRESH_COST;
        this.save.refreshes++;
        return { ok: true, message: '每日商品已刷新' };
    }
}
