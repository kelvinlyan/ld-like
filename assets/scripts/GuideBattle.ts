import R, { newHeroUnit } from './game/Logic';
import { MINION_GUIDE } from './game/MinionGuide';

// 独立演示局。只安排出怪、概率和回魔节奏，具体目标、解锁条件、表现仍由战斗逻辑决定。
export class GuideBattle {
    readonly state: any;
    readonly actor: any;
    private readonly hero: boolean;
    private nextCast = 2.65;
    private nextSpawn = 0;
    private captionUntil = 0;
    private title = '普攻';

    constructor(readonly def: any, level: number) {
        const s = this.state = R.createGame({ seed: 37, minionLevel: level, heroLevel: level });
        s.waveQueue = [];
        s.barPaused = true;
        s.events = [];
        this.hero = !!def.ultimate;
        const cell = def.range < 2 ? 0 : R.CONFIG.rules.cols + 1;
        if (this.hero) {
            this.actor = s.cells[cell] = newHeroUnit(s, def.id);
            if (['starprayer', 'nightmare', 'wardrum'].includes(def.kind)) {
                const ally = s.cells[cell === 0 ? 1 : cell - 1] = newHeroUnit(s, 'h_bloodblade');
                if (def.kind !== 'wardrum') ally.cd = Infinity;
                if (def.kind === 'wardrum') this.actor.assistHits = 5;
                if (def.kind === 'nightmare') this.actor.drainProgress = 9;
            }
        } else {
            this.actor = R.newMinionUnit(s, def.id);
            s.cells[cell] = { kind: 'minion', id: def.id, units: [this.actor] };
        }
        this.actor.cd = 0.3;
        // 分开展示普通攻击和概率技能，图鉴不必等几十次普攻才能看到一次触发。
        s.rng = () => this.actor.attacks % 3 === 2 ? 0 : 0.99;
        for (let d = -87; d <= 140; d += 31) this.spawn(d);
    }

    private spawn(offset: number) {
        const m = R.spawnMonster(this.state, { type: 'normal', wave: 1, hp: 1150, speedMul: 0.44 });
        m.dist = R.PATH.segs[0].len + offset;
        Object.assign(m, R.pathPos(m.dist));
    }

    private attackTitle() {
        const { actor, def, state: s } = this;
        const effect = (key: string) => s.effects.some(e => e.key === key);
        if (this.hero) {
            if (def.kind === 'nightmare' && effect('drain') && !effect('eclipse')) return def.skills[0].name;
            if (def.kind === 'fireling') return def.skills[effect('ember') ? 1 : 0].name;
            if (def.kind === 'frostsong' && !effect('iceSpike')) return def.skills[0].name;
            if (!actor.attackPose.power) return '普通攻击';
            return def.skills[def.kind === 'hawkeye' || def.kind === 'shadowbow' ? 0 : 1].name;
        }
        if (!actor.attackPose.power && !effect('arc')) return '普通攻击';
        const abilities = MINION_GUIDE.find(entry => entry.id === def.id)!.abilities;
        if (effect('rage') || (effect('shatter') && !effect('quake'))) return abilities[2].name;
        if (effect('iceBreak')) return abilities[1].name;
        return abilities[def.quality === 'blue' || def.quality === 'purple' ? 1 : 0].name;
    }

    update(dt: number) {
        const s = this.state, actor = this.actor;
        this.nextSpawn -= dt;
        if (this.nextSpawn <= 0) {
            this.spawn(-118);
            this.nextSpawn += 31 / (R.PATH.total / R.CONFIG.waves.lapSeconds * 0.44);
        }
        if (this.hero) {
            if (s.time >= this.nextCast && R.heroUltimateUnlocked(actor)) {
                actor.mana = R.heroManaCost(actor);
                this.nextCast += 6.4;
            }
            const ally = s.cells.find(c => c && c !== actor);
            if (ally && this.def.kind === 'nightmare') ally.mana = 75;
            if (ally && this.def.kind === 'starprayer') ally.mana = 0;
        }
        const before = actor.attacks;
        R.update(s, dt);
        s.monsters = s.monsters.filter(m => m.x < 490);
        if (actor.castPose && s.time - actor.castPose.at < 1.1) return this.def.ultimate.name;
        if (actor.attacks !== before) {
            this.captionUntil = s.time + 0.86;
            this.title = this.attackTitle();
        }
        return s.time < this.captionUntil ? this.title : '战斗演示';
    }
}
