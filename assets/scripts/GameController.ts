// 肉鸽塔防 —— Cocos Creator 3.8.5 表现层与交互层。
// 对应浏览器版：js/render.js（canvas 绘制）+ js/main.js（界面与交互）+ index.html / css/style.css（界面布局）。
// 逻辑坐标沿用浏览器版的 540 × 960（左上角为原点、y 向下）；Stage 节点整体放大 2 倍，对应 1080 × 1920 设计分辨率。
// 规则全部由 ./game/Logic 提供，这里只负责显示和把操作转交给逻辑函数。
import {
    _decorator, Component, Node, Sprite, Label, Graphics, UITransform, UIOpacity, Color, SpriteFrame,
    resources, sys, Vec3, EventTouch, Layers, tween, view,
} from 'cc';
import R from './game/Logic';

const { ccclass } = _decorator;

const C: any = R.CONFIG;
const L: any = R.LAYOUT;

// ---------- 小工具 ----------
function hex(h: string, a?: number): Color {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    return new Color((n >> 16) & 255, (n >> 8) & 255, n & 255, a == null ? 255 : Math.round(a * 255));
}
function rgba(r: number, g: number, b: number, a: number): Color { return new Color(r, g, b, Math.round(a * 255)); }
// 浏览器坐标（左上原点、y 向下）→ Stage 本地坐标（中心原点、y 向上）
function X(x: number): number { return x - L.W / 2; }
function Y(y: number): number { return L.H / 2 - y; }

const QUALITY_COLOR: Record<string, string> = { white: '#f2efe6', green: '#8bd68a', blue: '#4fb3ff', purple: '#b46cff' };
const UNIT_IDS: string[] = [...C.minions, ...C.heroes].map(def => def.id);
const TOP_QUALITY = C.qualities[C.qualities.length - 1];
const MINION_SCALE = 0.9;

interface MinionMotion {
    lift: number;
    sway: number;
    breath: number;
    step: number;
    tilt: number;
    jump: number;
    duration: number;
    effect: 'arrow' | 'slash' | 'flame' | 'impact' | 'spark' | 'frost' | 'star';
    color: string;
}

// 位移以单兵显示尺寸为基准，负的 step 表示发射后的后坐。
const MINION_MOTION: Record<string, MinionMotion> = {
    bow:     { lift: 0.4, sway: 1.6, breath: 0.025, step: -3, tilt: -7,  jump: 0,   duration: 0.28, effect: 'arrow',  color: '#f5dfb4' },
    dagger:  { lift: 0.5, sway: 2.4, breath: 0.035, step: 10, tilt: 18,  jump: 1,   duration: 0.29, effect: 'slash',  color: '#fff0d5' },
    ember:   { lift: 0.6, sway: 0.5, breath: 0.069, step: 2,  tilt: 3,   jump: 4,   duration: 0.40, effect: 'flame',  color: '#ff913c' },
    iceBow:  { lift: 0.4, sway: 2.2, breath: 0.035, step: -4, tilt: -8,  jump: 1,   duration: 0.32, effect: 'arrow',  color: '#9fecff' },
    hammer:  { lift: 0,   sway: 1.2, breath: 0.012, step: 6,  tilt: 23,  jump: 0,   duration: 0.38, effect: 'impact', color: '#ffd19a' },
    rune:    { lift: 1.0, sway: 2.0, breath: 0.024, step: 4,  tilt: 11,  jump: 3,   duration: 0.35, effect: 'spark',  color: '#ffe870' },
    fan:     { lift: 0.7, sway: 1.8, breath: 0.028, step: 1,  tilt: 14,  jump: 2,   duration: 0.42, effect: 'frost',  color: '#a8e8ff' },
    cross:   { lift: 0.1, sway: 0.7, breath: 0.018, step: -6, tilt: -6,  jump: 0,   duration: 0.30, effect: 'arrow',  color: '#ffcb86' },
    fire:    { lift: 1.2, sway: 1.0, breath: 0.045, step: -3, tilt: -8,  jump: 5,   duration: 0.43, effect: 'flame',  color: '#ff6540' },
    galeBow: { lift: 0.6, sway: 2.0, breath: 0.039, step: 6,  tilt: 9,   jump: 5,   duration: 0.26, effect: 'arrow',  color: '#83f3dc' },
    shield:  { lift: 0,   sway: 0.9, breath: 0.010, step: 9,  tilt: 8,   jump: 0,   duration: 0.36, effect: 'impact', color: '#ffd18b' },
    star:    { lift: 1.6, sway: 1.7, breath: 0.028, step: 2,  tilt: 6,   jump: 6,   duration: 0.44, effect: 'star',   color: '#ffe5a1' },
};

interface MinionUnit {
    uid: number;
    silence: number;
    attackPose?: { at: number; facing: number; interval: number };
}

interface Rect { x: number; y: number; w: number; h: number; }
function inRect(p: { x: number; y: number }, r: Rect, pad = 0): boolean {
    return p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad;
}

// ---------- 节点创建 ----------
function mkNode(name: string, parent: Node, w = 0, h = 0): Node {
    const n = new Node(name);
    n.layer = Layers.Enum.UI_2D;
    const ui = n.addComponent(UITransform);
    ui.setContentSize(w, h);
    parent.addChild(n);
    return n;
}
function ui(n: Node): UITransform { return n.getComponent(UITransform)!; }
// 以浏览器坐标的左上角放置节点（节点锚点为中心）
function placeTL(n: Node, x: number, y: number, w?: number, h?: number): void {
    const t = ui(n);
    if (w != null && h != null) t.setContentSize(w, h);
    n.setPosition(X(x + t.width / 2), Y(y + t.height / 2), 0);
}
function placeCenter(n: Node, cx: number, cy: number): void { n.setPosition(X(cx), Y(cy), 0); }

interface TextOpt { size?: number; color?: string; alpha?: number; bold?: boolean; align?: number; outline?: string; outlineW?: number; w?: number; h?: number; wrap?: boolean; lh?: number; }
function mkLabel(name: string, parent: Node, text: string, o: TextOpt = {}): Label {
    const size = o.size || 20;
    const n = mkNode(name, parent, o.w || Math.max(10, text.length * size), o.h || size * 1.3);
    const lb = n.addComponent(Label);
    lb.useSystemFont = true;
    lb.fontFamily = 'Noto Sans CJK SC, PingFang SC, Microsoft YaHei, sans-serif';
    lb.string = text;
    lb.fontSize = size;
    lb.lineHeight = o.lh || Math.round(size * 1.25);
    lb.isBold = o.bold !== false;
    lb.color = hex(o.color || '#ffffff', o.alpha);
    lb.horizontalAlign = o.align == null ? Label.HorizontalAlign.CENTER : o.align;
    lb.verticalAlign = Label.VerticalAlign.CENTER;
    lb.overflow = o.wrap ? Label.Overflow.RESIZE_HEIGHT : Label.Overflow.NONE;
    lb.enableWrapText = !!o.wrap;
    if (o.outline) { lb.enableOutline = true; lb.outlineColor = hex(o.outline); lb.outlineWidth = o.outlineW || 2; }
    return lb;
}
function setText(lb: Label, s: string): void { if (lb.string !== s) lb.string = s; }

// 在 Graphics 上以浏览器坐标绘制
class Pen {
    g: Graphics;
    constructor(g: Graphics) { this.g = g; }
    fill(c: Color) { this.g.fillColor = c; }
    stroke(c: Color, w: number) { this.g.strokeColor = c; this.g.lineWidth = w; }
    rrFill(x: number, y: number, w: number, h: number, r: number, c: Color) {
        const g = this.g; g.fillColor = c; g.roundRect(X(x), Y(y + h), w, h, r); g.fill();
    }
    rrStroke(x: number, y: number, w: number, h: number, r: number, c: Color, lw: number) {
        const g = this.g; g.strokeColor = c; g.lineWidth = lw; g.roundRect(X(x), Y(y + h), w, h, r); g.stroke();
    }
    rrFillStroke(x: number, y: number, w: number, h: number, r: number, fill: Color, stroke: Color, lw: number) {
        const g = this.g; g.fillColor = fill; g.strokeColor = stroke; g.lineWidth = lw;
        g.roundRect(X(x), Y(y + h), w, h, r); g.fill(); g.stroke();
    }
    rectFill(x: number, y: number, w: number, h: number, c: Color) { const g = this.g; g.fillColor = c; g.rect(X(x), Y(y + h), w, h); g.fill(); }
    circleFill(cx: number, cy: number, r: number, c: Color) { const g = this.g; g.fillColor = c; g.circle(X(cx), Y(cy), r); g.fill(); }
    circleStroke(cx: number, cy: number, r: number, c: Color, lw: number) { const g = this.g; g.strokeColor = c; g.lineWidth = lw; g.circle(X(cx), Y(cy), r); g.stroke(); }
    ellipseFill(cx: number, cy: number, rx: number, ry: number, c: Color) { const g = this.g; g.fillColor = c; g.ellipse(X(cx), Y(cy), rx, ry); g.fill(); }
    ellipseStroke(cx: number, cy: number, rx: number, ry: number, c: Color, lw: number) { const g = this.g; g.strokeColor = c; g.lineWidth = lw; g.ellipse(X(cx), Y(cy), rx, ry); g.stroke(); }
    poly(pts: number[][], c: Color, strokeC?: Color, lw?: number) {
        const g = this.g; g.fillColor = c;
        g.moveTo(X(pts[0][0]), Y(pts[0][1]));
        for (let i = 1; i < pts.length; i++) g.lineTo(X(pts[i][0]), Y(pts[i][1]));
        g.close(); g.fill();
        if (strokeC) { g.strokeColor = strokeC; g.lineWidth = lw || 1; g.stroke(); }
    }
    line(x1: number, y1: number, x2: number, y2: number, c: Color, lw: number) {
        const g = this.g; g.strokeColor = c; g.lineWidth = lw; g.moveTo(X(x1), Y(y1)); g.lineTo(X(x2), Y(y2)); g.stroke();
    }
}

// 一个可复用的图片精灵（锚点在底部中心）
interface UnitSprite { node: Node; sprite: Sprite; id: string; }
interface Pool<T> { items: T[]; used: number; }

@ccclass('GameController')
export class GameController extends Component {
    // ---------- 运行状态（对应 main.js 的模块变量） ----------
    private meta: any = { points: 0 };
    private state: any = null;
    private started = false;
    private paused = false;
    private ended = false;
    private speed = 1;
    private view: any = { dragFrom: null, dragPos: null, dropTarget: null };

    private frames: { [id: string]: SpriteFrame } = {};
    private artReady = false;
    private artFailed: string[] = [];

    // 节点
    private stage: Node = null!;
    private boardG: Graphics = null!;
    private shadowG: Graphics = null!;
    private monsterG: Graphics = null!;
    private fxG: Graphics = null!;
    private unitLayer: Node = null!;
    private monsterLabelLayer: Node = null!;
    private floatLayer: Node = null!;
    private hud: Node = null!;

    private unitPool: Pool<UnitSprite> = { items: [], used: 0 };
    private iconPool: Pool<UnitSprite> = { items: [], used: 0 };
    private monsterLabels: Pool<Label> = { items: [], used: 0 };
    private floatLabels: Pool<Label> = { items: [], used: 0 };
    private badgeLabels: Pool<Label> = { items: [], used: 0 };
    private silenceLabels: Pool<Label> = { items: [], used: 0 };

    // HUD 引用
    private hudRefs: any = {};
    private panels: any = {};
    private toastTimer = 0;
    private levelPop = 0;

    // 指针状态
    private ptr: any = null;
    private bdrag: any = null;
    private bagSel: number | null = null;
    private mythSig = '';
    private bagSig = '';
    private mythOpen = false;
    private bagOpen = false;

    // 命中区域（浏览器坐标），每帧由布局函数写入
    private hits: any = {};
    private startProv: Node | null = null;
    private startRules: Node | null = null;

