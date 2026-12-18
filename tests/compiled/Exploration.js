"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ExplorationBook = exports.CHESTS = void 0;
exports.CHESTS = [20, 40, 60, 80, 100];
const CHEST_POINTS = [5, 10, 15, 20, 30];
const metrics = [
    ['battles', '完成{n}场战斗', 1, 5],
    ['summons', '召唤{n}个小兵', 20, 100],
    ['kills', '击杀{n}个怪物', 100, 1000],
    ['waves', '通过{n}波防守', 10, 100],
    ['merges', '合成小兵{n}次', 5, 25],
    ['items', '获得{n}件装备', 1, 5],
    ['equips', '装配装备{n}次', 1, 5],
    ['equipMerges', '合成装备{n}次', 1, 3],
    ['heroes', '合成英雄{n}次', 1, 5],
    ['bosses', '击杀{n}只首领', 1, 5],
];
function periodTasks(weekly) {
    return metrics.map(([metric, text, day, week]) => {
        const goal = weekly ? week : day;
        return { id: metric, metric, title: text.replace('{n}', String(goal)), goal, reward: 10 };
    });
}
const DAILY = periodTasks(false);
const WEEKLY = periodTasks(true);
const GENERAL = metrics.flatMap(([metric, text, , week]) => [week, week * 5].map((goal, i) => ({
    id: metric + '-' + goal, metric, title: text.replace('{n}', String(goal)),
    goal, reward: i === 0 ? 20 : 50,
})));
GENERAL.push({ id: 'victory-1', metric: 'victories', title: '首次通过冰霜哨站', goal: 1, reward: 30 });
GENERAL.push({ id: 'stars-10', metric: 'stars', title: '英雄升星10次', goal: 10, reward: 30 });
function dateKey(date) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
}
function starts(now) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const week = new Date(day);
    week.setDate(week.getDate() - ((week.getDay() + 6) % 7));
    return { day, week };
}
function emptyPeriod(key) {
    return { key, counts: {}, claimed: [], chests: [] };
}
class ExplorationBook {
    constructor(saved, heroes, now = new Date()) {
        const { day, week } = starts(now);
        this.data = saved !== null && saved !== void 0 ? saved : {
            daily: emptyPeriod(dateKey(day)), weekly: emptyPeriod(dateKey(week)), lifetime: {}, claimed: [],
        };
        this.special = heroes.map(hero => ({
            id: hero.id, metric: 'hero:' + hero.id, title: '合成' + hero.name + '10次',
            goal: 10, reward: 30, portrait: hero.id,
        }));
        this.refresh(now);
    }
    get save() { return this.data; }
    refresh(now = new Date()) {
        const { day, week } = starts(now);
        let changed = false;
        for (const [tab, key] of [['daily', dateKey(day)], ['weekly', dateKey(week)]]) {
            if (this.data[tab].key !== key) {
                this.data[tab] = emptyPeriod(key);
                changed = true;
            }
        }
        return changed;
    }
    add(delta, now = new Date()) {
        var _a;
        let changed = this.refresh(now);
        for (const [metric, amount] of Object.entries(delta)) {
            if (!Number.isFinite(amount) || amount <= 0)
                continue;
            for (const counts of [this.data.daily.counts, this.data.weekly.counts, this.data.lifetime]) {
                counts[metric] = ((_a = counts[metric]) !== null && _a !== void 0 ? _a : 0) + amount;
            }
            changed = true;
        }
        return changed;
    }
    tasks(tab) {
        return tab === 'daily' ? DAILY : tab === 'weekly' ? WEEKLY : tab === 'general' ? GENERAL : this.special;
    }
    progress(tab, task) {
        var _a, _b, _c;
        const period = tab === 'daily' || tab === 'weekly' ? this.data[tab] : undefined;
        const count = (_b = ((_a = period === null || period === void 0 ? void 0 : period.counts) !== null && _a !== void 0 ? _a : this.data.lifetime)[task.metric]) !== null && _b !== void 0 ? _b : 0;
        const claimed = ((_c = period === null || period === void 0 ? void 0 : period.claimed) !== null && _c !== void 0 ? _c : this.data.claimed).includes(task.id);
        return { count: Math.min(count, task.goal), claimed, ready: !claimed && count >= task.goal };
    }
    claim(tab, id, now = new Date()) {
        this.refresh(now);
        const task = this.tasks(tab).find(t => t.id === id);
        if (!task || !this.progress(tab, task).ready)
            return 0;
        if (tab === 'daily' || tab === 'weekly') {
            this.data[tab].claimed.push(id);
            return 0; // Period tasks grant activity, chests grant account points.
        }
        this.data.claimed.push(id);
        return task.reward;
    }
    score(tab) {
        return this.tasks(tab).filter(t => this.data[tab].claimed.includes(t.id)).reduce((sum, t) => sum + t.reward, 0);
    }
    chestClaimed(tab, goal) { return this.data[tab].chests.includes(goal); }
    claimChest(tab, goal, now = new Date()) {
        this.refresh(now);
        const index = exports.CHESTS.indexOf(goal);
        if (index < 0 || this.score(tab) < goal || this.chestClaimed(tab, goal))
            return 0;
        this.data[tab].chests.push(goal);
        return CHEST_POINTS[index];
    }
    chestPoints(goal) { var _a; return (_a = CHEST_POINTS[exports.CHESTS.indexOf(goal)]) !== null && _a !== void 0 ? _a : 0; }
    remaining(tab, now = new Date()) {
        const { day, week } = starts(now);
        const end = tab === 'daily' ? day : week;
        end.setDate(end.getDate() + (tab === 'daily' ? 1 : 7));
        return Math.max(0, end.getTime() - now.getTime());
    }
}
exports.ExplorationBook = ExplorationBook;
