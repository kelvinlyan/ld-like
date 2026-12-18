import { AudioClip, AudioSource, Node, resources } from 'cc';

const CLIPS = [
    'music_home', 'music_battle', 'attack_slash', 'attack_bow', 'attack_gun',
    'attack_magic', 'attack_heavy', 'hit', 'hit_critical', 'skill_ice',
    'skill_fire', 'skill_lightning', 'skill_magic', 'skill_impact',
    'ultimate_physical', 'ultimate_magic', 'enemy_death', 'ui_click',
    'summon', 'reward', 'boss', 'victory', 'defeat',
] as const;
type ClipName = typeof CLIPS[number];

const BOW = new Set(['bow', 'iceBow', 'galeBow', 'hawkeye', 'shadowbow']);
const GUN = new Set(['cross', 'goldfang']);
const HEAVY = new Set(['hammer', 'shield', 'wardrum']);
const MAGIC = new Set(['ember', 'rune', 'fan', 'fire', 'star', 'thunder', 'nightmare', 'frostsong', 'fireling', 'starprayer', 'void']);
const PHYSICAL_ULT = new Set(['bloodblade', 'berserker', 'wardrum', 'goldfang', 'hawkeye', 'shadowbow']);

export class GameAudio {
    private clips = new Map<ClipName, AudioClip>();
    private music: AudioSource;
    private fx: AudioSource;
    private unlocked = false;
    private disposed = false;
    private track: ClipName = 'music_home';
    private heard = new WeakSet<object>();
    private lastPlayed = new Map<ClipName | string, number>();
    private clock = 0;

    constructor(parent: Node) {
        const root = new Node('GameAudio');
        parent.addChild(root);
        this.music = root.addComponent(AudioSource);
        this.music.loop = true;
        this.music.volume = .30;
        const effects = new Node('Effects');
        root.addChild(effects);
        this.fx = effects.addComponent(AudioSource);
        for (const name of CLIPS) {
            resources.load('audio/' + name, AudioClip, (err, clip) => {
                if (this.disposed) return;
                if (err || !clip) { console.warn('[音频] 加载失败', name, err); return; }
                this.clips.set(name, clip);
                if (name === this.track) this.syncMusic();
            });
        }
    }

    unlock() {
        if (this.unlocked) return;
        this.unlocked = true;
        this.syncMusic();
    }

    setBattle(active: boolean) {
        const track = active ? 'music_battle' : 'music_home';
        if (track === this.track) return;
        this.track = track;
        this.music.stop();
        this.syncMusic();
    }

    private syncMusic() {
        const clip = this.clips.get(this.track);
        if (!clip || !this.unlocked) return;
        if (this.music.clip === clip && this.music.playing) return;
        this.music.clip = clip;
        this.music.play();
    }

    tick(dt: number) { this.clock += dt; }

    play(name: ClipName, gain = .4, cooldown = .08, group: string = name) {
        if (!this.unlocked || this.disposed) return;
        const clip = this.clips.get(name);
        if (!clip || this.clock - (this.lastPlayed.get(group) ?? -Infinity) < cooldown) return;
        this.lastPlayed.set(group, this.clock);
        this.fx.playOneShot(clip, gain);
    }

    private attack(kind: string): ClipName {
        if (BOW.has(kind)) return 'attack_bow';
        if (GUN.has(kind)) return 'attack_gun';
        if (HEAVY.has(kind)) return 'attack_heavy';
        if (MAGIC.has(kind)) return 'attack_magic';
        return 'attack_slash';
    }

    private skill(key: string): ClipName {
        if (/ice|frost|gust|shatter/i.test(key)) return 'skill_ice';
        if (/fire|ember|ignite|meteor|blast|shell/i.test(key)) return 'skill_fire';
        if (/arc|thunder|lightning/i.test(key)) return 'skill_lightning';
        if (/hammer|quake|sweep|deadly|execute|pierce|split|assist/i.test(key)) return 'skill_impact';
        return 'skill_magic';
    }

    observeBattle(state: any) {
        // Existing projectiles/effects already carry the action and release timing.
        // Weak references keep repeated drawing and paused simulation silent.
        for (const shot of state.projectiles) {
            if (this.heard.has(shot) || shot.t < 0) continue;
            this.heard.add(shot);
            this.play(this.attack(shot.kind), .15, .075, 'attack');
        }
        for (const effect of state.effects) {
            if (this.heard.has(effect) || (effect.dur && effect.t > effect.dur)) continue;
            this.heard.add(effect);
            if (effect.kind === 'ultimate') {
                this.play(PHYSICAL_ULT.has(effect.key) ? 'ultimate_physical' : 'ultimate_magic', .54, .20, 'ultimate');
            } else if (effect.key === 'impact') {
                this.play('hit', .13, .065, 'hit');
            } else if (effect.kind === 'skill') {
                this.play(this.skill(effect.key), .27, .12, 'skill');
            } else if (effect.kind === 'poof') {
                this.play('enemy_death', .12, .13);
            }
        }
        for (const hit of state.floats) {
            if (this.heard.has(hit) || hit.victim == null) continue;
            this.heard.add(hit);
            if (hit.color === '#ffd34d') this.play('hit_critical', .18, .12, 'hit');
            else this.play('hit', .10, .065, 'hit');
        }
    }

    dispose() {
        this.disposed = true;
        this.music.stop();
        this.fx.stop();
    }
}