    onLoad() {
        this.meta = this.loadMeta();
        this.state = R.createGame({ metaPopBonus: R.metaBonusFromPoints(this.meta.points) });
        this.buildScene();
        this.loadArt();
        this.node.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.on(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        this.node.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.node.on(Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
    }

    // ---------- 局外养成（与浏览器版相同的 localStorage 键） ----------
    private loadMeta() {
        try { return JSON.parse(sys.localStorage.getItem(C.meta.storageKey) as string) || { points: 0 }; } catch (e) { return { points: 0 }; }
    }
    private saveMeta(m: any) { try { sys.localStorage.setItem(C.meta.storageKey, JSON.stringify(m)); } catch (e) {} }

    // ---------- 角色图片 ----------
    private loadArt() {
        let left = UNIT_IDS.length;
        UNIT_IDS.forEach((id) => {
            resources.load('units/' + id + '/spriteFrame', SpriteFrame, (err, sf) => {
                if (err || !sf) { this.artFailed.push(id); console.error('[肉鸽塔防] 角色图片加载失败：' + id, err); }
                else this.frames[id] = sf;
                left--;
                if (left === 0) {
                    this.artReady = true;
                    if (this.artFailed.length) console.error('[肉鸽塔防] 以下角色图片未能加载：' + this.artFailed.join(', '));
                }
            });
        });
        resources.load('bg/spriteFrame', SpriteFrame, (err, sf) => {
            if (!err && sf && this.hudRefs.bg) { this.hudRefs.bg.spriteFrame = sf; }
            else if (err) console.error('[肉鸽塔防] 背景加载失败', err);
        });
    }

    // =====================================================================
    //  场景搭建：全部是引擎节点（Sprite / Label / Graphics）
    // =====================================================================
    private buildScene() {
        const canvas = this.node;
        // Stage：540 × 960 逻辑区域，放大 2 倍
        this.stage = mkNode('Stage', canvas, L.W, L.H);
        this.stage.setScale(2, 2, 1);

        // 洞窟底图与按实际格线、行走路线绘制的战场表层。
        const bg = mkNode('Background', this.stage, L.W, L.H);
        const bgSp = bg.addComponent(Sprite);
        bgSp.sizeMode = Sprite.SizeMode.CUSTOM;
        bgSp.type = Sprite.Type.SIMPLE;
        ui(bg).setContentSize(L.W, L.H);
        this.hudRefs.bg = bgSp;

        const arena = mkNode('ArenaSurface', this.stage);
        this.drawArena(new Pen(arena.addComponent(Graphics)));
        const board = mkNode('Board', this.stage);
        this.boardG = board.addComponent(Graphics);
        const shadows = mkNode('UnitShadows', this.stage);
        this.shadowG = shadows.addComponent(Graphics);
        this.unitLayer = mkNode('Units', this.stage);
        const monsters = mkNode('Monsters', this.stage);
        this.monsterG = monsters.addComponent(Graphics);
        this.monsterLabelLayer = mkNode('MonsterLabels', this.stage);
        const fx = mkNode('Effects', this.stage);
        this.fxG = fx.addComponent(Graphics);
        this.floatLayer = mkNode('FloatTexts', this.stage);
        this.hud = mkNode('HUD', this.stage);

        this.buildHud();
        this.buildCellActions();
        this.buildPanels();
    }

    // 圆角面板背景：用 Graphics 画
    private panelBg(name: string, parent: Node, w: number, h: number, fill: Color, border?: Color, bw = 0, r = 12, shadow?: Color): { node: Node; g: Graphics } {
        const n = mkNode(name, parent, w, h);
        const g = n.addComponent(Graphics);
        if (shadow) { g.fillColor = shadow; g.roundRect(-w / 2, -h / 2 - 5, w, h, r); g.fill(); }
        g.fillColor = fill;
        g.roundRect(-w / 2, -h / 2, w, h, r); g.fill();
        if (border && bw > 0) { g.strokeColor = border; g.lineWidth = bw; g.roundRect(-w / 2, -h / 2, w, h, r); g.stroke(); }
        return { node: n, g };
    }

    private buildHud() {
        const H = this.hud;
        const refs = this.hudRefs;

        // 暂停按钮
        const pause = mkNode('PauseButton', H, 54, 54);
        placeTL(pause, 22, 26);
        const pg = pause.addComponent(Graphics);
        pg.fillColor = hex('#151b24'); pg.circle(0, -4, 27); pg.fill();
        pg.fillColor = hex('#2f3947'); pg.circle(0, 0, 27); pg.fill();
        pg.fillColor = hex('#4d5968'); pg.circle(-4, 5, 18); pg.fill();
        pg.strokeColor = hex('#1d2430'); pg.lineWidth = 4; pg.circle(0, 0, 25); pg.stroke();
        pg.fillColor = hex('#e8eef7'); pg.roundRect(-11, -12, 8, 24, 3); pg.fill(); pg.roundRect(3, -12, 8, 24, 3); pg.fill();
        refs.pause = { x: 22, y: 26, w: 54, h: 54 };

        // 波次框
        const wave = mkNode('WaveBox', H, 270, 92);
        placeTL(wave, 135, 22);
        const wg = wave.addComponent(Graphics);
        wg.fillColor = rgba(23, 19, 25, 0.58); wg.roundRect(-135, -52, 270, 92, 14); wg.fill();
        wg.fillColor = hex('#4b3e43'); wg.roundRect(-135, -46, 270, 92, 14); wg.fill();
        wg.fillColor = hex('#654f51'); wg.roundRect(-130, -39, 260, 79, 10); wg.fill();
        wg.strokeColor = hex('#352a33'); wg.lineWidth = 3; wg.roundRect(-135, -46, 270, 92, 14); wg.stroke();
        wg.strokeColor = hex('#a58676'); wg.lineWidth = 1.5; wg.moveTo(-119, 40); wg.lineTo(119, 40); wg.stroke();
        refs.waveText = mkLabel('WaveText', wave, 'WAVE 1', { size: 38, color: '#fff0d8', outline: '#32262e', outlineW: 3 });
        refs.waveText.node.setPosition(0, 14, 0);
        refs.waveClock = mkLabel('WaveClock', wave, '00:18', { size: 28, outline: '#32262e', outlineW: 2 });
        refs.waveClock.node.setPosition(0, -22, 0);

        // 波次进度条
        const bar = mkNode('WaveBar', H, 240, 16);
        placeTL(bar, 150, 124);
        const bgG = bar.addComponent(Graphics);
        bgG.fillColor = hex('#3a2230'); bgG.roundRect(-120, -8, 240, 16, 8); bgG.fill();
        bgG.strokeColor = hex('#2a1620'); bgG.lineWidth = 3; bgG.roundRect(-120, -8, 240, 16, 8); bgG.stroke();
        const barFill = mkNode('WaveBarFill', bar);
        refs.barFill = barFill.addComponent(Graphics);

        // 怪物数量
        const skull = mkNode('MonsterCount', H, 190, 44);
        placeTL(skull, 175, 148);
        refs.skullG = skull.addComponent(Graphics);
        this.drawSkullBox(false);
        mkLabel('Skull', skull, '☠', { size: 28, color: '#f1e6d8' }).node.setPosition(-42, 0, 0);
        refs.monsterCount = mkLabel('Count', skull, '0 / 50', { size: 26 });
        refs.monsterCount.node.setPosition(16, 0, 0);

        // Boss 信息
        const boss = mkNode('BossBox', H, 300, 78);
        placeTL(boss, 120, 200);
        const bog = boss.addComponent(Graphics);
        bog.fillColor = rgba(40, 16, 26, 0.85); bog.roundRect(-150, -39, 300, 78, 12); bog.fill();
        bog.strokeColor = hex('#ff5a6e'); bog.lineWidth = 3; bog.roundRect(-150, -39, 300, 78, 12); bog.stroke();
        refs.bossName = mkLabel('BossName', boss, '', { size: 20 });
        refs.bossName.node.setPosition(0, 24, 0);
        bog.fillColor = hex('#2a1620'); bog.roundRect(-138, -2, 276, 12, 6); bog.fill();
        const bossFill = mkNode('BossHpFill', boss);
        refs.bossFill = bossFill.addComponent(Graphics);
        refs.bossCd = mkLabel('BossCd', boss, '', { size: 18, color: '#ffe066' });
        refs.bossCd.node.setPosition(0, -22, 0);
        boss.active = false;
        refs.bossBox = boss;

        // 等级与经验（右上角）
        const lv = mkNode('LevelBox', H, 112, 72);
        placeTL(lv, 416, 24);
        const lg = lv.addComponent(Graphics);
        lg.fillColor = hex('#16223d'); lg.roundRect(-56, -36 - 4, 112, 72, 14); lg.fill();
        lg.fillColor = hex('#32497a'); lg.roundRect(-56, -36, 112, 72, 14); lg.fill();
        lg.fillColor = hex('#4f6fa8'); lg.roundRect(-52, 2, 104, 32, 10); lg.fill();
        lg.strokeColor = hex('#1f2f52'); lg.lineWidth = 4; lg.roundRect(-56, -36, 112, 72, 14); lg.stroke();
        mkLabel('LvLabel', lv, 'Lv', { size: 16 }).node.setPosition(-16, 18, 0);
        refs.levelText = mkLabel('LevelText', lv, '1', { size: 24, color: '#ffe27a', outline: '#16223d', outlineW: 2 });
        refs.levelText.node.setPosition(8, 18, 0);
        lg.fillColor = hex('#1c2740'); lg.roundRect(-48, -12, 96, 16, 8); lg.fill();
        lg.strokeColor = hex('#14203a'); lg.lineWidth = 2; lg.roundRect(-48, -12, 96, 16, 8); lg.stroke();
        const xpFill = mkNode('XpFill', lv);
        refs.xpFill = xpFill.addComponent(Graphics);
        refs.xpText = mkLabel('XpText', lv, '0 / 6', { size: 11, outline: '#000000', outlineW: 1 });
        refs.xpText.node.setPosition(0, -4, 0);
        mkLabel('LvProv', lv, '经验暂定', { size: 10, color: '#cfe0ff', alpha: 0.85, bold: false }).node.setPosition(0, -24, 0);
        refs.levelBox = lv;

        // 野怪按钮
        const elite = mkNode('EliteButton', H, 62, 84);
        const eliteY = 230;
        placeTL(elite, 8, eliteY);
        const eg = elite.addComponent(Graphics);
        eg.fillColor = hex('#22140a'); eg.roundRect(-31, -42 - 4, 62, 84, 14); eg.fill();
        eg.fillColor = hex('#4f3322'); eg.roundRect(-31, -42, 62, 84, 14); eg.fill();
        eg.fillColor = hex('#7a5236'); eg.roundRect(-27, 0, 54, 38, 10); eg.fill();
        eg.strokeColor = hex('#33200f'); eg.lineWidth = 4; eg.roundRect(-31, -42, 62, 84, 14); eg.stroke();
        refs.eliteIcon = mkLabel('EliteIcon', elite, '✦', { size: 26, color: '#ffe9a8' });
        refs.eliteIcon.node.setPosition(0, 14, 0);
        refs.eliteLabel = mkLabel('EliteLabel', elite, '野怪', { size: 20 });
        refs.eliteLabel.node.setPosition(0, -14, 0);
        refs.eliteCd = mkLabel('EliteCd', H, '', { size: 16, color: '#ffe066', outline: '#000000', outlineW: 2 });
        placeCenter(refs.eliteCd.node, 8 + 31, eliteY + 84 + 12);
        refs.eliteOpacity = elite.addComponent(UIOpacity);
        refs.elite = { x: 8, y: eliteY, w: 62, h: 84 };

        // 金币与人口
        const res = mkNode('ResourceBar', H, 300, 46);
        placeTL(res, 120, 742);
        const rg = res.addComponent(Graphics);
        rg.fillColor = rgba(42, 35, 44, 0.91); rg.roundRect(-150, -23, 300, 46, 23); rg.fill();
        rg.strokeColor = hex('#8b6c63'); rg.lineWidth = 1.6; rg.roundRect(-150, -23, 300, 46, 23); rg.stroke();
        this.drawCoin(rg, -100, 0, 14);
        refs.goldText = mkLabel('GoldText', res, '150', { size: 26 });
        refs.goldText.node.setPosition(-62, 0, 0);
        mkLabel('PopIco', res, '●', { size: 28, color: '#ffd27a' }).node.setPosition(8, 0, 0);
        refs.popText = mkLabel('PopText', res, '0 / 20', { size: 26 });
        refs.popText.node.setPosition(62, 0, 0);

        // 已获得 buff 列表
        refs.buffList = mkLabel('BuffList', H, '', { size: 12, color: '#ffe9a8', bold: false, w: 520, wrap: true });
        placeCenter(refs.buffList.node, 270, 690 + 10);

        // 底部按钮：神话 / 召唤 / 装备
        const sideW = 104, sumW = 210, gap = 22;
        const total = sideW + gap + sumW + gap + sideW;
        const left0 = (L.W - total) / 2;
        const bottomY = L.H - 22;
        const myth = this.sideButton(H, 'MythButton', left0, bottomY - sideW, 'myth');
        refs.mythDot = mkNode('MythDot', myth, 18, 18);
        refs.mythDot.setPosition(sideW / 2 - 6 - 9, sideW / 2 - 6 - 9, 0);
        const dg = refs.mythDot.addComponent(Graphics);
        dg.fillColor = hex('#ff3b4a'); dg.circle(0, 0, 9); dg.fill();
        dg.strokeColor = hex('#ffffff'); dg.lineWidth = 2; dg.circle(0, 0, 9); dg.stroke();
        refs.mythDot.active = false;
        refs.myth = { x: left0, y: bottomY - sideW, w: sideW, h: sideW };

        const sx = left0 + sideW + gap;
        const sum = mkNode('SummonButton', H, sumW, 118);
        placeTL(sum, sx, bottomY - 118);
        const sg = sum.addComponent(Graphics);
        sg.fillColor = hex('#40282b'); sg.roundRect(-sumW / 2, -66, sumW, 118, 18); sg.fill();
        sg.fillColor = hex('#b8732c'); sg.roundRect(-sumW / 2, -59, sumW, 118, 18); sg.fill();
        sg.fillColor = hex('#efb94f'); sg.roundRect(-sumW / 2 + 5, -52, sumW - 10, 105, 14); sg.fill();
        sg.strokeColor = hex('#53343a'); sg.lineWidth = 3; sg.roundRect(-sumW / 2, -59, sumW, 118, 18); sg.stroke();
        sg.strokeColor = hex('#ffe09c'); sg.lineWidth = 2; sg.moveTo(-85, 51); sg.lineTo(85, 51); sg.stroke();
        sg.fillColor = hex('#71462f'); sg.roundRect(-48, -44, 96, 32, 14); sg.fill();
        mkLabel('SummonLabel', sum, '召 唤', { size: 44, outline: '#6a432e', outlineW: 3 }).node.setPosition(0, 16, 0);
        this.drawCoin(sg, -16, -28, 11);
        refs.costText = mkLabel('CostText', sum, '30', { size: 26, outline: '#8a5a00', outlineW: 2 });
        refs.costText.node.setPosition(14, -28, 0);
        refs.summonOpacity = sum.addComponent(UIOpacity);
        refs.summon = { x: sx, y: bottomY - 118, w: sumW, h: 118 };

        const bx = sx + sumW + gap;
        const bag = this.sideButton(H, 'BagButton', bx, bottomY - sideW, 'bag');
        const bc = mkNode('BagCount', bag, 30, 26);
        bc.setPosition(sideW / 2 + 6 - 13, sideW / 2 + 8 - 13, 0);
        const bcg = bc.addComponent(Graphics);
        bcg.fillColor = hex('#2b3340'); bcg.roundRect(-15, -13, 30, 26, 13); bcg.fill();
        bcg.strokeColor = hex('#ffffff'); bcg.lineWidth = 2; bcg.roundRect(-15, -13, 30, 26, 13); bcg.stroke();
        refs.bagCount = mkLabel('BagCountText', bc, '0', { size: 15 });
        refs.bag = { x: bx, y: bottomY - sideW, w: sideW, h: sideW };

        // 提示
        const toast = mkNode('Toast', H, 200, 48);
        const tg = toast.addComponent(Graphics);
        refs.toastG = tg;
        refs.toast = mkLabel('ToastText', toast, '', { size: 22 });
        toast.active = false;
        refs.toastNode = toast;
    }

    private drawSkullBox(danger: boolean) {
        const g: Graphics = this.hudRefs.skullG;
        g.clear();
        g.fillColor = hex(danger ? '#6a1d2a' : '#2b2430'); g.roundRect(-95, -22, 190, 44, 22); g.fill();
        g.strokeColor = hex('#1a141c'); g.lineWidth = 3; g.roundRect(-95, -22, 190, 44, 22); g.stroke();
        this.hudRefs.skullDanger = danger;
    }

    private drawCoin(g: Graphics, cx: number, cy: number, r: number) {
        g.fillColor = hex('#8a5a00'); g.circle(cx, cy, r); g.fill();
        g.fillColor = hex('#f2b21f'); g.circle(cx, cy, r - 2.5); g.fill();
        g.fillColor = hex('#fff1a0'); g.circle(cx - r * 0.25, cy + r * 0.3, r * 0.35); g.fill();
    }

    private sideButton(parent: Node, name: string, x: number, y: number, kind: 'myth' | 'bag'): Node {
        const s = 104;
        const n = mkNode(name, parent, s, s);
        placeTL(n, x, y);
        const g = n.addComponent(Graphics);
        g.fillColor = hex('#12171e'); g.roundRect(-s / 2, -s / 2 - 6, s, s, 22); g.fill();
        g.fillColor = hex('#2b3340'); g.roundRect(-s / 2, -s / 2, s, s, 22); g.fill();
        g.fillColor = hex('#4b5566'); g.roundRect(-s / 2 + 5, 0, s - 10, s / 2 - 5, 16); g.fill();
        g.strokeColor = hex('#1b212b'); g.lineWidth = 5; g.roundRect(-s / 2, -s / 2, s, s, 22); g.stroke();
        if (kind === 'myth') {
            mkLabel('MythIcon', n, '♛', { size: 40, color: '#ffcf4a', outline: '#8a3a00', outlineW: 2 }).node.setPosition(0, 14, 0);
            mkLabel('MythText', n, '神话', { size: 22 }).node.setPosition(0, -26, 0);
        } else {
            // 背包图标
            g.fillColor = hex('#0f5a2e'); g.roundRect(-22, -8 - 20, 44, 40, 8); g.fill();
            g.fillColor = hex('#1f9a52'); g.roundRect(-19, -8 - 17, 38, 34, 6); g.fill();
            g.fillColor = hex('#3fd07a'); g.roundRect(-19, -8, 38, 17, 6); g.fill();
            g.strokeColor = hex('#0f5a2e'); g.lineWidth = 3; g.roundRect(-8, 12, 16, 12, 6); g.stroke();
            g.fillColor = hex('#2b3340'); g.rect(-9, 10, 18, 5); g.fill();
            mkLabel('BagText', n, '装备', { size: 22 }).node.setPosition(0, -30, 0);
        }
        return n;
    }

    // ---------- 格子操作弹出（合成 / 售出 / 英雄装备） ----------
    private buildCellActions() {
        const box = mkNode('CellActions', this.hud, 140, 70);
        const g = box.addComponent(Graphics);
        const refs = this.hudRefs;
        refs.caBox = box;
        refs.caG = g;
        refs.selInfo = mkLabel('SelInfo', box, '', { size: 15 });
        refs.btnMerge = this.smallButton(box, 'BtnMerge', '合成', 70, 36, '#ffe27a', '#f2b21f', '#4a2c00', 18);
        refs.btnSell = this.smallButton(box, 'BtnSell', '售出', 80, 36, '#ff9a8a', '#e04a3a', '#ffffff', 18);
        refs.heroEquips = mkNode('HeroEquips', box, 200, 22);
        box.active = false;
    }

    private smallButton(parent: Node, name: string, text: string, w: number, h: number, top: string, bottom: string, textColor: string, size: number): Node {
        const n = mkNode(name, parent, w, h);
        const g = n.addComponent(Graphics);
        g.fillColor = hex('#3b2430'); g.roundRect(-w / 2, -h / 2 - 3, w, h, 10); g.fill();
        g.fillColor = hex(bottom); g.roundRect(-w / 2, -h / 2, w, h, 10); g.fill();
        g.fillColor = hex(top); g.roundRect(-w / 2 + 3, 0, w - 6, h / 2 - 3, 7); g.fill();
        g.strokeColor = hex('#3b2430'); g.lineWidth = 3; g.roundRect(-w / 2, -h / 2, w, h, 10); g.stroke();
        const lb = mkLabel(name + 'Text', n, text, { size, color: textColor });
        (n as any)._label = lb;
        (n as any)._bw = w; (n as any)._bh = h;
        n.addComponent(UIOpacity);
        return n;
    }

    private bigButton(parent: Node, name: string, text: string, alt = false): Node {
        const w = 240, h = 64;
        const n = mkNode(name, parent, w, h);
        const g = n.addComponent(Graphics);
        g.fillColor = hex(alt ? '#1d3458' : '#5e3c00'); g.roundRect(-w / 2, -h / 2 - 5, w, h, 16); g.fill();
        g.fillColor = hex(alt ? '#4f80c0' : '#f2b21f'); g.roundRect(-w / 2, -h / 2, w, h, 16); g.fill();
        g.fillColor = hex(alt ? '#8fb8e8' : '#ffd23a'); g.roundRect(-w / 2 + 4, 0, w - 8, h / 2 - 4, 12); g.fill();
        g.strokeColor = hex(alt ? '#2a4a78' : '#8a5a00'); g.lineWidth = 4; g.roundRect(-w / 2, -h / 2, w, h, 16); g.stroke();
        mkLabel(name + 'Text', n, text, { size: 28, color: alt ? '#ffffff' : '#4a2c00' });
        return n;
    }

    private closeButton(parent: Node): Node {
        const n = mkNode('Close', parent, 44, 44);
        const g = n.addComponent(Graphics);
        g.fillColor = hex('#2b1a24'); g.circle(0, 0, 22); g.fill();
        g.strokeColor = hex('#ffd36b'); g.lineWidth = 3; g.circle(0, 0, 20.5); g.stroke();
        mkLabel('X', n, '×', { size: 28 });
        return n;
    }

    private mask(name: string): Node {
        const n = mkNode(name, this.hud, 4000, 4000);
        const g = n.addComponent(Graphics);
        g.fillColor = rgba(10, 6, 10, 0.6);
        g.rect(-2000, -2000, 4000, 4000); g.fill();
        n.active = false;
        return n;
    }

    private panelBox(parent: Node, w: number, h: number): Node {
        const n = mkNode('Panel', parent, w, h);
        const g = n.addComponent(Graphics);
        g.fillColor = rgba(0, 0, 0, 0.4); g.roundRect(-w / 2, -h / 2 - 8, w, h, 22); g.fill();
        g.fillColor = hex('#3e2632'); g.roundRect(-w / 2, -h / 2, w, h, 22); g.fill();
        g.fillColor = hex('#5a3a48'); g.roundRect(-w / 2 + 5, 0, w - 10, h / 2 - 5, 17); g.fill();
        g.strokeColor = hex('#ffd36b'); g.lineWidth = 5; g.roundRect(-w / 2, -h / 2, w, h, 22); g.stroke();
        return n;
    }

    // ---------- 面板 ----------
    private buildPanels() {
        const P = this.panels;
        // 神话面板
        {
            const m = this.mask('MythPanel');
            const rowH = 104, gap = 10;
            const h = 14 + 44 + 8 + 40 + 10 + 6 * rowH + 5 * gap + 14;
            const panel = this.panelBox(m, 480, h);
            const head = mkLabel('Head', panel, '神话 · 可合成英雄', { size: 28, align: Label.HorizontalAlign.LEFT, w: 400 });
            head.node.setPosition(-480 / 2 + 14 + 200, h / 2 - 14 - 22, 0);
            const close = this.closeButton(panel);
            close.setPosition(480 / 2 - 14 - 22, h / 2 - 14 - 22, 0);
            P.mythClose = { node: close };
            const tip = mkLabel('Tip', panel, '集齐配方中的小兵后，点击「合成」。合成会消耗这些小兵，英雄单独占 1 格。', { size: 15, color: '#ffe9c8', bold: false, w: 452, wrap: true });
            tip.node.setPosition(0, h / 2 - 14 - 44 - 8 - 16, 0);
            const rows: any[] = [];
            const top0 = 14 + 44 + 8 + 40 + 10;
            for (let k = 0; k < C.heroes.length; k++) {
                const hero = C.heroes[k];
                const row = mkNode('MythRow_' + hero.id, panel, 452, rowH);
                row.setPosition(0, h / 2 - top0 - rowH / 2 - k * (rowH + gap), 0);
                const rg = row.addComponent(Graphics);
                rg.fillColor = rgba(255, 255, 255, 0.08); rg.roundRect(-226, -rowH / 2, 452, rowH, 14); rg.fill();
                const icon = mkNode('Icon', row, 64, 64);
                icon.setPosition(-226 + 8 + 32, 0, 0);
                const isp = icon.addComponent(Sprite);
                isp.sizeMode = Sprite.SizeMode.CUSTOM;
                isp.trim = false;
                const name = mkLabel('Name', row, hero.name, { size: 22, align: Label.HorizontalAlign.LEFT, w: 270 });
                name.node.setPosition(-226 + 8 + 64 + 10 + 135, rowH / 2 - 8 - 14, 0);
                const stats = mkLabel('Stats', row, '攻击 ' + hero.atk + ' · 间隔 ' + hero.interval + ' 秒 · 射程 ' + hero.range + ' · ' + hero.trait, { size: 13, color: '#ffe9c8', bold: false, align: Label.HorizontalAlign.LEFT, w: 270, wrap: true, lh: 16 });
                ui(stats.node).setAnchorPoint(0.5, 1);
                stats.node.setPosition(-226 + 8 + 64 + 10 + 135, rowH / 2 - 8 - 28 - 2, 0);
                const recipe = mkNode('Recipe', row, 270, 24);
                recipe.setPosition(-226 + 8 + 64 + 10 + 135, -rowH / 2 + 8 + 12, 0);
                const btn = mkNode('Craft', row, 84, 56);
                btn.setPosition(226 - 8 - 42, 0, 0);
                const bg = btn.addComponent(Graphics);
                btn.addComponent(UIOpacity);
                mkLabel('CraftText', btn, '合成', { size: 20, color: '#4a2c00' });
                rows.push({ hero, row, icon: isp, recipe, btn, bg, chips: [] as any[] });
            }
            P.myth = m; P.mythRows = rows;
        }

        // 装备背包（底部面板）
        {
            const b = mkNode('BagPanel', this.hud, L.W, 330);
            placeTL(b, 0, L.H - 330);
            const g = b.addComponent(Graphics);
            g.fillColor = hex('#2e1c28'); g.roundRect(-L.W / 2, -165, L.W, 330, 22); g.fill();
            g.rect(-L.W / 2, -165, L.W, 300); g.fill();
            g.fillColor = hex('#4a3040'); g.roundRect(-L.W / 2, 165 - 60, L.W, 60, 22); g.fill();
            g.rect(-L.W / 2, 165 - 70, L.W, 40); g.fill();
            g.strokeColor = hex('#ffd36b'); g.lineWidth = 5;
            g.moveTo(-L.W / 2, 165 - 22); g.lineTo(-L.W / 2, 165 - 22); 
            g.moveTo(-L.W / 2, -165); g.lineTo(-L.W / 2, 165 - 22);
            g.arc(-L.W / 2 + 22, 165 - 22, 22, Math.PI, Math.PI / 2, true);
            g.lineTo(L.W / 2 - 22, 165);
            g.arc(L.W / 2 - 22, 165 - 22, 22, Math.PI / 2, 0, true);
            g.lineTo(L.W / 2, -165);
            g.stroke();
            const head = mkLabel('Head', b, '装备背包', { size: 24, align: Label.HorizontalAlign.LEFT, w: 200 });
            head.node.setPosition(-L.W / 2 + 16 + 100, 165 - 10 - 16, 0);
            P.bagHeadCount = mkLabel('HeadCount', b, '0 / 10', { size: 16, color: '#ffe9c8', align: Label.HorizontalAlign.LEFT, w: 80 });
            // 原版：计数紧跟在「装备背包」标题右侧
            P.bagHeadCount.horizontalAlign = Label.HorizontalAlign.LEFT;
            P.bagHeadCount.overflow = Label.Overflow.NONE;
            ui(P.bagHeadCount.node).setContentSize(80, 25);
            P.bagHeadCount.node.setPosition(-L.W / 2 + 16 + 96 + 48 + 40, 165 - 10 - 17, 0);
            const close = this.closeButton(b);
            close.setPosition(L.W / 2 - 16 - 22, 165 - 10 - 22, 0);
            P.bagClose = close;
            const tip = mkLabel('Tip', b, '拖动装备到另一件低阶装备上合成高阶装备；拖动装备到上方格子里的英雄身上即可装备。', { size: 14, color: '#ffe9c8', bold: false, w: 508, wrap: true });
            tip.node.setPosition(0, 165 - 10 - 44 - 4 - 10, 0);
            // 10 格，5 列
            const slots: any[] = [];
            const gw = L.W - 32, gap = 8;
            const sw = (gw - 4 * gap) / 5, sh = 78;
            const gridTop = 10 + 44 + 4 + 20 + 8;
            for (let i = 0; i < C.rules.bagSize; i++) {
                const col = i % 5, rr = Math.floor(i / 5);
                const x = 16 + col * (sw + gap), y = gridTop + rr * (sh + gap);
                const slot = mkNode('Slot' + i, b, sw, sh);
                // 子节点坐标相对背包面板中心（面板高 330）
                slot.setPosition(x + sw / 2 - L.W / 2, 165 - (y + sh / 2), 0);
                const sg = slot.addComponent(Graphics);
                const ico = mkNode('Ico', slot, 40, 40);
                ico.setPosition(0, 9, 0);
                const ig = ico.addComponent(Graphics);
                const il = mkLabel('IcoText', ico, '', { size: 20, color: '#1d2430' });
                const nm = mkLabel('Name', slot, '', { size: 13, bold: false });
                nm.node.setPosition(0, -25, 0);
                slots.push({ node: slot, g: sg, ico, ig, il, nm, rect: { x, y: L.H - 330 + y, w: sw, h: sh } });
            }
            const detail = mkNode('Detail', b, L.W - 32, 44);
            const dg = detail.addComponent(Graphics);
            dg.fillColor = rgba(0, 0, 0, 0.25); dg.roundRect(-(L.W - 32) / 2, -22, L.W - 32, 44, 10); dg.fill();
            const dTop = gridTop + 2 * sh + gap + 8;
            detail.setPosition(16 + (L.W - 32) / 2 - L.W / 2, 165 - (dTop + 22), 0);
            P.bagDetail = mkLabel('DetailText', detail, '点击装备查看属性', { size: 15, bold: false, align: Label.HorizontalAlign.LEFT, w: L.W - 52, wrap: true, lh: 18 });
            P.bagDetail.node.setPosition(0, 0, 0);
            b.active = false;
            P.bag = b; P.bagSlots = slots;
            // 拖拽幽灵
            const ghost = mkNode('DragGhost', this.hud, 56, 56);
            const gg = ghost.addComponent(Graphics);
            const gl = mkLabel('GhostText', ghost, '', { size: 24, color: '#1d2430' });
            ghost.addComponent(UIOpacity).opacity = 230;
            ghost.active = false;
            P.ghost = ghost; P.ghostG = gg; P.ghostL = gl;
        }

        // 三选一 buff（Boss 奖励 / 升级奖励）
        {
            const m = this.mask('BuffPanel');
            const cardH = 92, gap = 12;
            const h = 14 + 40 + 8 + 22 + 10 + 3 * cardH + 2 * gap + 14;
            const panel = this.panelBox(m, 480, h);
            P.buffTitle = mkLabel('Title', panel, 'Boss 奖励 · 选择一个增益', { size: 28 });
            P.buffTitle.node.setPosition(0, h / 2 - 14 - 20, 0);
            P.buffSub = mkLabel('Sub', panel, '', { size: 15, color: '#ffe9c8', bold: false });
            P.buffSub.node.setPosition(0, h / 2 - 14 - 40 - 8 - 11, 0);
            const cards: any[] = [];
            const top0 = 14 + 40 + 8 + 22 + 10;
            for (let k = 0; k < 3; k++) {
                const card = mkNode('BuffCard' + k, panel, 442, cardH);
                card.setPosition(0, h / 2 - top0 - cardH / 2 - k * (cardH + gap), 0);
                const cg = card.addComponent(Graphics);
                const nm = mkLabel('Name', card, '', { size: 24, align: Label.HorizontalAlign.LEFT, w: 414 });
                nm.node.setPosition(0, 16, 0);
                const ds = mkLabel('Desc', card, '', { size: 16, color: '#ffe9c8', bold: false, align: Label.HorizontalAlign.LEFT, w: 414, wrap: true });
                ds.node.setPosition(0, -16, 0);
                cards.push({ node: card, g: cg, nm, ds, id: '' });
            }
            P.buff = m; P.buffCards = cards; P.buffSig = '';
        }

        // 暂停
        {
            const m = this.mask('PausePanel');
            const h = 300;
            const panel = this.panelBox(m, 400, h);
            mkLabel('Title', panel, '暂停', { size: 28 }).node.setPosition(0, h / 2 - 14 - 20, 0);
            const resume = this.bigButton(panel, 'Resume', '继续');
            resume.setPosition(0, h / 2 - 14 - 40 - 14 - 32, 0);
            const restart = this.bigButton(panel, 'Restart', '重新开始', true);
            restart.setPosition(0, h / 2 - 14 - 40 - 14 - 64 - 14 - 32, 0);
            P.pauseMeta = mkLabel('Meta', panel, '', { size: 16, color: '#ffe9c8', bold: false });
            P.pauseMeta.node.setPosition(0, -h / 2 + 14 + 12, 0);
            P.pause = m; P.resume = resume; P.restart = restart;
        }

        // 结算
        {
            const m = this.mask('EndPanel');
            const h = 330;
            const panel = this.panelBox(m, 400, h);
            P.endTitle = mkLabel('Title', panel, '胜利！', { size: 48, color: '#ffe066', outline: '#8a5a00', outlineW: 3 });
            P.endTitle.node.setPosition(0, h / 2 - 14 - 32, 0);
            P.endReason = mkLabel('Reason', panel, '', { size: 20, bold: false });
            P.endReason.node.setPosition(0, h / 2 - 14 - 64 - 16, 0);
            P.endStats = mkLabel('Stats', panel, '', { size: 18, color: '#ffe9c8', bold: false, w: 370, wrap: true, lh: 28 });
            P.endStats.node.setPosition(0, h / 2 - 14 - 64 - 36 - 50, 0);
            const again = this.bigButton(panel, 'Again', '再来一局');
            again.setPosition(0, -h / 2 + 14 + 32, 0);
            P.end = m; P.again = again;
        }

        // 开始
        {
            const m = this.mask('StartPanel');
            const h = 470;
            const panel = this.panelBox(m, 400, h);
            mkLabel('Title', panel, '肉鸽塔防', { size: 48, color: '#ffe066', outline: '#8a5a00', outlineW: 3 }).node.setPosition(0, h / 2 - 14 - 32, 0);
            const rules = mkLabel('Rules', panel,
                '本包已内置新的小兵和英雄形象（草案）。\n' +
                '花金币召唤小兵，3 个相同小兵合成更高品质；不同小兵可在「神话」合成英雄。\n' +
                '守住 30 波，存活怪物超过上限或 Boss 倒计时结束则失败。\n' +
                '击杀小怪获得经验，升级后可 3 选 1 获得 buff（含“随机装备”）。',
                { size: 17, color: '#ffe9c8', bold: false, w: 360, wrap: true, lh: 27 });
            ui(rules.node).setAnchorPoint(0.5, 1);
            rules.node.setPosition(0, h / 2 - 14 - 64 - 6, 0);
            const prov = mkLabel('Prov', panel, '经验数值与升级规则细节为暂定', { size: 13, color: '#ffd8a0', bold: false });
            prov.node.setPosition(0, h / 2 - 14 - 64 - 6 - 27 * 6 - 10, 0);
            this.startProv = prov.node; this.startRules = rules.node;
            P.startMeta = mkLabel('Meta', panel, this.metaText(), { size: 16, color: '#ffe9c8', bold: false });
            P.startMeta.node.setPosition(0, -h / 2 + 14 + 64 + 14 + 12 + 14, 0);
            const start = this.bigButton(panel, 'Start', '开始游戏');
            start.setPosition(0, -h / 2 + 14 + 32, 0);
            m.active = true;
            P.start = m; P.startBtn = start;
            // 规则文字换行数随字体变化，「暂定」说明始终放在规则文字下方
            this.scheduleOnce(() => this.placeStartProv(), 0);
        }
    }

    private placeStartProv() {
        if (!this.startProv || !this.startRules) return;
        const rh = ui(this.startRules).height;
        const top = this.startRules.position.y;
        this.startProv.setPosition(0, top - rh - 6 - 9, 0);
    }

    private metaText() {
        const bonus = R.metaBonusFromPoints(this.meta.points);
        return '局外养成点 ' + this.meta.points + ' · 人口上限 ' + (C.rules.basePopulation + bonus) + ' / ' + (C.rules.basePopulation + C.meta.maxBonus);
    }


    // =====================================================================
    //  棋盘与单位（对应 render.js 的 drawBoard / drawCellContent）
    // =====================================================================
    private takeUnit(pool: Pool<UnitSprite>, parent: Node): UnitSprite {
        if (pool.used < pool.items.length) { const u = pool.items[pool.used++]; u.node.active = true; return u; }
        const node = mkNode('Unit', parent);
        const sp = node.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        sp.trim = false;
        ui(node).setAnchorPoint(0.5, 0);
        node.addComponent(UIOpacity);
        const u = { node, sprite: sp, id: '' };
        pool.items.push(u); pool.used++;
        return u;
    }
    private resetPool<T extends { node: Node }>(pool: Pool<T>) {
        for (let i = pool.used; i < pool.items.length; i++) pool.items[i].node.active = false;
        pool.used = 0;
    }
    private takeLabel(pool: Pool<Label>, parent: Node, size: number): Label {
        if (pool.used < pool.items.length) { const l = pool.items[pool.used++]; l.node.active = true; return l; }
        const l = mkLabel('T', parent, '', { size, w: 200 });
        pool.items.push(l); pool.used++;
        return l;
    }

    // 把图片按比例放进 maxW × maxH 的框内，底部对齐 footY，水平居中于 x（与 render.js 的 drawUnitImage 一致）
    private putUnitImage(pool: Pool<UnitSprite>, id: string, x: number, footY: number, maxW: number, maxH: number, alpha = 255): UnitSprite | null {
        const sf = this.frames[id];
        if (!sf) return null; // 图片尚未加载或加载失败：不绘制，也不退回旧的程序绘制圆球
        const u = this.takeUnit(pool, pool === this.iconPool ? this.panels.myth : this.unitLayer);
        if (u.id !== id) { u.sprite.spriteFrame = sf; u.id = id; }
        const ow = sf.originalSize.width || sf.rect.width, oh = sf.originalSize.height || sf.rect.height;
        const k = Math.min(maxW / ow, maxH / oh);
        ui(u.node).setContentSize(ow * k, oh * k);
        u.node.setPosition(X(x), Y(footY), 0);
        u.node.setScale(1, 1, 1);
        u.node.angle = 0;
        u.node.getComponent(UIOpacity)!.opacity = alpha;
        return u;
    }

    private drawArena(p: Pen) {
        const path = R.PATH;
        const trackW = path.R - path.L, trackH = path.B - path.T;
        p.rrStroke(path.L, path.T + 3, trackW, trackH, 22, rgba(54, 35, 37, 0.27), 52);
        p.rrStroke(path.L, path.T, trackW, trackH, 23, rgba(104, 64, 54, 0.38), 48);
        p.rrStroke(path.L, path.T, trackW, trackH, 23, rgba(218, 148, 106, 0.36), 42);
        p.rrStroke(path.L, path.T - 3, trackW, trackH, 23, rgba(236, 174, 126, 0.19), 29);

        // 沿四条真实路径绘制磨痕，拐角处留出连续的土路。
        path.segs.forEach((segment: { a: number[]; b: number[]; len: number }, side: number) => {
            const dx = (segment.b[0] - segment.a[0]) / segment.len;
            const dy = (segment.b[1] - segment.a[1]) / segment.len;
            for (let at = 35, i = 0; at < segment.len - 30; at += 19, i++) {
                const lateral = (i * 19 + side * 11) % 33 - 16;
                const x = segment.a[0] + dx * at - dy * lateral;
                const y = segment.a[1] + dy * at + dx * lateral;
                const length = 3 + (i * 7 + side) % 10;
                p.line(x, y, x + dx * length + dy, y + dy * length + dx,
                    i % 3 === 0 ? rgba(109, 65, 55, 0.32) : rgba(247, 192, 140, 0.28), 1.2);
                if (i % 4 === 1) {
                    const edge = (i + side) % 3 === 0 ? -22 : 22;
                    const grainX = segment.a[0] + dx * (at + 4) - dy * edge;
                    const grainY = segment.a[1] + dy * (at + 4) + dx * edge;
                    p.ellipseFill(grainX, grainY, dx ? 3.4 : 1.7, dy ? 3.4 : 1.7, rgba(115, 71, 57, 0.37));
                    p.ellipseFill(grainX - 0.7, grainY - 0.8, 1.45, 0.85, rgba(234, 174, 126, 0.45));
                }
            }
        });
        p.ellipseFill(path.L, path.B + 3, 15, 9, rgba(74, 42, 38, 0.75));
        p.ellipseStroke(path.L, path.B + 1, 14, 8, hex('#daae79'), 1.8);
        p.line(path.L, path.B + 6, path.L, path.B - 4, hex('#ffe2ad'), 1.8);
        p.line(path.L - 4, path.B, path.L, path.B - 4, hex('#ffe2ad'), 1.8);
        p.line(path.L, path.B - 4, path.L + 4, path.B, hex('#ffe2ad'), 1.8);

        const x = L.boardX - 9, y = L.boardY - 9, w = L.boardW + 18, h = L.boardH + 18;
        const slab = [
            [x, y + 14], [x + 11, y + 2], [x + w * 0.25, y], [x + w * 0.47, y + 2],
            [x + w * 0.73, y - 1], [x + w - 10, y + 2], [x + w, y + 14],
            [x + w - 2, y + h * 0.52], [x + w, y + h - 13], [x + w - 10, y + h - 2],
            [x + w * 0.69, y + h], [x + w * 0.42, y + h - 2], [x + 12, y + h],
            [x + 1, y + h - 12], [x + 2, y + h * 0.58],
        ];
        p.poly(slab.map(([px, py]) => [px + 2, py + 9]), rgba(46, 27, 31, 0.50));
        p.poly(slab.map(([px, py]) => [px, py + 5]), hex('#4a323d'), hex('#3c2a34'), 2);
        p.poly(slab, hex('#916d73', 0.86), hex('#48323c'), 2.5);
        p.line(x + 13, y + 4, x + w * 0.42, y + 4, rgba(233, 183, 159, 0.53), 1.5);
        p.line(x + w * 0.63, y + 4, x + w - 13, y + 5, rgba(233, 183, 159, 0.45), 1.5);
        p.line(x + 14, y + h - 4, x + w - 12, y + h - 4, rgba(68, 43, 55, 0.72), 2);

        // 浅色石面、背光下沿和细凿痕，交互高亮在另一层绘制。
        for (let i = 0; i < R.CELLS; i++) {
            const r = R.cellRect(i);
            const tint = (i + Math.floor(i / C.rules.cols)) % 3;
            p.rrFillStroke(r.x, r.y, r.w, r.h, 6, hex(['#916c77', '#8b6672', '#946e76'][tint], 0.44),
                rgba(73, 47, 60, 0.56), 1.4);
            p.line(r.x + 7, r.y + 3, r.x + r.w - 9, r.y + 3, rgba(240, 200, 183, 0.25), 1.1);
            p.line(r.x + 7, r.y + r.h - 3, r.x + r.w - 7, r.y + r.h - 3, rgba(65, 43, 56, 0.27), 1.2);
            const chipX = r.x + 8 + (i * 23) % 40;
            const chipY = r.y + 11 + (i * 17) % 34;
            p.line(chipX, chipY, chipX + 5 + i % 6, chipY - 1, rgba(238, 195, 177, 0.21), 1.2);
            if (i % 3 === 0) {
                p.line(r.x + 3, r.y + 18, r.x + 8, r.y + 22, rgba(78, 51, 59, 0.31), 1.1);
                p.line(r.x + 8, r.y + 22, r.x + 10, r.y + 28, rgba(78, 51, 59, 0.31), 1.1);
            }
        }
    }

    private drawBoard() {
        const s = this.state;
        const g = this.boardG;
        g.clear();
        const p = new Pen(g);
        for (let i = 0; i < R.CELLS; i++) {
            const r = R.cellRect(i);
            const c = s.cells[i];
            if (c && c.kind === 'minion') {
                const color = QUALITY_COLOR[R.MINION[c.id].quality];
                p.rrFill(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 5, hex(color, 0.1));
                p.rrFill(r.x + (r.w - 19) / 2, r.y + r.h - 5, 19, 2.5, 1.25, hex(color, 0.9));
            }
            if (this.view.dropTarget === i) {
                p.rrFillStroke(r.x, r.y, r.w, r.h, 8, rgba(255, 230, 120, 0.35), hex('#ffe678'), 3);
            }
            if (s.selected === i) {
                p.rrStroke(r.x + 1, r.y + 1, r.w - 2, r.h - 2, 8, hex('#fff3a0'), 3);
            }
        }
    }

    private drawSilence(p: Pen, x: number, y: number, s: number) {
        p.circleFill(x, y, 17 * s, rgba(90, 40, 140, 0.55));
        const lb = this.takeLabel(this.silenceLabels, this.unitLayer, Math.round(13 * s));
        lb.fontSize = Math.round(13 * s); lb.lineHeight = Math.round(13 * s * 1.3);
        lb.color = hex('#f3e8ff');
        setText(lb, '默');
        lb.node.setPosition(X(x), Y(y - 20 * s), 0);
        lb.node.setSiblingIndex(this.unitLayer.children.length - 1);
    }

    private drawUnits() {
        const s = this.state;
        const view = this.view;
        this.resetPool(this.unitPool);
        this.resetPool(this.badgeLabels);
        this.resetPool(this.silenceLabels);
        const sg = this.shadowG;
        sg.clear();
        const p = new Pen(sg);
        for (let i = 0; i < R.CELLS; i++) {
            const c = s.cells[i];
            if (!c) continue;
            const alpha = view.dragFrom === i ? 77 : 255;
            const ctr = R.cellCenter(i);
            if (c.kind === 'hero') {
                this.drawHero(c, ctr.x, ctr.y - 2, 1.05, alpha, p);
            } else {
                const n = c.units.length;
                // 三个并排时先画后排，按同一个尺寸显示，位置复用战斗坐标。
                const order = n === 3 ? [2, 0, 1] : n === 2 ? [0, 1] : [0];
                for (const k of order) {
                    const pos = R.unitPos({ cell: i, n, k });
                    this.drawMinion(c.id, pos.x, pos.y + 2, MINION_SCALE, alpha, p, c.units[k]);
                }
                if (n === 3) {
                    // 满 3 个的提示
                    const bx = ctr.x + 26, by = ctr.y - 25;
                    p.circleFill(bx, by, 7, hex(R.MINION[c.id].quality === TOP_QUALITY ? '#bbb' : '#ffe066'));
                    p.circleStroke(bx, by, 7, hex('#3b2430'), 1.5);
                    const lb = this.takeLabel(this.badgeLabels, this.unitLayer, 10);
                    lb.fontSize = 10; lb.lineHeight = 13; lb.color = hex('#3b2430');
                    setText(lb, '3');
                    lb.node.setPosition(X(bx), Y(ctr.y - 24.5), 0);
                }
            }
        }
        // 拖动中的单位
        if (view.dragFrom != null && view.dragPos && s.cells[view.dragFrom]) {
            const c = s.cells[view.dragFrom];
            if (c.kind === 'hero') this.drawHero(c, view.dragPos.x, view.dragPos.y, 1.05, 217, p, true);
            else this.drawMinion(c.id, view.dragPos.x, view.dragPos.y, MINION_SCALE, 217, p);
        }
        // 保证文字在图片之上
        for (const pool of [this.badgeLabels, this.silenceLabels]) for (const lb of pool.items) if (lb.node.active) lb.node.setSiblingIndex(this.unitLayer.children.length - 1);
    }

    private drawMinion(id: string, x: number, y: number, size: number, alpha: number, p: Pen, unit?: MinionUnit) {
        const motion = MINION_MOTION[R.MINION[id].kind];
        const pose = unit?.attackPose;
        const facing = pose?.facing ?? -1;
        const phase = unit ? this.state.time * 4.2 + unit.uid * 2.399 : 0;
        const wave = Math.sin(phase);
        const duration = pose ? Math.min(motion.duration, pose.interval * 0.8) : motion.duration;
        const elapsed = pose ? Math.max(0, this.state.time - pose.at) : duration;
        const progress = Math.min(1, elapsed / duration);
        const release = (1 - progress) * (1 - progress);
        const followThrough = Math.sin(Math.PI * progress) * (1 - progress);
        const lift = unit ? motion.lift * (0.5 + 0.5 * wave) + motion.jump * followThrough : 0;
        const step = facing * motion.step * release;
        const squash = motion.breath * wave + 0.09 * (release - followThrough);
        const bodyX = x + step * size;
        p.ellipseFill(bodyX, y + 15 * size, (14 - lift * 0.5) * size, 4.5 * size, rgba(0, 0, 0, (0.22 - lift * 0.018) * alpha / 255));
        const image = this.putUnitImage(this.unitPool, id, bodyX, y + (16 - lift) * size, 40 * size, 40 * size, alpha);
        if (image) {
            image.node.setScale(-facing * (1 + squash * 0.6), 1 - squash, 1);
            image.node.angle = -facing * (motion.sway * wave + motion.tilt * (release - 0.4 * followThrough));
        }
        if (unit && unit.silence > 0) this.drawSilence(p, x, y, size);
    }

    private drawHero(hero: any, x: number, y: number, s: number, alpha: number, p: Pen, ghost = false) {
        p.ellipseFill(x, y + 20 * s, 18 * s, 5 * s, rgba(0, 0, 0, 0.25 * alpha / 255));
        // 金色光环表示英雄
        p.ellipseStroke(x, y + 19 * s, 19 * s, 6 * s, rgba(255, 215, 90, 0.9 * alpha / 255), 2.5 * s);
        this.putUnitImage(this.unitPool, hero.heroId, x, y + 20 * s, 46 * s, 46 * s, alpha);
        // 装备标记
        hero.equips.forEach((it: any, i: number) => {
            p.rrFillStroke(x - 24 * s + i * 36 * s, y + 8 * s, 12 * s, 12 * s, 3 * s, hex(it.tier === 'high' ? '#ffb347' : '#cfe8ff'), hex('#3b2430'), 1.4 * s);
            const lb = this.takeLabel(this.badgeLabels, this.unitLayer, Math.round(8 * s));
            lb.fontSize = Math.max(6, Math.round(8 * s)); lb.lineHeight = lb.fontSize + 3; lb.color = hex('#2a1c22');
            setText(lb, it.tier === 'high' ? '高' : R.EQUIP[it.base].icon);
            lb.node.setPosition(X(x - 18 * s + i * 36 * s), Y(y + 14.5 * s), 0);
        });
        if (hero.silence > 0) this.drawSilence(p, x, y, s * 1.1);
        void ghost;
    }

    // =====================================================================
    //  怪物（对应 render.js 的 drawMonster，原版即程序绘制）
    // =====================================================================
    private mlabel(text: string, x: number, y: number, size: number, color: string, alpha = 1, outline = true) {
        const lb = this.takeLabel(this.monsterLabels, this.monsterLabelLayer, size);
        lb.fontSize = size; lb.lineHeight = Math.round(size * 1.3);
        lb.color = hex(color, alpha);
        lb.enableOutline = outline;
        if (outline) { lb.outlineColor = hex('#2a1c22'); lb.outlineWidth = Math.max(1, Math.round(size / 6)); }
        setText(lb, text);
        lb.node.setPosition(X(x), Y(y), 0);
        return lb;
    }

    private drawMonsters() {
        const s = this.state;
        const g = this.monsterG;
        g.clear();
        this.resetPool(this.monsterLabels);
        const p = new Pen(g);
        const ms = s.monsters.slice().sort((a: any, b: any) => a.y - b.y);
        for (const m of ms) this.drawMonster(m, p);
    }

    private drawMonster(m: any, p: Pen) {
        const g = p.g;
        const x = m.x, y = m.y;
        let scale = 1;
        if (m.type === 'boss') scale = 1.8;
        else if (m.type === 'elite') scale = 1.45;
        else if (m.type === 'tank') scale = 1.2;
        else if (m.type === 'fast') scale = 0.85;
        // 局部坐标：相对怪物中心，浏览器方向
        const px = (lx: number) => X(x + lx * scale);
        const py = (ly: number) => Y(y + ly * scale);
        p.ellipseFill(x, y + 16 * scale, 16 * scale, 5 * scale, rgba(0, 0, 0, 0.25));
        let body = '#7ed957', dark = '#2f7a2a';
        if (m.type === 'fast') { body = '#f2e35a'; dark = '#9a8a10'; }
        if (m.type === 'tank') { body = '#9aa3ad'; dark = '#4d555e'; }
        if (m.type === 'silencer') { body = '#a678e0'; dark = '#5a3390'; }
        if (m.type === 'elite') { body = '#ff8a3d'; dark = '#9a3f0a'; }
        if (m.type === 'boss') {
            body = m.wave === 20 ? '#7fc8f0' : m.wave === 30 ? '#8a4bd6' : '#a0704a';
            dark = '#3a2030';
        }
        const poly = (pts: number[][], c: string, sc?: string, lw?: number) => {
            g.fillColor = hex(c);
            g.moveTo(px(pts[0][0]), py(pts[0][1]));
            for (let i = 1; i < pts.length; i++) g.lineTo(px(pts[i][0]), py(pts[i][1]));
            g.close(); g.fill();
            if (sc) { g.strokeColor = hex(sc); g.lineWidth = (lw || 1) * scale; g.stroke(); }
        };
        if (m.type === 'boss') {
            poly([[-14, -12], [-20, -24], [-7, -16]], dark);
            poly([[14, -12], [20, -24], [7, -16]], dark);
        }
        if (m.type === 'elite') {
            poly([[-10, -13], [-8, -22], [-3, -15], [0, -24], [3, -15], [8, -22], [10, -13]], '#ffd34d', '#8a6400', 1.2);
        }
        // 身体
        g.fillColor = hex(body);
        g.moveTo(px(-17), py(6));
        g.bezierCurveTo(px(-18), py(-16), px(18), py(-16), px(17), py(6));
        g.quadraticCurveTo(px(18), py(16), px(8), py(15));
        g.quadraticCurveTo(px(4), py(18), px(0), py(15));
        g.quadraticCurveTo(px(-4), py(18), px(-8), py(15));
        g.quadraticCurveTo(px(-18), py(16), px(-17), py(6));
        g.close(); g.fill();
        g.strokeColor = hex('#2a1c22'); g.lineWidth = 2.2 * scale; g.stroke();
        // 眼睛（生气）
        const circ = (cx: number, cy: number, r: number, c: string, sc?: string, lw?: number) => {
            g.fillColor = hex(c); g.circle(px(cx), py(cy), r * scale); g.fill();
            if (sc) { g.strokeColor = hex(sc); g.lineWidth = (lw || 1) * scale; g.stroke(); }
        };
        circ(-6, -2, 4.5, '#ffffff', '#2a1c22', 1.2);
        circ(6, -2, 4.5, '#ffffff', '#2a1c22', 1.2);
        circ(-5, -1, 2.2, '#2a1c22');
        circ(5, -1, 2.2, '#2a1c22');
        g.strokeColor = hex('#2a1c22'); g.lineWidth = 1.8 * scale;
        g.moveTo(px(-11), py(-8)); g.lineTo(px(-3), py(-5.5));
        g.moveTo(px(11), py(-8)); g.lineTo(px(3), py(-5.5));
        g.moveTo(px(-4), py(7)); g.lineTo(px(4), py(7));
        g.stroke();
        if (m.hit > 0) p.ellipseFill(x, y, 16 * scale, 15 * scale, rgba(255, 255, 255, 0.3));
        if (m.type === 'silencer') this.mlabel('默', x, y - 20 * scale, Math.round(10 * scale), '#f3e8ff', 1, false);

        // 血条
        const w = m.type === 'boss' ? 70 : m.type === 'elite' ? 46 : 30;
        const yy = y - (m.type === 'boss' ? 62 : m.type === 'elite' ? 46 : 24 * scale) - 4;
        p.rrFill(x - w / 2, yy, w, 5, 2, rgba(0, 0, 0, 0.55));
        const hw = Math.max(0, w * m.hp / m.maxHp);
        if (hw > 0.5) p.rrFill(x - w / 2, yy, hw, 5, Math.min(2, hw / 2), hex(m.type === 'boss' ? '#ff4d6d' : m.type === 'elite' ? '#ffb347' : '#7CFC6A'));
        if (m.slowT > 0) this.mlabel('❄', x + w / 2 + 7, yy + 1, 11, '#bff3ff', 1, false);
        if (m.type === 'boss' || m.type === 'elite') {
            const label = m.type === 'boss' ? m.name : '精英野怪';
            this.mlabel(label, x, yy - 10, 13, '#ffffff');
        }
        if (m.type === 'elite' && this.state.elite) {
            this.mlabel(Math.ceil(this.state.elite.timer) + 's', x, yy - 24, 12, '#ffe066');
        }
    }

    // ---------- 弹道、特效、伤害数字 ----------
    private drawEffects() {
        const s = this.state;
        const g = this.fxG;
        g.clear();
        const p = new Pen(g);
        this.resetPool(this.floatLabels);
        for (const pr of s.projectiles) {
            const t = pr.t / pr.dur;
            const tx = pr.tx2 != null ? pr.tx2 : pr.x0, ty = pr.ty2 != null ? pr.ty2 : pr.y0;
            const motion = MINION_MOTION[pr.kind];
            if (motion) {
                this.drawMinionAttack(p, motion, pr.x0, pr.y0, tx, ty, t);
            } else {
                const x = pr.x0 + (tx - pr.x0) * t, y = pr.y0 + (ty - pr.y0) * t - Math.sin(t * Math.PI) * 14;
                p.circleFill(x, y, 4.5, hex(pr.color));
                p.circleStroke(x, y, 4.5, rgba(40, 20, 30, 0.7), 1.2);
            }
        }
        for (const e of s.effects) {
            const a = Math.max(0, e.t / 0.35);
            if (e.kind === 'poof') {
                p.circleStroke(e.x, e.y, 10 + (1 - a) * 18, rgba(255, 255, 255, a), 3);
            } else if (e.kind === 'chain') {
                p.line(e.x, e.y, e.x2, e.y2, rgba(255, 240, 120, Math.min(1, e.t / 0.2)), 3);
            } else if (e.kind === 'silencewave') {
                p.circleStroke(e.x, e.y, 20 + (1 - e.t / 0.5) * 30, rgba(190, 130, 255, Math.min(1, e.t / 0.5)), 3);
            } else if (e.kind === 'silence') {
                // 原版只记录该效果，没有绘制
            }
        }
        for (const f of s.floats) {
            const lb = this.takeLabel(this.floatLabels, this.floatLayer, 14);
            lb.fontSize = 14; lb.lineHeight = 18;
            lb.enableOutline = true; lb.outlineColor = hex('#2a1c22'); lb.outlineWidth = 2;
            lb.color = hex(f.color);
            setText(lb, f.text);
            lb.node.setPosition(X(f.x), Y(f.y), 0);
            let op = lb.node.getComponent(UIOpacity) || lb.node.addComponent(UIOpacity);
            op.opacity = Math.round(Math.min(1, f.t / 0.3) * 255);
        }
        for (let i = this.floatLabels.used; i < this.floatLabels.items.length; i++) this.floatLabels.items[i].node.active = false;
        for (let i = this.monsterLabels.used; i < this.monsterLabels.items.length; i++) this.monsterLabels.items[i].node.active = false;
    }

    private drawMinionAttack(p: Pen, motion: MinionMotion, x0: number, y0: number, tx: number, ty: number, t: number) {
        const dx = tx - x0, dy = ty - y0;
        const angle = Math.atan2(dy, dx);
        const ux = Math.cos(angle), uy = Math.sin(angle);
        const color = hex(motion.color);
        const fade = hex(motion.color, 1 - t);
        const x = x0 + dx * t, y = y0 + dy * t;
        switch (motion.effect) {
            case 'arrow':
                p.line(x - ux * 14, y - uy * 14, x, y, color, 2);
                p.poly([[x + ux * 5, y + uy * 5], [x - uy * 3, y + ux * 3], [x + uy * 3, y - ux * 3]], color);
                break;
            case 'slash': {
                const sweep = angle + (t - 0.5) * 1.7;
                const point = (a: number, r: number) => [x0 + Math.cos(a) * r, y0 + Math.sin(a) * r];
                p.poly([point(sweep - 0.55, 11), point(sweep - 0.22, 22), point(sweep + 0.38, 17), point(sweep + 0.15, 11)], fade);
                break;
            }
            case 'impact':
                p.ellipseStroke(x0 + ux * 15, y0 + uy * 15 + 8, 7 + t * 13, 3 + t * 5, fade, 2);
                break;
            case 'spark':
                p.line(x0, y0, x - uy * 5, y + ux * 5, fade, 2);
                p.line(x - uy * 5, y + ux * 5, x + ux * 5, y + uy * 5, color, 2);
                break;
            case 'frost':
                p.line(x - uy * 6, y + ux * 6, x + ux * 5, y + uy * 5, color, 2);
                p.line(x + uy * 6, y - ux * 6, x + ux * 5, y + uy * 5, color, 2);
                break;
            case 'star':
                p.poly([[x, y - 6], [x + 2, y - 2], [x + 6, y], [x + 2, y + 2],
                    [x, y + 6], [x - 2, y + 2], [x - 6, y], [x - 2, y - 2]], color);
                break;
            case 'flame':
                p.line(x - ux * 9, y - uy * 9, x, y, fade, 4);
                p.circleFill(x, y, 4.5, color);
                p.circleFill(x + ux, y + uy, 2, hex('#fff2bd'));
                break;
        }
    }


    // =====================================================================
    //  HUD（对应 main.js 的 updateHud）
    // =====================================================================
    private fmtTime(sec: number) {
        sec = Math.max(0, Math.ceil(sec));
        const m = Math.floor(sec / 60), s = sec % 60;
        return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }

    private drawHBar(g: Graphics, left: number, cy: number, maxW: number, h: number, pct: number, c1: string, c2: string) {
        g.clear();
        const w = Math.max(0, maxW * pct);
        if (w <= 0.5) return;
        const r = Math.min(h / 2 - 1, w / 2);
        g.fillColor = hex(c2); g.roundRect(left, cy - h / 2 + 1, w, h - 2, r); g.fill();
        g.fillColor = hex(c1); g.roundRect(left, cy, w, h / 2 - 1, r); g.fill();
    }

    private updateHud() {
        const s = this.state;
        const refs = this.hudRefs;
        setText(refs.waveText, 'WAVE ' + s.wave);
        setText(refs.waveClock, this.fmtTime(C.waves.interval - s.waveTimer));
        const pct = Math.min(1, s.waveTimer / C.waves.interval);
        if (s.barPaused) this.drawHBar(refs.barFill, -117, 0, 234, 12, pct, '#ffb0b0', '#e05050');
        else this.drawHBar(refs.barFill, -117, 0, 234, 12, pct, '#6fe3ff', '#2aa8e0');
        const n = R.livingNormalCount(s);
        setText(refs.monsterCount, n + ' / ' + C.waves.monsterCap);
        const danger = n > C.waves.monsterCap * 0.8;
        if (danger !== refs.skullDanger) this.drawSkullBox(danger);
        setText(refs.goldText, String(Math.floor(s.gold)));
        setText(refs.popText, R.population(s) + ' / ' + R.popCap(s));
        setText(refs.costText, String(R.summonCost(s)));
        refs.summonOpacity.opacity = R.canSummon(s).ok ? 255 : 200;
        setText(refs.bagCount, String(R.bagCount(s)));

        // Boss
        if (s.boss) {
            refs.bossBox.active = true;
            const m = s.monsters.find((mm: any) => mm.uid === s.boss.uid);
            setText(refs.bossName, s.boss.name);
            this.drawHBar(refs.bossFill, -138, 4, 276, 12, m ? Math.max(0, m.hp / m.maxHp) : 0, '#ff7a8a', '#e02a48');
            setText(refs.bossCd, '击杀倒计时 ' + Math.ceil(s.boss.countdown) + ' 秒' + (s.barPaused ? ' · 进度条已暂停' : ''));
        } else refs.bossBox.active = false;

        // 野怪按钮
        const unlocked = s.wave >= C.rules.eliteFromWave;
        refs.eliteOpacity.opacity = !unlocked ? 150 : (s.eliteCd > 0 || !!s.elite) ? 190 : 255;
        setText(refs.eliteCd, !unlocked ? '第5波' : s.elite ? '挑战中' : s.eliteCd > 0 ? Math.ceil(s.eliteCd) + 's' : '');

        // 神话红点
        const anyCraft = C.heroes.some((h: any) => R.recipeStatus(s, h.id).ok);
        refs.mythDot.active = anyCraft;

        // 等级与经验
        setText(refs.levelText, String(s.level));
        const need = R.xpToNext(s.level);
        setText(refs.xpText, s.xp + ' / ' + need);
        this.drawHBar(refs.xpFill, -46, -4, 92, 12, Math.min(1, s.xp / need), '#b8f27a', '#6cc23a');
        if (this.levelPop > 0) {
            this.levelPop = Math.max(0, this.levelPop - 1 / 30);
            const k = 1 - this.levelPop; // 0 → 1
            const sc = k < 0.4 ? 1 + 0.15 * (k / 0.4) : 1.15 - 0.15 * ((k - 0.4) / 0.6);
            refs.levelBox.setScale(sc, sc, 1);
        } else refs.levelBox.setScale(1, 1, 1);

        // buff 列表
        const keys = Object.keys(s.buffs);
        setText(refs.buffList, keys.map((k) => R.BUFF[k].name + (s.buffs[k] > 1 ? ' ×' + s.buffs[k] : '')).join('   '));

        const P = this.panels;
        if ((s.status === 'buff' || s.status === 'levelbuff') && !P.buff.active) {
            this.renderBuff();
            P.buff.active = true;
            this.hideToast();
        }
        if ((s.status === 'victory' || s.status === 'defeat') && !this.ended) this.showEnd();
        if (s.selected != null && !s.cells[s.selected]) { s.selected = null; }
        this.updateCellActions();
    }

    // ---------- 提示 ----------
    private toast(text: string) {
        if (this.panels.buff.active) return; // 3 选 1 面板打开时不显示提示，避免透出
        const refs = this.hudRefs;
        setText(refs.toast, text);
        const w = Math.max(120, text.length * 22 + 40);
        const g: Graphics = refs.toastG;
        g.clear();
        g.fillColor = rgba(20, 10, 16, 0.88); g.roundRect(-w / 2, -24, w, 48, 14); g.fill();
        placeCenter(refs.toastNode, 270, 672);
        refs.toastNode.active = true;
        this.toastTimer = 1.5;
    }
    private hideToast() { this.hudRefs.toastNode.active = false; this.toastTimer = 0; }

    // ---------- 事件 ----------
    private handleEvents() {
        const s = this.state;
        for (const e of s.events) {
            if (e.type === 'toast') this.toast(e.text);
            if (e.type === 'getitem') this.toast('获得装备：' + e.name);
            if (e.type === 'boss') this.toast('Boss 出现：' + e.name);
            if (e.type === 'levelup') { this.toast('升级！Lv ' + e.level); this.levelPop = 1; }
        }
        s.events.length = 0;
    }

    // ---------- 格子操作 ----------
    private updateCellActions() {
        const refs = this.hudRefs;
        const box: Node = refs.caBox;
        const s = this.state;
        const i = s.selected;
        if (i == null || !s.cells[i] || this.view.dragFrom != null || this.modalOpen()) { box.active = false; this.hits.ca = null; return; }
        const c = s.cells[i];
        const r = R.cellRect(i);
        box.active = true;
        let info = '';
        let showMerge = false, showSell = false, sellText = '';
        const chips: { text: string; high: boolean; k: number }[] = [];
        if (c.kind === 'minion') {
            const d = R.MINION[c.id];
            info = d.name + '（' + C.qualityNames[d.quality] + '）×' + c.units.length;
            showMerge = R.canMergeCell(s, i);
            showSell = true;
            sellText = '售出 +' + R.sellPrice(s, d.quality);
            if (c.units.length === 3 && d.quality === TOP_QUALITY) info += ' · 最高品质不能再合成';
        } else {
            const d = R.HERO[c.heroId];
            info = d.name + '（英雄，不能出售）';
            if (c.equips.length === 0) chips.push({ text: '未装备', high: false, k: -1 });
            c.equips.forEach((it: any, k: number) => chips.push({ text: R.itemName(it) + ' ✕', high: it.tier === 'high', k }));
        }
        setText(refs.selInfo, info);
        setText(refs.btnSell._label, sellText);
        refs.btnMerge.active = showMerge;
        refs.btnSell.active = showSell;

        // 尺寸估算
        const infoW = info.length * 15 + 4;
        const mergeW = showMerge ? 70 : 0, sellW = showSell ? Math.max(80, sellText.length * 18 + 28) : 0;
        ui(refs.btnSell).setContentSize(sellW || 80, 36);
        let chipsW = 0;
        const chipWs = chips.map((ch) => ch.text.length * 12 + 10);
        chipWs.forEach((w) => chipsW += w + 4);
        const btnsW = mergeW + sellW + (showMerge && showSell ? 6 : 0);
        const w = Math.max(120, infoW, btnsW, chipsW) + 16;
        const hasBtns = showMerge || showSell;
        const h = 6 + 20 + 4 + (hasBtns ? 36 + 4 : 0) + (chips.length ? 22 + 4 : 0) + 2;
        ui(box).setContentSize(w, h);

        // 位置：第一行格子在下方弹出，其余在上方
        let top = r.y - 8 - h;
        if (r.y < 440) top = r.y + r.h + 8;
        let cx = Math.max(90, Math.min(450, r.x + r.w / 2));
        cx = Math.max(w / 2 + 4, Math.min(L.W - w / 2 - 4, cx));
        placeCenter(box, cx, top + h / 2);

        const g: Graphics = refs.caG;
        g.clear();
        g.fillColor = rgba(30, 18, 26, 0.92); g.roundRect(-w / 2, -h / 2, w, h, 12); g.fill();
        g.strokeColor = hex('#ffd36b'); g.lineWidth = 3; g.roundRect(-w / 2, -h / 2, w, h, 12); g.stroke();
        refs.selInfo.node.setPosition(0, h / 2 - 6 - 10, 0);
        const btnY = h / 2 - 6 - 20 - 4 - 18;
        const hitMerge = showMerge ? this.nodeRect(refs.btnMerge) : null;
        const hitSell = showSell ? this.nodeRect(refs.btnSell) : null;
        if (showMerge && showSell) {
            refs.btnMerge.setPosition(-(sellW + 6) / 2, btnY, 0);
            refs.btnSell.setPosition((mergeW + 6) / 2, btnY, 0);
        } else if (showMerge) refs.btnMerge.setPosition(0, btnY, 0);
        else if (showSell) refs.btnSell.setPosition(0, btnY, 0);
        // 重绘售出按钮宽度
        this.resizeSmall(refs.btnSell, sellW || 80, 36, '#ff9a8a', '#e04a3a');

        // 英雄装备
        const he: Node = refs.heroEquips;
        he.removeAllChildren();
        const chipHits: any[] = [];
        if (chips.length) {
            let x = -chipsW / 2;
            const cy = -h / 2 + 6 + 11;
            chips.forEach((ch, idx) => {
                const cw = chipWs[idx];
                const cn = mkNode('HE', he, cw, 20);
                cn.setPosition(x + cw / 2, cy, 0);
                const cg = cn.addComponent(Graphics);
                cg.fillColor = hex(ch.high ? '#ffb347' : '#cfe8ff'); cg.roundRect(-cw / 2, -10, cw, 20, 6); cg.fill();
                mkLabel('T', cn, ch.text, { size: 12, color: '#1d2430', bold: false });
                if (ch.k >= 0) {
                    const wp = cn.worldPosition;
                    const lp = ui(this.stage).convertToNodeSpaceAR(wp);
                    chipHits.push({ k: ch.k, rect: { x: lp.x + L.W / 2 - cw / 2, y: L.H / 2 - lp.y - 10, w: cw, h: 20 } });
                }
                x += cw + 4;
            });
        }
        this.hits.ca = {
            merge: showMerge ? this.nodeRect(refs.btnMerge) : null,
            sell: showSell ? this.nodeRect(refs.btnSell) : null,
            chips: chipHits,
            box: { x: cx - w / 2, y: top, w, h },
        };
        void hitMerge; void hitSell;
    }

    private resizeSmall(n: Node, w: number, h: number, top: string, bottom: string) {
        ui(n).setContentSize(w, h);
        const g = n.getComponent(Graphics)!;
        g.clear();
        g.fillColor = hex('#3b2430'); g.roundRect(-w / 2, -h / 2 - 3, w, h, 10); g.fill();
        g.fillColor = hex(bottom); g.roundRect(-w / 2, -h / 2, w, h, 10); g.fill();
        g.fillColor = hex(top); g.roundRect(-w / 2 + 3, 0, w - 6, h / 2 - 3, 7); g.fill();
        g.strokeColor = hex('#3b2430'); g.lineWidth = 3; g.roundRect(-w / 2, -h / 2, w, h, 10); g.stroke();
    }

    // 节点在 Stage 逻辑坐标（浏览器方向）中的矩形
    private nodeRect(n: Node): Rect {
        const lp = ui(this.stage).convertToNodeSpaceAR(n.worldPosition);
        const t = ui(n);
        return { x: lp.x + L.W / 2 - t.width / 2, y: L.H / 2 - lp.y - t.height / 2, w: t.width, h: t.height };
    }

    private modalOpen(): boolean {
        const P = this.panels;
        return P.start.active || P.pause.active || P.end.active || P.buff.active || P.myth.active;
    }

    // ---------- 神话 ----------
    private renderMyth() {
        const s = this.state;
        const counts = R.countMinions(s);
        for (const row of this.panels.mythRows) {
            const h = row.hero;
            const sf = this.frames[h.id];
            if (sf && row.icon.spriteFrame !== sf) {
                row.icon.spriteFrame = sf;
                const ow = sf.originalSize.width, oh = sf.originalSize.height;
                const k = Math.min(60 / ow, 60 / oh);
                ui(row.icon.node).setContentSize(ow * k, oh * k);
            }
            row.recipe.removeAllChildren();
            const st = R.recipeStatus(s, h.id);
            const entries = Object.entries(h.recipe) as [string, number][];
            const widths = entries.map(([id, n]) => (R.MINION[id].name.length + 1 + (Math.min(counts[id] || 0, n) + '/' + n).length) * 14 + 14);
            const totalW = widths.reduce((a, b) => a + b, 0) + 6 * (entries.length - 1);
            let x = -270 / 2;
            // 配方靠左
            entries.forEach(([id, n], idx) => {
                const have = counts[id] || 0;
                const ok = have >= n;
                const cw = widths[idx];
                const chip = mkNode('R', row.recipe, cw, 22);
                chip.setPosition(x + cw / 2, 0, 0);
                const cg = chip.addComponent(Graphics);
                cg.fillColor = hex('#2b1a24'); cg.roundRect(-cw / 2, -11, cw, 22, 8); cg.fill();
                cg.strokeColor = hex(ok ? '#7CFC6A' : '#ff6a6a'); cg.lineWidth = 2; cg.roundRect(-cw / 2, -11, cw, 22, 8); cg.stroke();
                mkLabel('T', chip, R.MINION[id].name + ' ' + Math.min(have, n) + '/' + n, { size: 14, color: ok ? '#c8ffbf' : '#ffb0b0', bold: false });
                x += cw + 6;
            });
            void totalW;
            const enabled = st.ok && s.status === 'playing';
            const bg: Graphics = row.bg;
            bg.clear();
            const w = 84, hh = 56;
            bg.fillColor = hex('#5e3c00'); bg.roundRect(-w / 2, -hh / 2 - 3, w, hh, 12); bg.fill();
            bg.fillColor = hex('#f2b21f'); bg.roundRect(-w / 2, -hh / 2, w, hh, 12); bg.fill();
            bg.fillColor = hex('#ffe27a'); bg.roundRect(-w / 2 + 3, 0, w - 6, hh / 2 - 3, 9); bg.fill();
            bg.strokeColor = hex('#8a5a00'); bg.lineWidth = 3; bg.roundRect(-w / 2, -hh / 2, w, hh, 12); bg.stroke();
            row.btn.getComponent(UIOpacity)!.opacity = enabled ? 255 : 150;
            row.enabled = enabled;
        }
    }

    // ---------- 装备背包 ----------
    private fmt(v: number) { return Math.round(v * 100) / 100; }
    private itemDesc(it: any) {
        if (!it) return '';
        if (it.tier === 'low') return R.EQUIP[it.base].name + '（低阶）：' + R.EQUIP[it.base].desc;
        const st = R.itemStats(it);
        const parts: string[] = [];
        if (st.atk) parts.push('攻击 +' + this.fmt(st.atk));
        if (st.aspd) parts.push('攻速 +' + this.fmt(st.aspd * 100) + '%');
        if (st.range) parts.push('射程 +' + this.fmt(st.range));
        if (st.boss) parts.push('对 Boss 和精英伤害 +' + this.fmt(st.boss * 100) + '%');
        if (st.effect) parts.push('效果 +' + this.fmt(st.effect * 100) + '%');
        if (st.bounty) parts.push('每次击杀 +' + this.fmt(st.bounty) + ' 金币');
        return R.itemName(it) + '（高阶）：' + parts.join('，') + '；词条【' + R.AFFIX[it.affix].name + '】' + R.AFFIX[it.affix].desc;
    }
    private drawSlot(slot: any, it: any, sel: boolean, drop: boolean) {
        const g: Graphics = slot.g;
        const w = slot.rect.w, h = slot.rect.h;
        g.clear();
        g.fillColor = hex(drop ? '#2a3a22' : '#1f131b'); g.roundRect(-w / 2, -h / 2, w, h, 12); g.fill();
        g.strokeColor = hex(drop ? '#7CFC6A' : sel ? '#ffe678' : '#5a3a48'); g.lineWidth = 3; g.roundRect(-w / 2, -h / 2, w, h, 12); g.stroke();
        slot.ico.active = !!it;
        slot.nm.node.active = !!it;
        if (!it) return;
        const ig: Graphics = slot.ig;
        ig.clear();
        const high = it.tier === 'high';
        ig.fillColor = hex(high ? '#ff9f2e' : '#cfe8ff'); ig.roundRect(-20, -20, 40, 40, 10); ig.fill();
        if (high) { ig.fillColor = hex('#ffd27a'); ig.roundRect(-18, 0, 36, 18, 8); ig.fill(); }
        ig.strokeColor = hex(high ? '#a85a00' : '#5a8fc4'); ig.lineWidth = 2; ig.roundRect(-20, -20, 40, 40, 10); ig.stroke();
        setText(slot.il, high ? '高' : R.EQUIP[it.base].icon);
        setText(slot.nm, high ? '高阶装备' : R.EQUIP[it.base].name);
    }
    private renderBag() {
        const s = this.state;
        const P = this.panels;
        const dropSlot = this.bdrag && this.bdrag.moved ? this.bdrag.overSlot : -1;
        s.bag.forEach((it: any, i: number) => {
            this.drawSlot(P.bagSlots[i], it, this.bagSel === i, dropSlot === i && dropSlot !== this.bdrag.slot);
        });
        setText(P.bagHeadCount, R.bagCount(s) + ' / ' + C.rules.bagSize);
        if (this.bagSel != null && s.bag[this.bagSel]) setText(P.bagDetail, this.itemDesc(s.bag[this.bagSel]));
    }
    private drawGhost(it: any) {
        const P = this.panels;
        const g: Graphics = P.ghostG;
        const high = it.tier === 'high';
        g.clear();
        g.fillColor = hex(high ? '#ff9f2e' : '#cfe8ff'); g.roundRect(-28, -28, 56, 56, 12); g.fill();
        if (high) { g.fillColor = hex('#ffd27a'); g.roundRect(-25, 0, 50, 25, 10); g.fill(); }
        g.strokeColor = hex(high ? '#a85a00' : '#5a8fc4'); g.lineWidth = 3; g.roundRect(-28, -28, 56, 56, 12); g.stroke();
        setText(P.ghostL, high ? '高' : R.EQUIP[it.base].icon);
    }

    // ---------- buff ----------
    private renderBuff() {
        const s = this.state;
        const P = this.panels;
        const isLevel = s.status === 'levelbuff';
        setText(P.buffTitle, isLevel ? '升级奖励 · Lv ' + s.level : 'Boss 奖励 · 选择一个增益');
        P.buffTitle.color = hex(isLevel ? '#b8f27a' : '#ffffff');
        setText(P.buffSub, isLevel
            ? '选择一个增益，选完继续当前战斗' + (s.pendingLevelUps > 0 ? '（之后还有 ' + s.pendingLevelUps + ' 次升级选择）' : '')
            : '选择一个增益，选完进入下一波');
        P.buffCards.forEach((card: any, k: number) => {
            const b = s.buffChoices[k];
            card.node.active = !!b;
            if (!b) return;
            card.id = b.id;
            const rand = b.id === 'randequip';
            setText(card.nm, (rand ? '🎁 ' : '') + b.name);
            setText(card.ds, b.desc);
            const g: Graphics = card.g;
            const w = 442, h = 92;
            g.clear();
            g.fillColor = hex(rand ? '#276048' : '#4a2f66'); g.roundRect(-w / 2, -h / 2, w, h, 16); g.fill();
            g.fillColor = hex(rand ? '#3f8a6a' : '#6a4a8a'); g.roundRect(-w / 2 + 4, 0, w - 8, h / 2 - 4, 12); g.fill();
            g.strokeColor = hex('#ffd36b'); g.lineWidth = 4; g.roundRect(-w / 2, -h / 2, w, h, 16); g.stroke();
        });
    }

    // ---------- 暂停 / 开始 / 结算 ----------
    private finishIfNeeded() {
        if (this.ended) return;
        this.ended = true;
        const reached = this.state.wave;
        this.meta.points = (this.meta.points || 0) + reached;
        this.saveMeta(this.meta);
        return reached;
    }
    private showEnd() {
        const s = this.state;
        const P = this.panels;
        const win = s.status === 'victory';
        const reached = this.finishIfNeeded();
        setText(P.endTitle, win ? '胜利！' : '失败');
        P.endTitle.color = hex(win ? '#ffe066' : '#ff8a8a');
        P.endTitle.outlineColor = hex(win ? '#8a5a00' : '#6a1d2a');
        setText(P.endReason, win ? '守住了全部 30 波' : s.defeatReason);
        setText(P.endStats, '到达波次：' + reached + '\n召唤次数：' + s.stats.summons + ' · 合成次数：' + s.stats.merges + ' · 英雄：' + s.stats.heroes + '\n获得养成点 +' + reached + '\n' + this.metaText());
        P.end.active = true;
    }
    private newGame() {
        this.state = R.createGame({ metaPopBonus: R.metaBonusFromPoints(this.meta.points) });
        this.ended = false; this.paused = false;
        const P = this.panels;
        P.end.active = false;
        P.pause.active = false;
        P.buff.active = false;
        P.myth.active = false;
        P.bag.active = false;
        this.mythOpen = false; this.bagOpen = false;
        this.state.selected = null;
        this.view.dragFrom = null; this.view.dragPos = null; this.view.dropTarget = null;
    }


    // =====================================================================
    //  输入（对应 main.js 的指针处理）
    // =====================================================================
    private stagePoint(ev: EventTouch): { x: number; y: number } {
        const loc = ev.getUILocation();
        const lp = ui(this.stage).convertToNodeSpaceAR(new Vec3(loc.x, loc.y, 0));
        return { x: lp.x + L.W / 2, y: L.H / 2 - lp.y };
    }
    private cellAt(p: { x: number; y: number }) {
        for (let i = 0; i < R.CELLS; i++) {
            const r = R.cellRect(i);
            if (p.x >= r.x - 2 && p.x <= r.x + r.w + 2 && p.y >= r.y - 2 && p.y <= r.y + r.h + 2) return i;
        }
        return -1;
    }
    private bagSlotAt(p: { x: number; y: number }): number {
        if (!this.panels.bag.active) return -1;
        const slots = this.panels.bagSlots;
        for (let i = 0; i < slots.length; i++) if (inRect(p, slots[i].rect)) return i;
        return -1;
    }

    private onTouchStart(ev: EventTouch) {
        const p = this.stagePoint(ev);
        const P = this.panels;
        const s = this.state;
        this.touchUI = null;

        // 模态面板
        if (P.start.active) { if (inRect(p, this.nodeRect(P.startBtn))) this.touchUI = 'start'; return; }
        if (P.end.active) { if (inRect(p, this.nodeRect(P.again))) this.touchUI = 'again'; return; }
        if (P.pause.active) {
            if (inRect(p, this.nodeRect(P.resume))) this.touchUI = 'resume';
            else if (inRect(p, this.nodeRect(P.restart))) this.touchUI = 'restart';
            return;
        }
        if (P.buff.active) {
            for (const card of P.buffCards) if (card.node.active && inRect(p, this.nodeRect(card.node))) { this.touchUI = 'buff:' + card.id; return; }
            return;
        }
        if (P.myth.active) {
            if (inRect(p, this.nodeRect(P.mythClose.node))) { this.touchUI = 'mythClose'; return; }
            for (const row of P.mythRows) if (row.enabled && inRect(p, this.nodeRect(row.btn))) { this.touchUI = 'craft:' + row.hero.id; return; }
            return;
        }

        // 背包装备拖拽
        if (P.bag.active) {
            if (inRect(p, this.nodeRect(P.bagClose))) { this.touchUI = 'bagClose'; return; }
            const bi = this.bagSlotAt(p);
            if (bi >= 0) {
                if (s.bag[bi]) this.bdrag = { slot: bi, x: p.x, y: p.y, moved: false, overSlot: -1 };
                return;
            }
            if (p.y >= L.H - 330) return; // 面板其他区域不穿透
        }

        // 格子操作按钮
        const ca = this.hits.ca;
        if (ca && this.hudRefs.caBox.active) {
            if (ca.merge && inRect(p, ca.merge)) { this.touchUI = 'merge'; return; }
            if (ca.sell && inRect(p, ca.sell)) { this.touchUI = 'sell'; return; }
            for (const ch of ca.chips) if (inRect(p, ch.rect)) { this.touchUI = 'unequip:' + ch.k; return; }
            if (inRect(p, ca.box)) return;
        }

        // HUD 按钮
        const refs = this.hudRefs;
        if (inRect(p, refs.pause)) { this.touchUI = 'pause'; return; }
        if (inRect(p, refs.elite)) { this.touchUI = 'elite'; return; }
        if (inRect(p, refs.myth)) { this.touchUI = 'myth'; return; }
        if (inRect(p, refs.summon)) { this.touchUI = 'summon'; return; }
        if (inRect(p, refs.bag)) { this.touchUI = 'bag'; return; }

        // 棋盘指针：点击 / 拖动
        if (!this.started || this.paused) return;
        const i = this.cellAt(p);
        this.ptr = { x: p.x, y: p.y, cell: i, moved: false };
    }
    private touchUI: string | null = null;

    private onTouchMove(ev: EventTouch) {
        const p = this.stagePoint(ev);
        const s = this.state;
        if (this.bdrag) {
            const d = this.bdrag;
            if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) > 8) {
                d.moved = true;
                this.drawGhost(s.bag[d.slot]);
                this.panels.ghost.active = true;
            }
            if (d.moved) {
                placeCenter(this.panels.ghost, p.x, p.y);
                const slot = this.bagSlotAt(p);
                d.overSlot = slot >= 0 && slot !== d.slot ? slot : -1;
                const cell = cellAt0(this, p);
                this.view.dropTarget = cell >= 0 && s.cells[cell] && s.cells[cell].kind === 'hero' ? cell : null;
                this.renderBag();
            }
            return;
        }
        if (!this.ptr) return;
        if (!this.ptr.moved && Math.hypot(p.x - this.ptr.x, p.y - this.ptr.y) > 10) {
            if (this.ptr.cell >= 0 && s.cells[this.ptr.cell]) {
                this.ptr.moved = true;
                this.view.dragFrom = this.ptr.cell;
                s.selected = null;
            } else this.ptr.moved = true;
        }
        if (this.view.dragFrom != null) {
            this.view.dragPos = p;
            this.view.dropTarget = this.cellAt(p);
        }
    }

    private onTouchEnd(ev: EventTouch) {
        const p = this.stagePoint(ev);
        const s = this.state;
        const P = this.panels;
        if (this.bdrag) {
            const d = this.bdrag; this.bdrag = null;
            P.ghost.active = false;
            this.view.dropTarget = null;
            if (!d.moved) {
                this.bagSel = this.bagSel === d.slot ? null : d.slot;
                if (this.bagSel == null) setText(P.bagDetail, '点击装备查看属性');
                this.renderBag();
                return;
            }
            const slot = this.bagSlotAt(p);
            if (slot >= 0) {
                const j = slot;
                if (j !== d.slot) {
                    if (s.bag[j]) {
                        const res = R.mergeBag(s, d.slot, j);
                        if (res.ok) { this.bagSel = j; this.toast('合成高阶装备'); }
                    } else {
                        // 拖到空格：整理位置
                        s.bag[j] = s.bag[d.slot];
                        s.bag[d.slot] = null;
                        this.bagSel = j;
                    }
                }
            } else if (!(P.bag.active && p.y >= L.H - 330)) {
                const cell = this.cellAt(p);
                if (cell >= 0) {
                    const res = R.equipFromBag(s, d.slot, cell);
                    if (res.ok) { this.toast('装备成功'); this.bagSel = null; setText(P.bagDetail, '点击装备查看属性'); }
                }
            }
            this.renderBag();
            return;
        }
        if (this.touchUI) {
            const a = this.touchUI; this.touchUI = null;
            this.handleUI(a);
            return;
        }
        if (!this.ptr) return;
        if (this.view.dragFrom != null) {
            const to = this.cellAt(p);
            if (to >= 0 && to !== this.view.dragFrom) {
                R.moveCell(s, this.view.dragFrom, to);
            }
            this.view.dragFrom = null; this.view.dragPos = null; this.view.dropTarget = null;
        } else if (!this.ptr.moved) {
            const i = this.cellAt(p);
            if (i >= 0 && s.cells[i]) s.selected = s.selected === i ? null : i;
            else s.selected = null;
        }
        this.ptr = null;
        this.updateCellActions();
    }

    private onTouchCancel(ev: EventTouch) {
        this.view.dragFrom = null; this.view.dropTarget = null; this.view.dragPos = null; this.ptr = null;
        if (this.bdrag) { this.bdrag = null; this.panels.ghost.active = false; }
        this.touchUI = null;
        void ev;
    }

    private handleUI(a: string) {
        const s = this.state;
        const P = this.panels;
        if (a === 'start') { this.started = true; P.start.active = false; return; }
        if (a === 'again') { this.newGame(); return; }
        if (a === 'resume') { this.paused = false; P.pause.active = false; return; }
        if (a === 'restart') { this.finishIfNeeded(); this.newGame(); return; }
        if (a.startsWith('buff:')) {
            const id = a.slice(5);
            if (s.status === 'levelbuff') R.chooseLevelBuff(s, id);
            else R.chooseBuff(s, id);
            P.buff.active = false;
            return;
        }
        if (a === 'mythClose') { P.myth.active = false; this.mythOpen = false; return; }
        if (a.startsWith('craft:')) {
            const id = a.slice(6);
            const res = R.craftHero(s, id);
            if (res.ok) { this.toast('合成英雄：' + R.HERO[id].name); this.renderMyth(); }
            else if (res.reason) this.toast(res.reason);
            return;
        }
        if (a === 'bagClose') { P.bag.active = false; this.bagOpen = false; return; }
        if (a === 'merge') {
            if (s.selected == null) return;
            const res = R.mergeCell(s, s.selected);
            if (res.ok) this.toast('合成出 ' + R.MINION[res.id].name);
            this.updateCellActions();
            return;
        }
        if (a === 'sell') {
            if (s.selected == null) return;
            const res = R.sellMinion(s, s.selected);
            if (res.ok) this.toast('售出 +' + res.price + ' 金币');
            this.updateCellActions();
            return;
        }
        if (a.startsWith('unequip:')) {
            const k = Number(a.slice(8));
            if (s.selected == null) return;
            R.unequip(s, s.selected, k);
            this.updateCellActions(); this.renderBag();
            return;
        }
        if (a === 'pause') {
            if (!this.started || this.ended) return;
            this.paused = true;
            setText(P.pauseMeta, this.metaText());
            P.pause.active = true;
            return;
        }
        if (a === 'elite') {
            if (!this.started || this.paused) return;
            R.callElite(s);
            return;
        }
        if (a === 'myth') {
            if (!this.started) return;
            s.selected = null; this.updateCellActions();
            this.renderMyth();
            P.myth.active = true; this.mythOpen = true;
            return;
        }
        if (a === 'summon') {
            if (!this.started || this.paused) return;
            const res = R.summon(s);
            if (res.ok) {
                const d = R.MINION[res.id];
                if (C.qualities.indexOf(d.quality) >= 2) this.toast('召唤出' + C.qualityNames[d.quality] + '小兵：' + d.name);
            }
            s.selected = null;
            this.updateCellActions();
            return;
        }
        if (a === 'bag') {
            if (!this.started) return;
            s.selected = null; this.updateCellActions();
            this.bagSel = null;
            this.renderBag();
            setText(P.bagDetail, '点击装备查看属性');
            P.bag.active = true; this.bagOpen = true;
            return;
        }
    }

    // =====================================================================
    //  主循环
    // =====================================================================
    update(dt: number) {
        if (!this.state) return;
        const s = this.state;
        dt = Math.min(0.1, dt);
        if (this.started && !this.paused && s.status === 'playing') {
            let remain = dt * this.speed;
            while (remain > 0) { const step = Math.min(0.05, remain); R.update(s, step); remain -= step; }
        }
        if (this.toastTimer > 0) {
            this.toastTimer -= dt;
            if (this.toastTimer <= 0) this.hideToast();
        }
        this.handleEvents();
        this.drawBoard();
        this.drawUnits();
        this.drawMonsters();
        this.drawEffects();
        this.updateHud();
        if (this.panels.myth.active) {
            const sig = JSON.stringify(R.countMinions(s)) + s.status + (this.artReady ? '1' : '0');
            if (sig !== this.mythSig) { this.mythSig = sig; this.renderMyth(); }
        }
        if (this.panels.bag.active && !this.bdrag) {
            const sig = s.bag.map((b: any) => (b ? b.uid : 0)).join(',') + '|' + this.bagSel;
            if (sig !== this.bagSig) { this.bagSig = sig; this.renderBag(); }
        }
    }

}

function cellAt0(self: any, p: { x: number; y: number }) { return self.cellAt(p); }
