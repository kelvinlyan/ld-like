// 肉鸽塔防 —— Cocos Creator 3.8.5 表现层与交互层。
// 对应浏览器版：js/render.js（canvas 绘制）+ js/main.js（界面与交互）+ index.html / css/style.css（界面布局）。
// 逻辑坐标沿用浏览器版的 540 × 960（左上角为原点、y 向下）；Stage 节点整体放大 2 倍，对应 1080 × 1920 设计分辨率。
// 规则全部由 ./game/Logic 提供，这里只负责显示和把操作转交给逻辑函数。
import {
    _decorator, Component, Node, Sprite, Label, Graphics, UITransform, UIOpacity, Color, SpriteFrame,
    resources, sys, Vec3, EventTouch, Layers, tween, view, Texture2D, Rect as TextureRect, Size, Mask,
} from 'cc';
import R from './game/Logic';
import { Pen, hex, rgba, X, Y } from './Pen';
import { arrow, drawEnemyStatus, drawFields, drawHeroShot, drawSkill, drawUltimate, drawUnitAura } from './BattleFx';
import { GuideBattle } from './GuideBattle';
import { GameAudio } from './GameAudio';
import { CHESTS, ExplorationBook, ExplorationTab, Progress } from './game/Exploration';
import { CURRENCY_NAMES, Currency, ShopBook, ShopProduct, ShopSection, SHOP_REFRESH_COST, SHOP_REFRESH_LIMIT } from './game/Shop';
import { DRAW_COST, DRAW_RATES, GUARANTEE, RecruitmentBook, RecruitmentReward } from './game/Recruitment';
import { BattlePass, PASS_REWARDS, PASS_STEP, PASS_TIERS } from './game/BattlePass';
import { ActivityBook, BattleSettlement, LUCKY_BY_QUALITY, LUCKY_MAX, LUCKY_REWARDS, WHEEL_COST, WHEEL_PER_WAVE, WHEEL_REWARDS, WHEEL_SLICES, battleSettlement } from './game/ActivityRewards';
import { RELICS, RelicBook, Relic, RelicStat } from './game/Relics';
import { GUIDE_LEVELS, GuideEntry, MINION_GUIDE, guideStats } from './game/MinionGuide';
import { battleEquipmentArtwork, equipmentDesignDescription, EQUIPMENT_ATLAS, EQUIPMENT_MATERIALS, EQUIPMENT_RECIPES } from './game/EquipmentRecipes';

const { ccclass } = _decorator;

const C: any = R.CONFIG;
const L: any = R.LAYOUT;

// ---------- 小工具 ----------
const QUALITY_COLOR: Record<string, string> = { white: '#f2efe6', green: '#8bd68a', blue: '#4fb3ff', purple: '#b46cff', orange: '#ffad58' };
const UNIT_IDS: string[] = C.minions.map(def => def.id);
const MONSTER_ART: Partial<Record<string, string>> = {
    normal: 'm_ghoul', fast: 'm_spider', tank: 'm_gargoyle', silencer: 'm_banshee', elite: 'm_abomination',
};
const TOP_QUALITY = C.qualities[C.qualities.length - 1];
const MINION_SCALE: Record<string, number> = { white: 0.76, green: 0.9, blue: 1.04, purple: 1.18 };
const MINION_FRAME_SIZE = 240;
const MINION_FRAME_CANVAS = 480;
const MINION_FRAME_ANCHOR = 96 / MINION_FRAME_CANVAS;
const MINION_FRAME_COUNT = 8;
const FLYING_MINIONS = new Set(['w_fire', 'b_thunder', 'p_frost', 'o_star']);

interface MinionMotion {
    period: number;
    hover: number;
    lift: number;
    sway: number;
    breath: number;
    step: number;
    tilt: number;
    jump: number;
    strikeAt: number;
    duration: number;
    effect: 'arrow' | 'slash' | 'sonic' | 'shield' | 'bullet' | 'lightning' | 'wind' | 'spear' | 'arcane' | 'shell' | 'impact' | 'star';
    color: string;
}

// 待机使用独立节奏。攻击位移按单兵尺寸缩放，负的 step 表示后坐。
const MINION_MOTION: Record<string, MinionMotion> = {
    bow:     { period: 0.78, hover: 0, lift: 2.0, sway: 1.5, breath: 0.012, step: -3, tilt: -5, jump: 1, strikeAt: 0.50, duration: 0.42, effect: 'arrow', color: '#ead2ff' }, // 紫翎
    dagger:  { period: 0.75, hover: 0, lift: 2.3, sway: 2.2, breath: 0.016, step: 12, tilt: 22, jump: 3, strikeAt: 0.22, duration: 0.34, effect: 'slash', color: '#ffdf9b' }, // 劫斧
    ember:   { period: 0.43, hover: 4, lift: 4.5, sway: 3.0, breath: 0.008, step: 5, tilt: 19, jump: -5, strikeAt: 0.28, duration: 0.36, effect: 'sonic', color: '#d28bff' }, // 暮蝠
    iceBow:  { period: 0.91, hover: 0, lift: 1.4, sway: 0.8, breath: 0.008, step: -7, tilt: -13, jump: 0, strikeAt: 0.06, duration: 0.29, effect: 'bullet', color: '#a5eaff' }, // 霜铳
    hammer:  { period: 0.95, hover: 0, lift: 1.4, sway: 0.7, breath: 0.008, step: 10, tilt: 11, jump: 1, strikeAt: 0.18, duration: 0.36, effect: 'shield', color: '#b8dcff' }, // 铁盾
    rune:    { period: 0.57, hover: 5, lift: 3.9, sway: 2.3, breath: 0.008, step: 7, tilt: 16, jump: -3, strikeAt: 0.24, duration: 0.35, effect: 'lightning', color: '#b8d9ff' }, // 雷羽
    fan:     { period: 0.48, hover: 3, lift: 2.5, sway: 2.2, breath: 0, step: 11, tilt: 13, jump: 2, strikeAt: 0.24, duration: 0.38, effect: 'wind', color: '#bceeff' }, // 风翼
    cross:   { period: 0.82, hover: 0, lift: 2.1, sway: 1.5, breath: 0.012, step: 7, tilt: 12, jump: 2, strikeAt: 0.19, duration: 0.32, effect: 'spear', color: '#ffb278' }, // 赤矛
    fire:    { period: 0.88, hover: 0, lift: 1.6, sway: 1.0, breath: 0.012, step: 9, tilt: 20, jump: 2, strikeAt: 0.22, duration: 0.36, effect: 'arcane', color: '#ff83be' }, // 绯刃
    galeBow: { period: 0.34, hover: 0, lift: 0.6, sway: 0.3, breath: 0, step: -9, tilt: -4, jump: 0, strikeAt: 0.06, duration: 0.27, effect: 'shell', color: '#ffcf75' }, // 轰轮
    shield:  { period: 1.24, hover: 0, lift: 1.1, sway: 0.5, breath: 0.006, step: 8, tilt: 12, jump: -2, strikeAt: 0.30, duration: 0.45, effect: 'impact', color: '#e9c490' }, // 岩拳
    star:    { period: 0.68, hover: 5, lift: 4.1, sway: 2.5, breath: 0.008, step: 3, tilt: 9, jump: 5, strikeAt: 0.24, duration: 0.40, effect: 'star', color: '#c9ffb3' }, // 星鳞
};

interface MinionUnit {
    uid: number;
    silence: number;
    attackPose?: { at: number; facing: number; interval: number; power?: boolean };
}

interface Rect { x: number; y: number; w: number; h: number; }
interface MenuAction { id: string; rect: Rect; }
interface GuidePortrait { sprite: Sprite; id: string; size: number; }
type RecipeTab = 'heroes' | 'equipment';
const RECIPE_PAGE_SIZE = 6;
const RECIPE_PANEL_RECT = { x: 7, y: 512, w: 526, h: 465 };
const RECIPE_RAIL: Rect = { x: 10, y: 778, w: 520, h: 96 };
const GUIDE_DETAIL_RECT: Rect = { x: 45, y: 264, w: 128, h: 36 };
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

interface UnitSprite { node: Node; sprite: Sprite; id: string; }
interface Pool<T> { items: T[]; used: number; }
interface BattleAbility {
    name: string;
    text: string;
    level: number;
    ultimate?: boolean;
    manaCost?: number;
    status?: string;
}

const UNIT_DETAIL_RECT: Rect = { x: 24, y: 198, w: 492, h: 86 };
const ABILITY_DETAIL_RECT: Rect = { ...UNIT_DETAIL_RECT, h: 112 };
const ABILITY_CLOSE_RECT: Rect = { x: 475, y: ABILITY_DETAIL_RECT.y + 9, w: 31, h: 30 };

const LEVEL_CARD_DETAILS: Record<string, { glyph: string; color: string; text: string }> = {
    atk: { glyph: '刃', color: '#eea485', text: '全体小兵和英雄的整体攻击力提高 15%。再次获得时，百分比加成相加。' },
    aspd: { glyph: '速', color: '#8bdce6', text: '全体小兵和英雄的整体攻速提高 12%。再次获得时，百分比加成相加。' },
    cost: { glyph: '召', color: '#d6baff', text: '每次召唤小兵少花 5 金币，再次获得可叠加，召唤费用最低为 15 金币。' },
    killgold: { glyph: '金', color: '#f4cf72', text: '击杀计入普通波的怪物时额外获得 1 金币。Boss 和野怪奖励按各自规则结算。' },
    wavegold: { glyph: '盈', color: '#f4cf72', text: '从下一波开始，每波开始时额外获得 15 金币。再次获得时可叠加。' },
    range: { glyph: '瞄', color: '#8bdce6', text: '全体小兵和英雄的攻击半径增加 0.5 格。再次获得时可叠加。' },
    boss: { glyph: '猎', color: '#eea485', text: '全体小兵和英雄对 Boss 造成的伤害提高 20%。该加成可叠加。' },
    sell: { glyph: '售', color: '#f4cf72', text: '出售小兵时，按其原价额外结算 50% 金币，最终收益取整。装备售价独立结算。' },
    pop: { glyph: '阵', color: '#bee394', text: '本局场上可容纳的小兵与英雄总数提高 2。棋盘仍为 18 格。' },
    randequip: { glyph: '宝', color: '#bee394', text: '从 6 件材料装备中等概率抽取 1 件并加入背包。若背包已满，开出的装备会丢弃。' },
};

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
    private equipmentFrames: SpriteFrame[] = [];
    private artFailed: string[] = [];

    // 节点
    private stage: Node = null!;
    private boardG: Graphics = null!;
    private shadowG: Graphics = null!;
    private monsterG: Graphics = null!;
    private monsterSpriteLayer: Node = null!;
    private monsterOverlayG: Graphics = null!;
    private monsterPool: Pool<UnitSprite> = { items: [], used: 0 };
    private fxG: Graphics = null!;
    private groundFxG: Graphics = null!;
    private unitLayer: Node = null!;
    private monsterLabelLayer: Node = null!;
    private floatLayer: Node = null!;
    private hud: Node = null!;

    private unitPool: Pool<UnitSprite> = { items: [], used: 0 };
    private minionAnimationFrames: Record<string, SpriteFrame[]> = {};
    private monsterLabels: Pool<Label> = { items: [], used: 0 };
    private floatLabels: Pool<Label> = { items: [], used: 0 };
    private badgeLabels: Pool<Label> = { items: [], used: 0 };
    private silenceLabels: Pool<Label> = { items: [], used: 0 };

    // HUD 引用
    private hudRefs: any = {};
    private panels: any = {};
    private unitDetails!: ReturnType<GameController['buildUnitDetails']>;
    private inspectedUid: number | null = null;
    private inspectedAbility: number | null = null;
    private levelRewardView = '';
    private rewardFlightAge = 1;
    private rewardButtonAge = 0;
    private levelRewardPress: { id: number; action: string } | null = null;
    private levelPeekTouch: number | null = null;
    private levelPeekInspect: { id: number; cell: number } | null = null;
    private toastTimer = 0;
    private killRewardPop = 0;

    // 指针状态
    private ptr: any = null;
    private bdrag: any = null;
    private bagSel: number | null = null;
    private recipePanel!: Node;
    private quickHeroButtons: { node: Node; portrait: Sprite; label: Label; heroId: string }[] = [];
    private recipeContent!: Node;
    private recipeActions: MenuAction[] = [];
    private recipeTab: RecipeTab = 'heroes';
    private recipeSelection: Record<RecipeTab, number | null> = { heroes: null, equipment: null };
    private recipeSig = '';
    private recipeTouchX: number | null = null;
    private bagSig = '';
    private bagOpen = false;

    // 命中区域（浏览器坐标），每帧由布局函数写入
    private hits: any = {};
    private home!: Node;
    private homeBackground!: Sprite;
    private homePoints!: Label;
    private homeGold!: Label;
    private homeActions: MenuAction[] = [];
    private homeLevel!: Label;
    private homeModal!: Node;
    private homeModalTitle!: Label;
    private homeModalBody!: Label;
    private homeActors: { node: Node; x: number; y: number }[] = [];
    private homeAge = 0;
    private exploration!: Node;
    private explorationBook!: ExplorationBook;
    private explorationTab: ExplorationTab = 'daily';
    private explorationActions: MenuAction[] = [];
    private explorationRows: MenuAction[] = [];
    private explorationContent?: Node;
    private explorationScroll = 0;
    private explorationMax = 0;
    private explorationTouch?: { id: number; y: number; scroll: number; moved: boolean };
    private explorationClock?: Label;
    private explorationRefresh = 0;
    private relicPage!: Node;
    private relicBook!: RelicBook;
    private relicContent?: Node;
    private relicRows: MenuAction[]=[];
    private relicActions: MenuAction[]=[];
    private relicScroll=0;
    private relicMax=0;
    private relicTouch?: {id:number;y:number;scroll:number;moved:boolean};
    private relicSelected?: number;
    private relicModal:'none'|'detail'|'rates'|'result'='none';
    private relicNotice='';
    private activity!: Node;
    private activityBook!: ActivityBook;
    private activityMode:'lucky'|'wheel'|'wheelRewards'='lucky';
    private activityActions: MenuAction[]=[];
    private activityRows: MenuAction[]=[];
    private activityContent?: Node;
    private activityScroll=0;
    private activityMax=0;
    private activityTouch?: {id:number;x:number;y:number;scroll:number;moved:boolean};
    private activityClock?: Label;
    private activityNotice='';
    private activityTick=0;
    private wheelDisc?: Node;
    private wheelAngle=0;
    private wheelMultiplier=1;
    private wheelAnimation?: {start:number;end:number;elapsed:number;points:number};
    private runWaves=0;
    private runLucky=0;
    private settlement?: BattleSettlement;
    private pass!: Node;
    private passBook!: BattlePass;
    private passContent?: Node;
    private passRows: MenuAction[] = [];
    private passActions: MenuAction[] = [];
    private passScroll = 0;
    private passMax = 0;
    private passTouch?: { id: number; y: number; scroll: number; moved: boolean };
    private passClock?: Label;
    private passMessage = '';
    private passNoticeAge = 0;
    private passNotice?: Node;
    private passTick = 0;
    private recruit!: Node;
    private recruitBook!: RecruitmentBook;
    private recruitActions: MenuAction[] = [];
    private recruitResults: RecruitmentReward[] = [];
    private recruitMode: 'normal'|'rates'|'inventory'|'results' = 'normal';
    private recruitNotice = '';
    private guideUpgradeNotice = '';
    private shop!: Node;
    private shopBook!: ShopBook;
    private shopContent?: Node;
    private shopActions: MenuAction[] = [];
    private shopRows: MenuAction[] = [];
    private shopScroll = 0;
    private shopMax = 0;
    private shopTouch?: { id: number; y: number; scroll: number; moved: boolean };
    private shopClock?: Label;
    private shopMessage = '';
    private shopMessageAge = 0;
    private shopMessageLabel?: Label;
    private shopTick = 0;
    private recordedKills = 0;
    private recordedEvents = new WeakSet<object>();
    private guide!: Node;
    private guideRoster!: Node;
    private guideSpotlight!: Node;
    private guideDetail!: Node;
    private guideListActions: MenuAction[] = [];
    private guideDetailActions: MenuAction[] = [];
    private guidePortraits: GuidePortrait[] = [];
    private guideIndex = 0;
    private guideGroup: 'minions' | 'heroes' = 'minions';
    private guideArmedIndex: number | null = null;
    private guidePage: 'base' | 'growth' = 'base';
    private guideLevel = 0;
    private demo?: { battle: GuideBattle; ground: Pen; fx: Pen; actors: Node; pool: Pool<UnitSprite>; caption: Label };
    private audio!: GameAudio;

    onLoad() {
        this.meta = this.loadMeta();
        this.explorationBook = new ExplorationBook(this.meta.exploration, C.heroes);
        this.meta.exploration = this.explorationBook.save;
        this.shopBook = new ShopBook(this.meta.shop);
        this.meta.shop = this.shopBook.save;
        this.recruitBook = new RecruitmentBook(this.meta.recruitment,C.minions,C.heroes,this.shopBook.save.wallet,
            R.heroLevelFromPoints(this.meta.points),this.meta.minionLevels);
        this.meta.recruitment = this.recruitBook.save;
        this.passBook = new BattlePass(this.meta.battlePass);
        this.meta.battlePass = this.passBook.save;
        this.activityBook=new ActivityBook(this.meta.activities);
        this.meta.activities=this.activityBook.save;
        this.relicBook=new RelicBook(this.meta.relics,this.shopBook.save.wallet);
        this.meta.relics=this.relicBook.save;
        this.saveMeta(this.meta);
        this.state = R.createGame({
            metaPopBonus: R.metaBonusFromPoints(this.meta.points),
            heroLevel: C.meta.startingUnitLevel,
            minionLevel: C.meta.startingUnitLevel,
            minionLevels: this.recruitBook.save.minionLevels,
            heroLevels: this.recruitBook.save.heroLevels,
            relicBonuses: this.relicBook.bonuses(),
        });
        this.buildScene();
        this.loadArt();
        this.audio = new GameAudio(this.node);
        this.node.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.on(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        this.node.on(Node.EventType.TOUCH_END, this.onTouchEnd, this);
        this.node.on(Node.EventType.TOUCH_CANCEL, this.onTouchCancel, this);
    }

    onDestroy() { this.audio?.dispose(); }

    // ---------- 局外养成（与浏览器版相同的 localStorage 键） ----------
    private loadMeta() {
        try { return JSON.parse(sys.localStorage.getItem(C.meta.storageKey) as string) || { points: 0 }; } catch (e) { return { points: 0 }; }
    }
    private saveMeta(m: any) { try { sys.localStorage.setItem(C.meta.storageKey, JSON.stringify(m)); } catch (e) {} }

    // ---------- 角色与配方图片 ----------
    private loadArt() {
        const artIds = new Set([...UNIT_IDS, ...C.heroes.map(hero => hero.art), ...Object.values(MONSTER_ART)]);
        let left = artIds.size;
        artIds.forEach((id) => {
            resources.load('units/' + id + '/spriteFrame', SpriteFrame, (err, sf) => {
                if (err || !sf) { this.artFailed.push(id); console.error('[肉鸽塔防] 角色图片加载失败：' + id, err); }
                else {
                    this.frames[id] = sf;
                    for (const hero of C.heroes) if (hero.art === id) this.frames[hero.id] = sf;
                    for (const portrait of this.guidePortraits) if (this.frames[portrait.id]) this.setGuidePortrait(portrait);
                }
                left--;
                if (left === 0) {
                    if (this.artFailed.length) console.error('[肉鸽塔防] 以下角色图片未能加载：' + this.artFailed.join(', '));
                    if (this.recipePanel.active) this.renderRecipes();
                    if (this.levelRewardView) this.renderLevelChoices();
                }
            });
        });
        for (const id of [...UNIT_IDS, ...C.heroes.map(hero => hero.id)]) {
            resources.load('units/anim_' + id + '/texture', Texture2D, (err, texture) => {
                if (err || !texture) {
                    console.error('[肉鸽塔防] 小兵动画图集加载失败：' + id, err);
                    return;
                }
                this.minionAnimationFrames[id] = Array.from({ length: MINION_FRAME_COUNT * 3 }, (_, i) => {
                    const frame = new SpriteFrame();
                    frame.texture = texture;
                    frame.rect = new TextureRect((i % MINION_FRAME_COUNT) * MINION_FRAME_SIZE,
                        Math.floor(i / MINION_FRAME_COUNT) * MINION_FRAME_SIZE, MINION_FRAME_SIZE, MINION_FRAME_SIZE);
                    frame.originalSize = new Size(MINION_FRAME_SIZE, MINION_FRAME_SIZE);
                    frame.packable = false;
                    return frame;
                });
            });
        }
        resources.load('equipment-recipes/texture', Texture2D, (err, texture) => {
            if (err || !texture) { console.error('[肉鸽塔防] 装备图标加载失败', err); return; }
            const { columns, stride, inset, size } = EQUIPMENT_ATLAS;
            const count = EQUIPMENT_MATERIALS.length + EQUIPMENT_RECIPES.length;
            this.equipmentFrames = Array.from({ length: count }, (_, index) => {
                const frame = new SpriteFrame();
                const x = (index % columns) * stride + inset;
                const y = Math.floor(index / columns) * stride + inset;
                frame.texture = texture;
                frame.rect = new TextureRect(x, y, size, size);
                frame.originalSize = new Size(size, size);
                frame.packable = false;
                return frame;
            });
            const bagArtwork = EQUIPMENT_RECIPES.findIndex(recipe => recipe.name === '破晓剑盾');
            this.hudRefs.bagIcon.spriteFrame = this.equipmentFrames[EQUIPMENT_MATERIALS.length + bagArtwork];
            if (this.panels.bag.active) this.renderBag();
            if (this.bdrag?.moved) this.drawGhost(this.state.bag[this.bdrag.slot]);
            if (this.recipePanel.active && this.recipeTab === 'equipment') this.renderRecipes();
        });
        resources.load('bg/spriteFrame', SpriteFrame, (err, sf) => {
            if (!err && sf && this.hudRefs.bg) { this.hudRefs.bg.spriteFrame = sf; }
            else if (err) console.error('[肉鸽塔防] 背景加载失败', err);
        });
        resources.load('home-outpost/spriteFrame', SpriteFrame, (err, sf) => {
            if (sf && !err) this.homeBackground.spriteFrame = sf;
            else if (err) console.error('[肉鸽塔防] 主界面背景加载失败', err);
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
        this.groundFxG = mkNode('GroundEffects', this.stage).addComponent(Graphics);
        const shadows = mkNode('UnitShadows', this.stage);
        this.shadowG = shadows.addComponent(Graphics);
        this.unitLayer = mkNode('Units', this.stage);
        const monsters = mkNode('Monsters', this.stage);
        this.monsterG = monsters.addComponent(Graphics);
        this.monsterSpriteLayer = mkNode('MonsterSprites', this.stage);
        this.fxG = mkNode('Effects', this.stage).addComponent(Graphics);
        this.monsterOverlayG = mkNode('MonsterOverlay', this.stage).addComponent(Graphics);
        this.monsterLabelLayer = mkNode('MonsterLabels', this.stage);
        this.floatLayer = mkNode('FloatTexts', this.stage);
        this.hud = mkNode('HUD', this.stage);

        this.buildHud();
        this.buildCellActions();
        this.unitDetails = this.buildUnitDetails();
        this.buildPanels();
        this.buildHome();
        this.exploration = mkNode('Exploration', this.hud);
        this.exploration.active = false;
        this.shop = mkNode('Shop', this.hud);
        this.shop.active = false;
        this.recruit=mkNode('Recruitment',this.hud);
        this.recruit.active=false;
        this.pass=mkNode('BattlePass',this.hud);
        this.pass.active=false;
        this.activity=mkNode('ActivityRewards',this.hud);
        this.activity.active=false;
        this.relicPage=mkNode('Relics',this.hud);
        this.relicPage.active=false;
        this.buildMinionGuide();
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

    private buildUnitDetails() {
        const panel = (name: string, r: Rect) => {
            const { node } = this.panelBg(name, this.hud, r.w, r.h, hex('#202835'), hex('#a68d70'), 2, 11, hex('#10161f', 0.7));
            placeTL(node, r.x, r.y);
            node.active = false;
            return node;
        };
        const left = (parent: Node, name: string, x: number, y: number, w: number, size: number, color: string) => {
            const lb = mkLabel(name, parent, '', { w, size, color, align: Label.HorizontalAlign.LEFT });
            lb.overflow = Label.Overflow.CLAMP;
            lb.node.setPosition(x + w / 2, y, 0);
            return lb;
        };
        const summary = panel('SelectedUnit', UNIT_DETAIL_RECT);
        const portraitFrame = this.panelBg('PortraitFrame', summary, 64, 64, hex('#364557'), hex('#775e4c'), 1, 8).node;
        portraitFrame.setPosition(-203, 0, 0);
        const portrait = mkNode('Portrait', portraitFrame, 58, 58).addComponent(Sprite);
        portrait.sizeMode = Sprite.SizeMode.CUSTOM;
        portrait.trim = false;
        const title = left(summary, 'Name', -160, 23, 232, 19, '#ffe1aa');
        const attack = left(summary, 'Attack', -160, -1, 232, 14, '#ebeff8');
        const speed = left(summary, 'Speed', -160, -22, 232, 14, '#ebeff8');
        const icons = Array.from({ length: 4 }, (_, i) => {
            const { x, y, w } = UNIT_DETAIL_RECT;
            const rect = { x: x + w - 187 + i * 44, y: y + 21, w: 39, h: 44 };
            const icon = this.createAbilityIcon(summary, 39);
            icon.node.setPosition(rect.x - x - w / 2 + rect.w / 2, 0, 0);
            return { ...icon, rect };
        });
        const tooltip = panel('SelectedAbility', ABILITY_DETAIL_RECT);
        const tooltipIcon = this.createAbilityIcon(tooltip, 43);
        tooltipIcon.node.setPosition(-207, 20, 0);
        const abilityName = left(tooltip, 'AbilityName', -174, 34, 352, 18, '#ffe1aa');
        const description = left(tooltip, 'AbilityDescription', -174, -5, 398, 14, '#e2e8f0');
        ui(description.node).setContentSize(398, 49);
        description.enableWrapText = true;
        description.lineHeight = 16;
        description.overflow = Label.Overflow.SHRINK;
        const status = left(tooltip, 'AbilityStatus', -174, -42, 398, 13, '#ffce88');
        const close = this.panelBg('Close', tooltip, 28, 27, hex('#453c44'), hex('#997b64'), 1, 5).node;
        close.setPosition(220, 32, 0);
        mkLabel('CloseText', close, '×', { size: 20 });
        return { summary, portrait, title, attack, speed, icons, tooltip, tooltipIcon, abilityName, description, status };
    }

    private createAbilityIcon(parent: Node, size: number) {
        const node = mkNode('AbilityIcon', parent, size, size);
        const graphics = node.addComponent(Graphics);
        const glyph = mkLabel('Glyph', node, '', { size: 21 });
        return { node, graphics, glyph, size, key: '' };
    }

    private paintAbilityIcon(icon: ReturnType<GameController['createAbilityIcon']>, ability: BattleAbility, locked: boolean, selected: boolean) {
        const key = [ability.name, ability.ultimate, locked, selected].join('|');
        if (icon.key === key) return;
        icon.key = key;
        const { graphics: g, size, glyph } = icon;
        const half = size / 2;
        g.clear();
        g.fillColor = hex(locked ? '#434854' : ability.ultimate ? '#644144' : '#2c5a68');
        g.roundRect(-half, -half, size, size, 7); g.fill();
        g.strokeColor = hex(selected ? '#ffdc9a' : locked ? '#777d8a' : ability.ultimate ? '#dfa46d' : '#70a4b0');
        g.lineWidth = selected ? 2.5 : 1.4;
        g.roundRect(-half, -half, size, size, 7); g.stroke();
        g.fillColor = hex('#fff0c7', 0.13);
        g.moveTo(0, half - 4); g.lineTo(half - 4, 0); g.lineTo(0, 4 - half); g.lineTo(4 - half, 0); g.close(); g.fill();
        setText(glyph, ability.name.charAt(0));
        glyph.color = hex(locked ? '#c1c7d0' : '#fff0cc');
        if (!locked) return;
        // 挂锁角标。
        const x = half - 1, y = half - 3;
        g.fillColor = hex('#1c2432');
        g.circle(x, y, 9); g.fill();
        g.strokeColor = hex('#ffda9b'); g.lineWidth = 1.5;
        g.roundRect(x - 2.8, y - 0.8, 5.6, 6, 2.5); g.stroke();
        g.fillColor = hex('#ffda9b');
        g.roundRect(x - 4.3, y - 5, 8.6, 6.5, 1.2); g.fill();
    }

    private updateUnitDetails() {
        const details = this.unitDetails;
        const s = this.state;
        const cell: number | null = s.selected;
        const selected = cell == null ? null : s.cells[cell];
        const visible = this.started && selected && !this.modalOpen() && !this.panels.bag.active
            && this.view.dragFrom == null && !this.paused;
        const showDetails = Boolean(visible);
        details.summary.active = showDetails;
        if (this.hudRefs.bossDetailLayout !== showDetails) {
            this.hudRefs.bossDetailLayout = showDetails;
            const boss = this.hudRefs.bossBox;
            boss.setScale(showDetails ? 0.5 : 1, showDetails ? 0.5 : 1, 1);
            if (showDetails) placeCenter(boss, 448, 170);
            else placeTL(boss, 120, 200);
        }
        if (!visible) {
            details.tooltip.active = false;
            this.inspectedUid = null;
            this.inspectedAbility = null;
            return;
        }
        const hero = selected.kind === 'hero';
        const def = hero ? R.HERO[selected.heroId] : R.MINION[selected.id];
        const unit = hero ? selected : selected.units[0];
        if (this.inspectedUid !== unit.uid) {
            this.inspectedUid = unit.uid;
            this.inspectedAbility = null;
        }
        const level = unit.level ?? 1;
        const stats = R.unitStats(s, { cell, unit, def, hero });
        const number = (v: number) => String(+v.toFixed(2));
        const bonus = (v: number) => {
            const delta = +v.toFixed(2);
            return ' (' + (delta >= 0 ? '+' : '−') + number(Math.abs(delta)) + ')';
        };
        setText(details.title, def.name + (hero ? ' · ' + (unit.stars ?? 1) + ' 星' : ' ×' + selected.units.length) + ' · Lv.' + level);
        setText(details.attack, '基础攻击力  ' + number(stats.baseAtk) + bonus(stats.atk - stats.baseAtk));
        setText(details.speed, '基础攻速  ' + number(stats.baseAspd) + bonus(stats.aspd - stats.baseAspd) + ' 次/秒');
        const frame = this.frames[def.id] ?? null;
        if (details.portrait.spriteFrame !== frame) {
            details.portrait.spriteFrame = frame;
            if (frame) {
                const { width, height } = frame.originalSize;
                const scale = 58 / Math.max(width, height);
                ui(details.portrait.node).setContentSize(width * scale, height * scale);
            }
        }

        const abilities: BattleAbility[] = hero
            ? [def.skills[0], def.skills[1], def.skills[2], { ...def.ultimate, ultimate: true, manaCost: R.heroManaCost(unit) }]
            : (MINION_GUIDE.find(entry => entry.id === def.id)?.abilities ?? []).map(ability => ({
                ...ability,
                text: (level >= 12 ? ability.at12 : undefined) ?? (level >= 6 ? ability.at6 : undefined) ?? ability.text,
                status: '',
            }));
        if (def.kind === 'bloodblade') abilities[0] = { ...abilities[0], status: '当前层数  ' + (unit.bloodStacks ?? 0) + ' / 100' };
        if (def.kind === 'void') abilities[0] = { ...abilities[0], status: '当前层数  ' + (unit.voidStacks ?? 0) + ' / 5' };
        if (def.kind === 'hawkeye') abilities[0] = { ...abilities[0], status: '当前层数  ' + Math.min(10, Math.max(0, (unit.lockHits ?? 0) - 1)) + ' / 10' };
        for (const [i, icon] of details.icons.entries()) {
            const ability = abilities[i];
            icon.node.active = Boolean(ability);
            if (ability) this.paintAbilityIcon(icon, ability, level < ability.level, i === this.inspectedAbility);
        }
        const ability = this.inspectedAbility == null ? undefined : abilities[this.inspectedAbility];
        details.tooltip.active = Boolean(ability);
        if (ability) {
            const locked = level < ability.level;
            this.paintAbilityIcon(details.tooltipIcon, ability, locked, false);
            setText(details.abilityName, ability.name + (ability.ultimate ? ' · 大招' : ''));
            setText(details.description, ability.text);
            setText(details.status, [
                locked ? 'Lv.' + ability.level + ' 解锁' : '',
                ability.manaCost ? ability.manaCost + ' 魔力' : '',
                ability.status ?? '',
            ].filter(Boolean).join('  ·  '));
        }
    }

    private unitDetailHit(point: { x: number; y: number }): string | null {
        const details = this.unitDetails;
        if (!details.summary.active) return null;
        if (details.tooltip.active && inRect(point, ABILITY_DETAIL_RECT)) {
            return inRect(point, ABILITY_CLOSE_RECT) ? 'unitAbility:close' : 'unitAbility:panel';
        }
        if (!inRect(point, UNIT_DETAIL_RECT)) return null;
        const index = details.icons.findIndex(icon => icon.node.active && inRect(point, icon.rect));
        return index < 0 ? 'unitAbility:panel' : 'unitAbility:' + index;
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
        refs.waveClock = mkLabel('WaveClock', wave, this.fmtTime(C.waves.interval), { size: 28, outline: '#32262e', outlineW: 2 });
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
        const bossFill = mkNode('BossCountdownFill', boss);
        refs.bossFill = bossFill.addComponent(Graphics);
        refs.bossCd = mkLabel('BossCd', boss, '', { size: 18, color: '#ffe066' });
        refs.bossCd.node.setPosition(0, -22, 0);
        boss.active = false;
        refs.bossBox = boss;

        // 击杀奖励进度（右上角）
        const progress = mkNode('KillRewardProgress', H, 112, 72);
        placeTL(progress, 416, 24);
        const lg = progress.addComponent(Graphics);
        lg.fillColor = hex('#16223d'); lg.roundRect(-56, -36 - 4, 112, 72, 14); lg.fill();
        lg.fillColor = hex('#32497a'); lg.roundRect(-56, -36, 112, 72, 14); lg.fill();
        lg.fillColor = hex('#4f6fa8'); lg.roundRect(-52, 2, 104, 32, 10); lg.fill();
        lg.strokeColor = hex('#1f2f52'); lg.lineWidth = 4; lg.roundRect(-56, -36, 112, 72, 14); lg.stroke();
        mkLabel('Title', progress, '击杀进度', { size: 17, color: '#fff1ca' }).node.setPosition(0, 18, 0);
        lg.fillColor = hex('#1c2740'); lg.roundRect(-48, -12, 96, 16, 8); lg.fill();
        lg.strokeColor = hex('#14203a'); lg.lineWidth = 2; lg.roundRect(-48, -12, 96, 16, 8); lg.stroke();
        const fill = mkNode('Fill', progress);
        refs.killRewardFill = fill.addComponent(Graphics);
        refs.killRewardText = mkLabel('Count', progress, '', { size: 13, outline: '#000000', outlineW: 2 });
        refs.killRewardText.node.setPosition(0, -4, 0);
        refs.killRewardBox = progress;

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

        const quickHeroes = mkNode('QuickHeroActions', H);
        this.quickHeroButtons = C.heroes.map((_, i) => {
            const { node } = this.panelBg('QuickHero' + i, quickHeroes, 41, 48, hex('#293546'), hex('#e0b96f'), 2, 8);
            const portraitNode = mkNode('Portrait', node);
            portraitNode.setPosition(0, 7, 0);
            const portrait = portraitNode.addComponent(Sprite);
            portrait.sizeMode = Sprite.SizeMode.CUSTOM;
            const label = mkLabel('Action', node, '', { size: 11, color: '#fff1cf' });
            label.node.setPosition(0, -16, 0);
            node.active = false;
            return { node, portrait, label, heroId: '' };
        });

        // 底部按钮：配方 / 召唤 / 装备
        const sideW = 104, sumW = 210, gap = 22;
        const total = sideW + gap + sumW + gap + sideW;
        const left0 = (L.W - total) / 2;
        const bottomY = L.H - 22;
        const recipe = this.sideButton(H, 'RecipeButton', left0, bottomY - sideW, 'recipe');
        refs.recipeDot = mkNode('RecipeDot', recipe, 18, 18);
        refs.recipeDot.setPosition(sideW / 2 - 6 - 9, sideW / 2 - 6 - 9, 0);
        const dg = refs.recipeDot.addComponent(Graphics);
        dg.fillColor = hex('#ff3b4a'); dg.circle(0, 0, 9); dg.fill();
        dg.strokeColor = hex('#ffffff'); dg.lineWidth = 2; dg.circle(0, 0, 9); dg.stroke();
        refs.recipeDot.active = false;
        refs.recipe = { x: left0, y: bottomY - sideW, w: sideW, h: sideW };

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

    private sideButton(parent: Node, name: string, x: number, y: number, kind: 'recipe' | 'bag'): Node {
        const s = 104;
        const n = mkNode(name, parent, s, s);
        placeTL(n, x, y);
        const g = n.addComponent(Graphics);
        g.fillColor = hex('#12171e'); g.roundRect(-s / 2, -s / 2 - 6, s, s, 22); g.fill();
        g.fillColor = hex('#2b3340'); g.roundRect(-s / 2, -s / 2, s, s, 22); g.fill();
        g.fillColor = hex('#4b5566'); g.roundRect(-s / 2 + 5, 0, s - 10, s / 2 - 5, 16); g.fill();
        g.strokeColor = hex('#1b212b'); g.lineWidth = 5; g.roundRect(-s / 2, -s / 2, s, s, 22); g.stroke();
        if (kind === 'recipe') {
            g.fillColor = hex('#edd1a0'); g.roundRect(-19, -7, 38, 42, 7); g.fill();
            g.strokeColor = hex('#7f4c33'); g.lineWidth = 3;
            for (const line of [25, 15, 5]) { g.moveTo(-10, line); g.lineTo(10, line); }
            g.stroke();
            mkLabel('RecipeText', n, '配方', { size: 22 }).node.setPosition(0, -26, 0);
        } else {
            const icon = mkNode('BagArtwork', n, 52, 52);
            icon.setPosition(0, 12, 0);
            this.hudRefs.bagIcon = icon.addComponent(Sprite);
            this.hudRefs.bagIcon.sizeMode = Sprite.SizeMode.CUSTOM;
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
        refs.btnMerge = this.makeCellActionIcon(box, 'merge');
        refs.btnSell = this.makeCellActionIcon(box, 'sell');
        refs.heroEquips = mkNode('HeroEquips', box, 200, 22);
        box.active = false;
    }

    private makeCellActionIcon(parent: Node, action: 'merge' | 'sell') {
        const sell = action === 'sell';
        const { node, g } = this.panelBg(sell ? 'SellMinion' : 'MergeMinions', parent, 34, 34,
            hex(sell ? '#8a3e48' : '#6d5327'), hex(sell ? '#df9eac' : '#e7bd71'), 2, 8, hex('#171b26', 0.7));
        g.fillColor = hex('#fff0d9');
        if (sell) {
            g.roundRect(-6, -8, 12, 12, 2); g.fill();
            g.roundRect(-8, 5, 16, 2, 1); g.fill();
            g.roundRect(-3, 7, 6, 2, 1); g.fill();
            g.strokeColor = hex('#8a3e48'); g.lineWidth = 1.4;
            for (const x of [-2.2, 2.2]) { g.moveTo(x, -5); g.lineTo(x, 1.5); }
            g.stroke();
        } else {
            for (const x of [-7, 0, 7]) { g.roundRect(x - 2, -8, 4, 4, 1); g.fill(); }
            g.moveTo(0, 10); g.lineTo(8, 2); g.lineTo(3, 2);
            g.lineTo(3, -2); g.lineTo(-3, -2); g.lineTo(-3, 2); g.lineTo(-8, 2); g.close(); g.fill();
        }
        return node;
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
        this.recipePanel = this.mask('RecipePanel');
        this.recipeContent = mkNode('RecipeContent', this.recipePanel);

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
            const tip = mkLabel('Tip', b, '两件材料可在背包内合成，也可拖到已装备材料的英雄身上合成。', { size: 14, color: '#ffe9c8', bold: false, w: 508, wrap: true });
            tip.node.setPosition(0, 165 - 10 - 44 - 4 - 10, 0);
            // 10 格，5 列。右侧出售区跨两行。
            const slots: any[] = [];
            const gw = L.W - 32, gap = 8, sellWidth = 78;
            const sw = (gw - sellWidth - 5 * gap) / 5, sh = 72;
            const gridTop = 10 + 44 + 4 + 20 + 8;
            for (let i = 0; i < C.rules.bagSize; i++) {
                const col = i % 5, rr = Math.floor(i / 5);
                const x = 16 + col * (sw + gap), y = gridTop + rr * (sh + gap);
                const slot = mkNode('Slot' + i, b, sw, sh);
                // 子节点坐标相对背包面板中心（面板高 330）
                slot.setPosition(x + sw / 2 - L.W / 2, 165 - (y + sh / 2), 0);
                const sg = slot.addComponent(Graphics);
                const iconSize = Math.min(sw, sh) - 10;
                const ico = mkNode('Ico', slot, iconSize, iconSize);
                const artwork = this.makeEquipmentIcon(ico);
                slots.push({ g: sg, ico, artwork, rect: { x, y: L.H - 330 + y, w: sw, h: sh } });
            }
            const sellHeight = 2 * sh + gap;
            const sellX = L.W - 16 - sellWidth;
            const sell = mkNode('EquipmentSell', b, sellWidth, sellHeight);
            sell.setPosition(X(sellX + sellWidth / 2), 165 - gridTop - sellHeight / 2, 0);
            P.bagSell = { g: sell.addComponent(Graphics), rect: { x: sellX, y: L.H - 330 + gridTop, w: sellWidth, h: sellHeight } };
            mkLabel('SellText', sell, '出售', { size: 17 }).node.setPosition(0, -9, 0);
            P.bagSellPrice = mkLabel('SellPrice', sell, '', { size: 14, color: '#ffe09a' });
            P.bagSellPrice.node.setPosition(0, -34, 0);
            P.bagSellPrice.node.active = false;

            const detail = mkNode('Detail', b, gw, 66);
            const dg = detail.addComponent(Graphics);
            dg.fillColor = rgba(0, 0, 0, 0.25); dg.roundRect(-gw / 2, -33, gw, 66, 10); dg.fill();
            const dTop = gridTop + sellHeight + 8;
            detail.setPosition(0, 165 - dTop - 33, 0);
            P.bagDetailName = mkLabel('DetailName', detail, '', { size: 17, align: Label.HorizontalAlign.LEFT, w: gw - 20 });
            P.bagDetailName.node.setPosition(0, 19, 0);
            P.bagDetail = mkLabel('DetailText', detail, '', { size: 15, bold: false, align: Label.HorizontalAlign.LEFT, w: gw - 20, wrap: true, lh: 18 });
            P.bagDetail.overflow = Label.Overflow.SHRINK;
            ui(P.bagDetail.node).setContentSize(gw - 20, 38);
            P.bagDetail.node.setPosition(0, -11, 0);
            b.active = false;
            P.bag = b; P.bagSlots = slots;
            // 拖拽幽灵
            const ghost = mkNode('DragGhost', this.hud, 56, 56);
            P.ghostArtwork = this.makeEquipmentIcon(ghost);
            ghost.addComponent(UIOpacity).opacity = 230;
            ghost.active = false;
            P.ghost = ghost;
        }

        this.buildLevelReward();

        // 暂停
        {
            const m = this.mask('PausePanel');
            const h = 370;
            const panel = this.panelBox(m, 400, h);
            mkLabel('Title', panel, '暂停', { size: 28 }).node.setPosition(0, h / 2 - 14 - 20, 0);
            const resume = this.bigButton(panel, 'Resume', '继续');
            resume.setPosition(0, h / 2 - 14 - 40 - 14 - 32, 0);
            const restart = this.bigButton(panel, 'Restart', '重新开始', true);
            restart.setPosition(0, h / 2 - 14 - 40 - 14 - 64 - 14 - 32, 0);
            P.pauseHome = this.smallButton(panel, 'ReturnHome', '结束并返回', 240, 48, '#645569', '#403346', '#fff1d6', 20);
            P.pauseHome.setPosition(0, -76, 0);
            P.pauseMeta = mkLabel('Meta', panel, '', { size: 16, color: '#ffe9c8', bold: false });
            P.pauseMeta.node.setPosition(0, -h / 2 + 14 + 12, 0);
            P.pause = m; P.resume = resume; P.restart = restart;
        }

        // 战斗结算
        {
            const m=this.mask('EndPanel');
            const p=new Pen(mkNode('ResultSurface',m).addComponent(Graphics));
            p.rectFill(0,0,540,960,hex('#35485c'));
            p.poly([[0,0],[540,0],[540,350],[270,263],[0,350]],hex('#b88a50'));
            p.poly([[0,0],[540,0],[540,105],[270,160],[0,105]],hex('#dcba75'));
            for(let i=0;i<15;i++) {
                const x=(i*97+35)%530,y=(i*73+20)%325;
                p.circleFill(x,y,3+i%4,hex('#ffdc97',.66));
            }
            this.addGuidePortrait(m,'h_void',144,118,113);
            this.addGuidePortrait(m,'h_bloodblade',270,107,147);
            this.addGuidePortrait(m,'h_goldfang',405,120,111);
            p.poly([[43,182],[497,182],[482,215],[497,246],[43,246],[58,215]],hex('#31586b'),hex('#142a3b'),2.5);
            P.endTitle=mkLabel('Title',m,'游戏结果',{size:34,color:'#ffe7b7',outline:'#203242',outlineW:2});
            placeCenter(P.endTitle.node,270,213);
            this.guideText(m,'最终通过波次',270,268,18,'#fff0c7');
            P.endWave=mkLabel('Wave',m,'0',{size:76,color:'#fff4dc',outline:'#24364a',outlineW:4});
            placeCenter(P.endWave.node,270,320);
            p.rrFillStroke(31,382,478,75,12,hex('#26394d'),hex('#9aafba'),1.5);
            P.endReason=mkLabel('Reason',m,'',{size:19,color:'#f3e7cc'});
            placeCenter(P.endReason.node,270,405);
            P.endStats=mkLabel('Stats',m,'',{size:15,color:'#c4d5df'});
            placeCenter(P.endStats.node,270,435);
            this.guideText(m,'本局奖励',270,485,24,'#ffe3ac');
            const rewards=[
                ['coin','金币','gold'],['xp','经验','experience'],['scroll','招募令','recruit'],['trophy','奖杯','trophies'],
                ['legend','传说石','legend'],['clover','幸运点数','lucky'],['wheel','转盘点数','wheel'],
            ];
            P.endRewards={};
            for(const [i,[icon,name,key]] of rewards.entries()) {
                const row=Math.floor(i/4),col=i%4,x=(row?86:24)+col*125,y=514+row*127;
                p.rrFillStroke(x,y,117,118,10,hex('#d9c49b'),hex('#263745'),2);
                this.drawHomeIcon(p,icon,x+58.5,y+40,49);
                const value=mkLabel('Reward_'+key,m,'0',{size:24,color:'#253746'});
                placeCenter(value.node,x+58.5,y+79);
                P.endRewards[key]=value;
                this.guideText(m,name,x+58.5,y+103,14,'#344755');
            }
            P.again=this.smallButton(m,'Again','再来一局',205,59,'#50758a','#30536a','#f6e7cb',22);
            placeCenter(P.again,147,865);
            P.endHome=this.smallButton(m,'ReturnHome','确认',205,59,'#e4b46d','#bb8a49','#fff1d0',27);
            placeCenter(P.endHome,393,865);
            P.end=m;
        }
    }

    private buildHome() {
        const home = this.home = mkNode('Home', this.hud);
        const backdrop = mkNode('HomeBackdrop', home);
        new Pen(backdrop.addComponent(Graphics)).rectFill(0, 0, L.W, L.H, hex('#172a3c'));
        this.homeBackground = mkNode('OutpostArt', home, L.W, L.H).addComponent(Sprite);
        this.homeBackground.sizeMode = Sprite.SizeMode.CUSTOM;
        const p = new Pen(mkNode('HomeChrome', home).addComponent(Graphics));
        const ink = '#17263a', gold = '#e9bf78', ice = '#9acbd9';
        const title = (text: string, x: number, y: number, size: number, color = '#f9f2e8') => {
            const label = mkLabel('HomeLabel', home, text, { size, color, outline: ink, outlineW: 2 });
            placeCenter(label.node, x, y);
            return label;
        };
        const panel = (x: number, y: number, w: number, h: number, enabled = true) => {
            p.rrFill(x, y+4, w, h, 10, hex('#0e192b', .75));
            p.rrFillStroke(x, y, w, h, 10, hex('#1e3449', .91), hex(enabled ? '#7999a9' : '#536c80'), 1.5);
        };
        const action = (id: string, x: number, y: number, w: number, h: number) => {
            this.homeActions.push({ id, rect: { x, y, w, h } });
        };
        // 头像与资源栏
        p.rrFill(15, 19, 81, 85, 14, hex(ink, .9));
        p.rrFillStroke(17, 15, 76, 78, 12, hex('#536c84'), hex(gold), 2.5);
        p.rrFill(23, 21, 64, 63, 8, hex('#29495d'));
        this.addGuidePortrait(home, 'h_bloodblade', 55, 51, 56);
        this.homeLevel = title('Lv.' + this.recruitBook.level('h_bloodblade',true), 55, 89, 14, '#ffe6a8');
        action('homeProfile', 13, 13, 84, 94);
        const resources = [
            { icon: 'energy', name: '体力', value: '—', x: 106, id: 'homeEnergy' },
            { icon: 'coin', name: '金币', value: String(this.shopBook.save.wallet.gold), x: 246, id: 'homeGold' },
            { icon: 'gem', name: '养成点', value: this.homePointsText(), x: 386, id: 'homeProfile' },
        ];
        for (const r of resources) {
            panel(r.x, 20, 139, 53, r.name !== '体力');
            this.drawHomeIcon(p, r.icon, r.x+20, 46, 29);
            title(r.name, r.x+83, 34, 13, '#c7dce4');
            const value = title(r.value, r.x+83, 54, 19);
            if (r.name === '养成点') this.homePoints = value;
            if (r.name === '金币') this.homeGold = value;
            action(r.id, r.x, 20, 139, 53);
        }

        // 章节与波次
        p.poly([[157,143],[383,143],[372,155],[383,175],[157,175],[168,155]], hex('#162d44'), hex(gold), 1.6);
        title('第 1 章 · 冰霜哨站', 270, 158, 19, '#ffe8b9');
        title('WAVE', 270, 220, 43, '#ecc67d');
        const wave = mkLabel('WaveTarget', home, String(C.rules.totalWaves), { size: 110, color: '#f8f7ef', outline: '#142539', outlineW: 5 });
        placeCenter(wave.node, 270, 296);

        const shortcut = (id: string, icon: string, name: string, x: number, y: number, enabled = false) => {
            panel(x, y, 75, 79, enabled);
            this.drawHomeIcon(p, icon, x+37.5, y+28, 42);
            title(name, x+37.5, y+63, 13, enabled ? '#f6e9c9' : '#a9c0ce');
            action(id, x, y, 75, 79);
        };
        shortcut('homeVip','medal','特权', 15, 124);
        shortcut('homePass','trophy','通行证', 450, 124,true);
        shortcut('homeLucky','clover','幸运奖励', 450, 211,true);
        shortcut('homeWheel','wheel','转盘', 450, 298,true);

        // 在原有雪地美术上摆放待机小队，只用于主界面展示。
        const units = [
            { id:'w_axe', x:113, y:524, size:69 }, { id:'w_bow', x:196, y:495, size:65 },
            { id:'b_hammer', x:270, y:551, size:93 }, { id:'b_thunder', x:351, y:506, size:76 },
            { id:'p_cross', x:427, y:551, size:70 },
        ];
        for (const unit of units) {
            p.ellipseFill(unit.x, unit.y+unit.size/2-2, unit.size*.32, 6, hex(ink,.28));
            this.addGuidePortrait(home, unit.id, unit.x, unit.y, unit.size);
            this.homeActors.push({ node: home.children[home.children.length-1], x: unit.x, y: unit.y });
        }

        // 战斗入口及局外功能
        p.rrFillStroke(114, 602, 312, 80, 15, hex('#163049', .88), hex('#597889'), 1.5);
        const quick = [
            { id:'assault', icon:'flame', name:'挑战', x:163 },
            { id:'homeSweep', icon:'medal', name:'扫荡', x:270 },
            { id:'homeChapter', icon:'gate', name:'选择章节', x:377 },
        ];
        for (const q of quick) {
            this.drawHomeIcon(p,q.icon,q.x,629,45);
            title(q.name,q.x,663,15);
            action(q.id,q.x-48,602,96,80);
        }
        p.rrFill(135, 703, 270, 89, 18, hex('#152838'));
        p.rrFillStroke(135, 696, 270, 90, 17, hex('#996a3b'), hex('#352a35'), 3);
        p.rrFill(142, 702, 256, 70, 12, hex('#e1a94f'));
        p.rrFill(147, 707, 246, 32, 9, hex('#f3c979'));
        p.line(155, 708, 385, 708, hex('#ffebba'), 1.5);
        title('突击！',270,732,34);
        title('开始防守',270,762,16,'#fff1c9');
        action('assault',135,696,270,90);
        shortcut('homeExplore','star','探索',15,703,true);
        shortcut('homeMode','swords','模式',450,703,true);
        panel(178,800,184,31,true);
        title('标准模式 · 奖励 1 倍',270,815,14,'#ddebf0');
        action('homeMode',178,800,184,31);

        panel(15,838,510,30,true);
        this.drawHomeIcon(p,'speech',32,853,20);
        title('欢迎来到冰霜哨站',154,853,14,'#dbe9ee');
        action('homeNews',15,838,510,30);

        p.rectFill(0,879,540,81,hex('#15283d'));
        p.line(0,880,540,880,hex('#95b1bd'),2);
        const nav = [
            { id:'homeShop', icon:'chest', name:'商店' },
            { id:'homeRecruit', icon:'scroll', name:'招募' },
            { id:'openGuide', icon:'helmet', name:'兵种' },
            { id:'homeTreasure', icon:'key', name:'宝物' },
            { id:'homeMenu', icon:'menu', name:'菜单' },
        ];
        for (const [i,n] of nav.entries()) {
            const x=54+i*108;
            if (i===2) p.rrFillStroke(x-48,884,96,70,10,hex('#315166'),hex(gold),1.6);
            if (i===2) this.addGuidePortrait(home,'w_axe',x,910,47);
            else this.drawHomeIcon(p,n.icon,x,910,46);
            title(n.name,x,944,15,i===2?'#ffe09a':'#d1dfe7');
            action(n.id,x-52,881,104,79);
        }

        this.homeModal = mkNode('HomeDialog', home);
        const dialog = new Pen(mkNode('DialogBg',this.homeModal).addComponent(Graphics));
        dialog.rectFill(0,0,540,960,hex('#0c1725',.72));
        dialog.rrFillStroke(62,318,416,308,20,hex('#223a4d'),hex(gold),2.5);
        dialog.rrFill(70,326,400,53,13,hex('#34576d'));
        this.homeModalTitle = mkLabel('DialogTitle',this.homeModal,'',{size:27,color:'#ffe7b7'});
        placeCenter(this.homeModalTitle.node,270,352);
        this.homeModalBody = mkLabel('DialogBody',this.homeModal,'',{size:20,color:'#ecf1f4',w:342,wrap:true,lh:32});
        placeCenter(this.homeModalBody.node,270,459);
        dialog.rrFillStroke(176,551,188,51,12,hex('#405e73'),hex('#a5c3ca'),1.5);
        this.guideText(this.homeModal,'确定',270,576,21);
        this.homeModal.active=false;
    }

    private homePointsText(): string { return String(this.meta.points || 0); }

    private homeActionAt(point: { x: number; y: number }): string | null {
        if (this.homeModal.active) return 'homeClose';
        return this.homeActions.find(action => inRect(point, action.rect))?.id ?? null;
    }

    private showHomeInfo(action: string) {
        const sections: Record<string,[string,string]> = {
            homeProfile:['养成信息','当前养成点 ' + this.homePointsText() + '\n血刃 Lv.' + this.recruitBook.level('h_bloodblade',true)],
            homeEnergy:['体力','体力系统暂未开放。当前可以自由开始战斗。'],
            homeGold:['局外金币','当前金币 '+this.shopBook.save.wallet.gold+'，可在商店购买商品。'],
            homeChapter:['选择章节','第 1 章 · 冰霜哨站\n目标：守住 ' + C.rules.totalWaves + ' 波。'],
            homeMode:['模式','当前模式：标准防守\n奖励倍率：1 倍'],
            homeNews:['哨站公告','欢迎来到冰霜哨站，集结你的部队，准备下一场防守。'],
            homeMenu:['菜单','兵种与英雄资料可通过底部兵种入口查看。'],
            homeVip:['特权','该功能暂未开放。'], homeShop:['商店','该功能暂未开放。'],
            homeTasks:['任务','该功能暂未开放。'], homeLucky:['幸运奖励','该功能暂未开放。'],
            homeEvents:['活动','该功能暂未开放。'], homeSweep:['扫荡','该功能暂未开放。'],
            homeExplore:['探索','该功能暂未开放。'],
        };
        const info=sections[action];
        if (!info) return;
        setText(this.homeModalTitle,info[0]); setText(this.homeModalBody,info[1]);
        this.homeModal.active=true;
    }

    private drawHomeIcon(p: Pen, kind: string, x: number, y: number, size: number) {
        const k=size/48;
        const dark=hex('#15273b'), yellow=hex('#f4c269'), light=hex('#fff0bd'), blue=hex('#71c5df');
        const poly=(points:number[][],color:Color)=>p.poly(points.map(([a,b])=>[x+a*k,y+b*k]),color,dark,2*k);
        const circle=(a:number,b:number,r:number,color:Color)=>{
            p.circleFill(x+a*k,y+b*k,r*k,color); p.circleStroke(x+a*k,y+b*k,r*k,dark,1.8*k);
        };
        const line=(a:number,b:number,c:number,d:number,color:Color,w=2)=>p.line(x+a*k,y+b*k,x+c*k,y+d*k,color,w*k);
        const box=(a:number,b:number,w:number,h:number,r:number,color:Color)=>p.rrFillStroke(x+a*k,y+b*k,w*k,h*k,r*k,color,dark,2*k);
        switch(kind) {
            case 'energy':
                poly([[-6,-23],[12,-23],[3,-6],[17,-6],[-11,23],[-4,4],[-18,4]],yellow); break;
            case 'coin':
                circle(0,0,20,hex('#b97a36')); circle(-2,-2,16,yellow);
                circle(-2,-2,11,hex('#deb05b')); poly([[-2,-12],[6,-2],[-2,8],[-10,-2]],light); break;
            case 'legend':
                poly([[-18,13],[-20,-4],[-7,-8],[-3,-22],[7,-13],[17,-17],[20,1],[12,20],[-9,21]],hex('#e99551'));
                poly([[-12,3],[0,-10],[10,1],[5,16],[-5,17]],yellow);
                poly([[-6,3],[0,-3],[6,3],[0,10]],light); break;
            case 'gem':
                poly([[0,-22],[17,-8],[19,7],[0,22],[-19,7],[-17,-8]],blue);
                poly([[0,-22],[9,-7],[0,11],[-9,-7]],hex('#bef6ff'));
                line(-17,-8,17,-8,hex('#d3f5ff')); break;
            case 'key':
                poly([[-10,7],[7,-10],[13,-4],[-2,12],[-8,12],[-8,19],[-17,19],[-17,12]],blue);
                circle(10,-10,11,hex('#7bb9d6'));circle(10,-10,5,dark);break;
            case 'wheel':
                circle(0,0,20,hex('#946ba2'));
                for(let i=0;i<6;i++){const a=i*Math.PI/3;line(0,0,Math.sin(a)*17,Math.cos(a)*17,light,1.6);}
                circle(0,0,7,yellow);poly([[-4,-22],[5,-22],[0,-10]],light);break;
            case 'xp':
                poly([[0,-23],[8,-14],[20,-11],[20,9],[8,14],[0,23],[-8,14],[-20,9],[-20,-11],[-8,-14]],blue);
                poly([[1,-13],[10,-1],[3,-1],[3,11],[-4,11],[-4,-1],[-10,-1]],light);break;
            case 'trophy':
                poly([[-19,-15],[-10,-10],[-12,2],[-20,-4]],yellow);
                poly([[19,-15],[10,-10],[12,2],[20,-4]],yellow);
                poly([[-13,-18],[13,-18],[11,-2],[5,7],[-5,7],[-11,-2]],yellow);
                poly([[-4,5],[4,5],[5,15],[12,15],[12,20],[-12,20],[-12,15],[-5,15]],light); break;
            case 'medal':
                poly([[-12,3],[-19,21],[-7,17],[0,23],[5,5]],hex('#c66f60'));
                poly([[6,3],[18,21],[6,17],[0,23],[-4,6]],hex('#839fc3'));
                circle(0,-5,17,yellow); circle(0,-5,11,hex('#b98539'));
                poly([[0,-15],[3,-8],[11,-7],[5,-2],[7,5],[0,1],[-7,5],[-5,-2],[-11,-7],[-3,-8]],light); break;
            case 'chest':
                box(-20,-9,40,25,4,hex('#96714d')); box(-18,-17,36,15,5,hex('#ba8b59'));
                box(-21,-6,42,7,2,yellow); box(-5,-5,10,12,2,light); break;
            case 'scroll':
                poly([[-15,-18],[16,-15],[14,16],[-16,18],[-10,2]],hex('#e2c89a'));
                box(-18,-20,36,7,3,light); box(-20,13,36,7,3,hex('#bb9966'));
                line(-8,-7,9,-7,hex('#785d4c'));line(-8,0,8,0,hex('#785d4c'));line(-8,7,3,7,hex('#785d4c')); break;
            case 'target':
                circle(0,0,20,hex('#cc7768')); circle(0,0,14,hex('#f5e6ce'));circle(0,0,8,hex('#bc514b'));
                line(1,-1,18,-19,dark,4);poly([[18,-19],[14,-7],[8,-14]],blue); break;
            case 'clover':
                for(const [a,b] of [[-8,-9],[8,-9],[-10,6],[10,6]])circle(a,b,10,hex('#80bc87'));
                line(0,3,-4,21,hex('#80bc87'),4); break;
            case 'hourglass':
                box(-15,-20,30,7,3,yellow); box(-15,13,30,7,3,yellow);
                poly([[-11,-13],[11,-13],[2,0],[11,13],[-11,13],[-2,0]],hex('#8ab6c3'));
                poly([[-7,11],[0,4],[7,11]],yellow); break;
            case 'flame':
                poly([[0,-23],[12,-9],[10,0],[18,-5],[19,11],[9,21],[-10,21],[-20,9],[-12,-7],[-7,2]],hex('#e9904d'));
                poly([[0,-3],[7,8],[5,16],[-5,17],[-9,10]],light); break;
            case 'gate':
                poly([[-20,20],[-20,-10],[-10,-20],[10,-20],[20,-10],[20,20]],hex('#657a94'));
                poly([[-11,20],[-11,-3],[-4,-12],[4,-12],[11,-3],[11,20]],hex('#20374d'));
                line(-19,5,-11,5,dark);line(11,5,20,5,dark); break;
            case 'star':
                poly([[0,-23],[7,-8],[23,-7],[11,4],[14,20],[0,12],[-14,20],[-11,4],[-23,-7],[-7,-8]],yellow);break;
            case 'swords':
                poly([[-20,-22],[-10,-17],[15,13],[8,20],[-17,-11]],blue);
                poly([[20,-22],[10,-17],[-15,13],[-8,20],[17,-11]],light);
                line(-18,5,-5,18,yellow,5);line(18,5,5,18,yellow,5);break;
            case 'speech':
                poly([[-21,-15],[21,-15],[21,10],[6,10],[-4,20],[-4,10],[-21,10]],light);
                for (const a of [-9,0,9]) circle(a,-3,2,dark); break;
            case 'menu':
                for (const b of [-11,0,11]) line(-15,b,15,b,light,5);break;
        }
    }

    // ---------- 探索：每日 / 每周任务及成就 ----------
    private openExploration() {
        this.home.active = false;
        this.explorationTab = 'daily';
        this.explorationScroll = 0;
        this.exploration.active = true;
        this.renderExploration();
    }

    private recordExploration() {
        if (!this.started || !this.state) return;
        const delta: Progress = {};
        let luckyEarned=0;
        const add = (metric: string, n = 1) => { delta[metric] = (delta[metric] || 0) + n; };
        const s = this.state;
        if (s.stats.kills > this.recordedKills) add('kills', s.stats.kills - this.recordedKills);
        this.recordedKills = s.stats.kills;
        for (const e of s.events) {
            if (this.recordedEvents.has(e)) continue;
            this.recordedEvents.add(e);
            switch (e.type) {
                case 'summon': {
                    add('summons');
                    luckyEarned+=this.activityBook.addLucky(LUCKY_BY_QUALITY[R.MINION[e.id]?.quality]??0);
                    break;
                }
                case 'merge': add('merges'); break;
                case 'getitem': add('items'); break;
                case 'equip': add('equips'); break;
                case 'equipmerge': add('equipMerges'); break;
                case 'hero': add('heroes'); add('hero:' + e.heroId); break;
                case 'herostar': add('stars'); break;
                case 'bosskill': add('bosses'); break;
                case 'waveclear': add('waves'); break;
                case 'victory': add('victories'); add('battles'); break;
                case 'defeat': add('battles'); break;
            }
        }
        const taskChanged=this.explorationBook.add(delta);
        const waves=delta.waves??0;
        const passChanged=this.passBook.addTrophies(waves);
        this.runWaves+=waves;
        this.runLucky+=luckyEarned;
        if(waves) this.activityBook.addWaves(waves);
        if(taskChanged||passChanged||luckyEarned||waves) this.saveMeta(this.meta);
    }

    private updateExplorationClock() {
        if (this.explorationBook.refresh()) {
            this.saveMeta(this.meta);
            this.explorationScroll = 0;
            this.renderExploration();
            return;
        }
        const tab = this.explorationTab;
        if (!this.explorationClock || (tab !== 'daily' && tab !== 'weekly')) return;
        const minutes = Math.ceil(this.explorationBook.remaining(tab) / 60000);
        const days = Math.floor(minutes / 1440);
        const hours = Math.floor(minutes % 1440 / 60);
        const mins = minutes % 60;
        setText(this.explorationClock, '刷新剩余 ' + (days ? days + '天 ' : '') + hours + '小时 ' + mins + '分钟');
    }

    private renderExploration() {
        const root = this.exploration, tab = this.explorationTab;
        if (this.explorationBook.refresh()) this.saveMeta(this.meta);
        if (this.explorationContent) this.clearGuideLayer(this.explorationContent);
        this.clearGuideLayer(root);
        this.explorationActions = [];
        this.explorationRows = [];
        this.explorationClock = undefined;
        const periodic = tab === 'daily' || tab === 'weekly';
        const p = new Pen(mkNode('ExplorationChrome', root).addComponent(Graphics));
        const text = (parent: Node, str: string, x: number, y: number, size: number, color = '#f3ede0', width?: number) => {
            const label = mkLabel('ExplorationText', parent, str, {size,color,w:width,wrap:!!width,lh:Math.round(size*1.3)});
            placeCenter(label.node,x,y);
            return label;
        };
        const action = (id: string, x: number, y: number, w: number, h: number) =>
            this.explorationActions.push({id,rect:{x,y,w,h}});
        const button = (id: string, label: string, x: number, y: number, w: number, h: number, active: boolean) => {
            p.rrFillStroke(x,y,w,h,10,hex(active?'#345e76':'#162a40'),hex(active?'#dbb66d':'#4b6c83'),1.5);
            text(root,label,x+w/2,y+h/2,19,active?'#ffe2a4':'#b7cbd5');
            action(id,x,y,w,h);
        };
        p.rectFill(0,0,540,960,hex('#142537'));
        p.rectFill(0,0,540,230,hex('#24425a'));
        p.poly([[0,0],[220,0],[91,230],[0,230]],hex('#34566c',.6));
        p.poly([[340,0],[540,0],[540,230],[457,230]],hex('#1c3045',.7));
        text(root,periodic?'探索委托':'成就纪要',110,38,27,'#fce5b4');
        p.rrFillStroke(344,18,176,41,12,hex('#122b40'),hex('#7d9ea9'),1.5);
        this.drawHomeIcon(p,'gem',364,38,27);
        text(root,'养成点 '+this.homePointsText(),438,38,17);
        if (periodic) {
            const score = this.explorationBook.score(tab);
            this.drawHomeIcon(p,'star',49,116,45);
            text(root,String(score),49,153,21,'#ffe1a0');
            p.rrFillStroke(99,114,404,15,6,hex('#0f2234'),hex('#92aeba'),1.5);
            if(score>0) p.rrFill(101,116,400*Math.min(score/100,1),11,4,hex('#79bc9f'));
            for(const goal of CHESTS) {
                const x=100+400*goal/100;
                const claimed=this.explorationBook.chestClaimed(tab,goal);
                const ready=score>=goal&&!claimed;
                if(ready) p.circleFill(x,112,26,hex('#f9d17e',.36));
                this.drawHomeIcon(p,'chest',x,107,39);
                text(root,claimed?'已领':String(goal),x,151,14,claimed?'#83b8ab':'#ffdfaa');
                text(root,claimed?'':ready?'领取 +' + this.explorationBook.chestPoints(goal):'+' + this.explorationBook.chestPoints(goal),x,173,12,ready?'#ffe6ae':'#b7cad5');
                action('chest:'+goal,x-25,78,50,106);
            }
            p.rrFill(142,191,256,30,9,hex('#10263a'));
            this.explorationClock=text(root,'',270,206,15,'#e1eef0');
        } else {
            this.drawHomeIcon(p,'medal',108,135,78);
            this.addGuidePortrait(root,'h_goldfang',435,145,116);
            text(root,'战斗荣誉',252,118,25,'#ffe3ac');
            text(root,'累计挑战与英雄收集',254,158,17,'#c3d9e0');
        }

        // 固定页卡与裁切列表，支持纵向连续拖动。
        const panelTop=243, panelBottom=790;
        const window=mkNode('TaskWindow',root,510,panelBottom-panelTop);
        placeCenter(window,270,(panelTop+panelBottom)/2);
        window.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
        const content=this.explorationContent=mkNode('TaskList',window);
        const cards=new Pen(mkNode('TaskCards',content).addComponent(Graphics));
        const list=this.explorationBook.tasks(tab).slice().sort((a,b)=>{
            const x=this.explorationBook.progress(tab,a),y=this.explorationBook.progress(tab,b);
            return Number(y.ready)-Number(x.ready)||Number(x.claimed)-Number(y.claimed);
        });
        const height=periodic?106:137, gap=10, columns=periodic?1:2, width=periodic?500:245;
        for (const [index,t] of list.entries()) {
            const row=Math.floor(index/columns), col=index%columns;
            const x=20+col*(width+10), y=panelTop+row*(height+gap);
            const status=this.explorationBook.progress(tab,t);
            const color=tab==='special'?'#b6d9db':'#dfd4b7';
            cards.rrFill(x,y+4,width,height,12,hex('#0b1a29'));
            cards.rrFillStroke(x,y,width,height,12,hex(color),hex('#102437'),2);
            cards.rrStroke(x+3,y+3,width-6,height-6,9,hex(status.ready?'#edb55a':'#f9eed9'),1.5);
            const rewardX=periodic?x+42:x+width-38;
            if(periodic) cards.rrFill(x+4,y+4,75,height-8,8,hex('#b9a984'));
            if(t.portrait) {
                cards.rrFillStroke(rewardX-26,y+height-63,52,52,8,hex('#29465a'),hex('#587c91'),1.5);
                this.addGuidePortrait(content,t.portrait,rewardX,y+height-37,46);
                text(content,'养成点 +' + t.reward,x+width/2,y+60,14,'#39515a');
            } else {
                this.drawHomeIcon(cards,periodic?'star':'gem',rewardX,periodic?y+38:y+height-43,42);
                text(content,String(t.reward),rewardX,periodic?y+70:y+height-15,16,'#273a49');
            }
            const left=periodic?x+89:x+13, bw=periodic?width-102:width-88;
            text(content,t.title,periodic?left+(bw/2):x+width/2,y+(periodic?27:31),periodic?19:18,'#293341',periodic?bw:width-22);
            const barY=periodic?y+64:y+height-35;
            cards.rrFillStroke(left,barY,bw,24,5,hex('#293b47'),hex('#101f2c'),1.8);
            if(status.count>0) cards.rrFill(left+2,barY+2,(bw-4)*status.count/t.goal,20,3,hex('#4caa83'));
            if(status.ready) cards.rrFillStroke(left,barY,bw,24,5,hex('#e2b460'),hex('#987243'),1.5);
            const label=status.claimed?'已领取':status.ready?'点击领取':status.count+' / '+t.goal;
            text(content,label,left+bw/2,barY+12,14,status.ready?'#283b43':'#f8f5eb');
            this.explorationRows.push({id:'task:'+t.id,rect:{x,y,w:width,h:height}});
        }
        this.explorationMax=Math.max(0,Math.ceil(list.length/columns)*(height+gap)-gap-(panelBottom-panelTop));
        this.explorationScroll=Math.max(0,Math.min(this.explorationMax,this.explorationScroll));
        this.positionExplorationList();

        p.rectFill(0,799,540,161,hex('#142537'));
        if(periodic) {
            button('tab:daily','每日',20,810,245,52,tab==='daily');
            button('tab:weekly','每周',275,810,245,52,tab==='weekly');
        } else {
            button('tab:general','一般',20,810,245,52,tab==='general');
            button('tab:special','特别',275,810,245,52,tab==='special');
        }
        p.rectFill(0,882,540,78,hex('#213a50'));
        p.line(0,882,540,882,hex('#81a5b5'),2);
        p.poly([[72,904],[61,916],[72,928],[65,935],[47,916],[65,897]],hex('#e4e8e0'));
        text(root,'返回',61,945,12,'#cddfdf');
        action('back',0,882,118,78);
        if(periodic) p.rrFillStroke(303,887,107,69,10,hex('#3f6479'),hex('#dfb76e'),1.5);
        else p.rrFillStroke(424,887,107,69,10,hex('#3f6479'),hex('#dfb76e'),1.5);
        this.drawHomeIcon(p,'star',356,912,41);
        this.drawHomeIcon(p,'medal',478,912,41);
        text(root,'探索',356,944,15,periodic?'#ffe0a0':'#b7cad5');
        text(root,'成就',478,944,15,periodic?'#b7cad5':'#ffe0a0');
        action('tab:daily',303,882,107,78); action('tab:general',424,882,107,78);
        if(periodic) {
            const minutes=Math.ceil(this.explorationBook.remaining(tab)/60000);
            const days=Math.floor(minutes/1440);
            setText(this.explorationClock!,'刷新剩余 '+(days?days+'天 ':'')+Math.floor(minutes%1440/60)+'小时 '+minutes%60+'分钟');
        }
    }

    private positionExplorationList() {
        // Pen uses Stage coordinates. Compensate the scroll window's centre.
        this.explorationContent?.setPosition(-X(270),-Y((243+790)/2)+this.explorationScroll,0);
    }

    private explorationActionAt(point: { x: number; y: number }): string | null {
        const fixed=this.explorationActions.find(a=>inRect(point,a.rect));
        if(fixed) return fixed.id;
        if(point.y<243||point.y>=790) return null;
        const shifted={x:point.x,y:point.y+this.explorationScroll};
        return this.explorationRows.find(a=>inRect(shifted,a.rect))?.id??null;
    }

    private handleExplorationAction(id: string) {
        this.audio.play('ui_click',.2);
        if(id==='back') {
            this.exploration.active=false; this.home.active=true;
            setText(this.homePoints,this.homePointsText());
            setText(this.homeLevel,'Lv.'+this.recruitBook.level('h_bloodblade',true));
            return;
        }
        if(id.startsWith('tab:')) {
            this.explorationTab=id.slice(4) as ExplorationTab;
            this.explorationScroll=0; this.renderExploration(); return;
        }
        const tab=this.explorationTab;
        if(this.explorationBook.refresh()) { this.saveMeta(this.meta); this.renderExploration(); return; }
        let reward=0, claimed=false;
        if(id.startsWith('task:')) {
            const task=this.explorationBook.tasks(tab).find(t=>t.id===id.slice(5));
            if(task&&this.explorationBook.progress(tab,task).ready) {
                reward=this.explorationBook.claim(tab,task.id); claimed=true;
            }
        } else if(id.startsWith('chest:')&&(tab==='daily'||tab==='weekly')) {
            reward=this.explorationBook.claimChest(tab,Number(id.slice(6)));
            claimed=reward>0;
        }
        if(claimed) {
            this.meta.points=(this.meta.points||0)+reward;
            this.saveMeta(this.meta); this.audio.play('reward',.4);
            this.renderExploration();
        }
    }

    // ---------- 商店 ----------
    private openShop() {
        this.home.active = false;
        this.shop.active = true;
        this.shopScroll = 0;
        this.shopMessage = '';
        this.shopMessageAge = 0;
        this.renderShop();
    }

    private currencyIcon(currency: Currency) {
        return currency === 'gold' ? 'coin' : currency === 'diamond' ? 'gem' : currency === 'recruit' ? 'scroll' : currency === 'key' ? 'key' : 'legend';
    }

    private renderShop() {
        const root = this.shop;
        if (this.shopBook.refreshDay()) this.saveMeta(this.meta);
        if (this.shopContent) this.clearGuideLayer(this.shopContent);
        this.clearGuideLayer(root);
        this.shopActions = [];
        this.shopRows = [];
        const p = new Pen(mkNode('ShopChrome',root).addComponent(Graphics));
        const ink='#14283b';
        const text=(parent: Node, label: string, x: number, y: number, size: number, color='#f8ecd7', width?: number) => {
            const l=mkLabel('ShopText',parent,label,{size,color,w:width,wrap:!!width,lh:Math.round(size*1.2)});
            placeCenter(l.node,x,y); return l;
        };
        // Fixed original outpost trader scene, with local balances at the top.
        p.rectFill(0,0,540,960,hex('#172a3b'));
        p.rectFill(0,0,540,219,hex('#30495a'));
        p.poly([[0,0],[540,0],[540,170],[360,115],[230,170],[0,115]],hex('#3e596b'));
        p.rrFillStroke(13,12,514,48,12,hex('#122638'),hex('#7d9eaa'),1.4);
        const currencies: Currency[]=['gold','diamond','legend'];
        for(const [index,currency] of currencies.entries()) {
            const x=25+index*170;
            this.drawHomeIcon(p,this.currencyIcon(currency),x+18,36,31);
            text(root,CURRENCY_NAMES[currency],x+91,25,12,'#cbdce0');
            text(root,String(this.shopBook.save.wallet[currency]),x+91,44,18);
            if(index<2) p.line(x+156,20,x+156,52,hex('#496977'),1.2);
        }
        // Stylised market stall and existing gold-fang character.
        p.rrFillStroke(65,74,410,118,12,hex('#1d3548'),hex('#7b99a0'),1.5);
        p.poly([[46,82],[494,82],[460,65],[80,65]],hex('#d0a663'),hex(ink),2);
        p.poly([[53,98],[487,98],[465,81],[75,81]],hex('#9c6e47'),hex(ink),2);
        for(let i=0;i<7;i++) p.poly([[67+i*60,82],[97+i*60,82],[106+i*60,98],[76+i*60,98]],hex('#d4ad73'));
        this.drawHomeIcon(p,'chest',125,151,71);
        this.drawHomeIcon(p,'coin',183,158,37);
        this.drawHomeIcon(p,'legend',376,151,54);
        this.drawHomeIcon(p,'gem',423,163,36);
        this.addGuidePortrait(root,'h_goldfang',270,144,112);
        p.rrFillStroke(43,185,454,24,7,hex('#a57a4c'),hex(ink),2.2);
        p.line(51,190,489,190,hex('#e3bb7d'),1.2);
        text(root,'哨站商店',270,198,16,'#fff1d2');

        const top=219,bottom=879;
        const window=mkNode('ShopWindow',root,516,bottom-top);
        placeCenter(window,270,(top+bottom)/2);
        window.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
        const content=this.shopContent=mkNode('ShopProducts',window);
        const cards=new Pen(mkNode('Products',content).addComponent(Graphics));
        let y=top+24;
        const heading=(title: string)=>{
            cards.poly([[142,y],[398,y],[410,y+19],[398,y+38],[142,y+38],[130,y+19]],hex('#233e51'),hex('#809aa7'),1.5);
            cards.circleFill(148,y+19,4,hex('#eac37b')); cards.circleFill(392,y+19,4,hex('#eac37b'));
            text(content,title,270,y+19,21,'#ffe5b4');
            y+=50;
        };
        const drawProduct=(item: ShopProduct,x: number,cardY: number,section: ShopSection,index: number)=>{
            const w=158,h=188,remaining=this.shopBook.remaining(item);
            const sold=remaining===0,disabled=item.unavailable||sold;
            const base=section==='legend'?'#d8cfb7':section==='diamond'?'#c8dfe0':'#e3d7bc';
            cards.rrFill(x,cardY+4,w,h,10,hex('#0c1d2b'));
            cards.rrFillStroke(x,cardY,w,h,10,hex(base),hex(ink),2);
            cards.rrStroke(x+3,cardY+3,w-6,h-6,8,hex('#f5ebd5'),1.5);
            text(content,section==='daily'?item.name:String(item.amount),x+w/2,cardY+23,section==='daily'?19:23,'#283b44');
            if(section==='daily') {
                cards.rrFillStroke(x+40,cardY+43,78,76,9,hex('#b8ac8b'),hex('#34495a'),1.6);
                this.drawHomeIcon(cards,this.currencyIcon(item.currency),x+w/2,cardY+80,54);
                text(content,String(item.amount),x+105,cardY+111,18,'#253846');
                if(item.limit != null) text(content,'剩余 '+remaining+' / '+item.limit,x+w/2,cardY+135,13,'#4e5d60');
            } else {
                const icon=this.currencyIcon(item.currency),n=2+index*2;
                for(let i=0;i<n;i++) {
                    const cx=x+w/2+(i%3-1)*30+(Math.floor(i/3)%2)*7;
                    this.drawHomeIcon(cards,icon,cx,cardY+96-Math.floor(i/3)*23,43);
                }
                text(content,item.name,x+w/2,cardY+135,15,'#42515a');
            }
            const payColor=disabled?'#657580':item.cost===0?'#447d74':item.payment==='gold'?'#d6ac66':'#427c9e';
            cards.rrFillStroke(x+2,cardY+148,w-4,38,8,hex(payColor),hex(ink),1.5);
            if(item.unavailable) text(content,'暂未开放',x+w/2,cardY+167,16,'#e0e6e5');
            else if(sold) text(content,'已售罄',x+w/2,cardY+167,17);
            else if(item.cost===0) text(content,'免费领取'+(section==='gold'?' ('+remaining+')':''),x+w/2,cardY+167,16);
            else {
                this.drawHomeIcon(cards,this.currencyIcon(item.payment!),x+31,cardY+167,22);
                text(content,String(item.cost),x+92,cardY+167,22,item.payment==='gold'?'#263845':'#f3f0df');
            }
            this.shopRows.push({id:'product:'+item.id,rect:{x,y:cardY,w,h}});
        };
        const section=(key: ShopSection,title: string)=>{
            heading(title);
            if(key==='daily') {
                cards.rrFill(139,y-3,262,28,8,hex('#102335'));
                this.shopClock=text(content,'',270,y+11,14,'#e2ebeb');
                y+=39;
            }
            const products=this.shopBook.products(key);
            for(const [i,item] of products.entries()) drawProduct(item,21+(i%3)*170,y+Math.floor(i/3)*202,key,i%3);
            y+=Math.ceil(products.length/3)*202;
        };
        section('daily','每日商店');
        cards.rrFillStroke(108,y+2,324,89,12,hex('#253f50'),hex('#63818d'),1.5);
        text(content,'刷新每日商品',270,y+22,17,'#e2e8df');
        const refreshLeft=SHOP_REFRESH_LIMIT-this.shopBook.save.refreshes;
        cards.rrFillStroke(163,y+37,214,43,9,hex(refreshLeft?'#d6ac66':'#647582'),hex(ink),1.5);
        this.drawHomeIcon(cards,'coin',190,y+58,25);
        text(content,SHOP_REFRESH_COST+'  ('+refreshLeft+'/'+SHOP_REFRESH_LIMIT+')',284,y+58,18,refreshLeft?'#293b43':'#e1e8e8');
        this.shopRows.push({id:'refresh',rect:{x:163,y:y+37,w:214,h:43}});
        y+=125;
        section('gold','金币');
        y+=18;
        section('legend','传说石');
        y+=18;
        section('diamond','钻石');
        this.shopMax=Math.max(0,y+10-bottom);
        this.shopScroll=Math.max(0,Math.min(this.shopMax,this.shopScroll));
        this.positionShopList();

        p.rectFill(0,880,540,80,hex('#213a50'));
        p.line(0,880,540,880,hex('#81a5b5'),2);
        p.poly([[72,904],[61,916],[72,928],[65,935],[47,916],[65,897]],hex('#e4e8e0'));
        text(root,'返回',61,945,12,'#cddfdf');
        p.rrFillStroke(217,886,106,70,10,hex('#405f70'),hex('#d8b477'),1.5);
        this.drawHomeIcon(p,'chest',270,909,46);
        text(root,'商店',270,944,16,'#ffe4ab');
        this.shopActions.push({id:'back',rect:{x:0,y:880,w:118,h:80}});
        // A short status message lives above the footer and never blocks dragging.
        this.shopMessageLabel=text(root,this.shopMessage,270,864,17,'#ffe6aa');
        const messageNode=this.shopMessageLabel.node;
        const bg=this.panelBg('ShopMessage',root,390,35,hex('#122638',.96),hex('#ba9865'),1.2,8).node;
        placeCenter(bg,270,864);
        bg.setSiblingIndex(messageNode.getSiblingIndex());
        bg.active=messageNode.active=this.shopMessageAge>0;
        this.updateShopClock();
    }

    private positionShopList() {
        this.shopContent?.setPosition(-X(270),-Y((219+879)/2)+this.shopScroll,0);
    }

    private updateShopClock() {
        const minutes=Math.ceil(this.shopBook.remainingTime()/60000);
        if(this.shopClock) setText(this.shopClock,'刷新剩余 '+Math.floor(minutes/60)+'小时 '+minutes%60+'分钟');
    }

    private shopActionAt(point: {x:number;y:number}): string | null {
        const fixed=this.shopActions.find(a=>inRect(point,a.rect));
        if(fixed) return fixed.id;
        if(point.y<219||point.y>=879) return null;
        return this.shopRows.find(a=>inRect({x:point.x,y:point.y+this.shopScroll},a.rect))?.id??null;
    }

    private handleShopAction(id: string) {
        this.audio.play('ui_click',.2);
        if(id==='back') {
            this.shop.active=false;
            this.home.active=true;
            setText(this.homeGold,String(this.shopBook.save.wallet.gold));
            return;
        }
        const result=id==='refresh'?this.shopBook.reroll():this.shopBook.purchase(id.slice(8));
        this.shopMessage=result.message;
        this.shopMessageAge=2;
        if(result.ok) {
            this.saveMeta(this.meta);
            this.audio.play('reward',.35);
            setText(this.homeGold,String(this.shopBook.save.wallet.gold));
        }
        this.renderShop();
    }

    // ---------- 招募 ----------
    private openRecruit(mode:'normal'|'inventory'='normal') {
        this.home.active=false;
        this.recruit.active=true;
        this.recruitMode=mode;
        this.recruitNotice='';
        this.renderRecruit();
    }

    private renderRecruit() {
        const root=this.recruit;
        this.clearGuideLayer(root);
        this.recruitActions=[];
        const p=new Pen(mkNode('RecruitArt',root).addComponent(Graphics));
        const text=(label:string,x:number,y:number,size:number,color='#f8eee1',width?:number)=>{
            const l=mkLabel('RecruitText',root,label,{size,color,w:width,wrap:!!width,lh:Math.round(size*1.25)});
            placeCenter(l.node,x,y);return l;
        };
        const action=(id:string,x:number,y:number,w:number,h:number)=>this.recruitActions.push({id,rect:{x,y,w,h}});
        const button=(id:string,label:string,x:number,y:number,w:number,h:number,primary=false)=>{
            p.rrFillStroke(x,y,w,h,12,hex(primary?'#b68b51':'#30546c'),hex(primary?'#f2d094':'#85a7b2'),1.7);
            text(label,x+w/2,y+h/2,primary?24:17,primary?'#fff1ce':'#e7f1ee');
            action(id,x,y,w,h);
        };
        p.rectFill(0,0,540,960,hex('#294d66'));
        p.rectFill(0,0,540,455,hex('#3f7086'));
        p.poly([[0,460],[118,401],[220,467],[314,395],[540,460],[540,680],[0,680]],hex('#315c70'));
        p.poly([[0,536],[138,474],[242,518],[405,473],[540,536],[540,743],[0,743]],hex('#527e80'));
        p.poly([[0,607],[98,575],[260,608],[421,568],[540,609],[540,879],[0,879]],hex('#396072'));
        const cloud=(x:number,y:number,k:number)=>{for(const [a,b,r] of [[-20,3,19],[0,-5,24],[24,4,15]])p.circleFill(x+a*k,y+b*k,r*k,hex('#c0dde0',.75));};
        cloud(102,87,1.1);cloud(433,149,.88);cloud(64,395,.72);cloud(461,384,.63);
        p.rrFillStroke(341,17,181,47,10,hex('#1c3447'),hex('#95b3b8'),1.4);
        this.drawHomeIcon(p,'scroll',365,40,32);
        text(String(this.shopBook.save.wallet.recruit),445,40,21);
        text('招募小兵',270,109,40,'#fff0cf');
        if(this.recruitMode==='normal') {
            button('inventory','碎片背包',16,17,125,46);
            button('rates','概率信息',202,149,136,38);
            p.ellipseFill(270,592,99,17,hex('#233d4a',.55));
            this.addGuidePortrait(root,'h_goldfang',270,509,197);
            p.rrFillStroke(128,643,284,67,11,hex('#203a4c',.96),hex('#8daaa9'),1.5);
            text('保底 10 颗传说石',270,658,17,'#ffe1a2');
            p.rrFill(162,678,216,22,6,hex('#152a3d'));
            if(this.recruitBook.save.progress>0) p.rrFill(164,680,212*this.recruitBook.save.progress/GUARANTEE,18,4,hex('#dab06b'));
            text(this.recruitBook.save.progress+'/'+GUARANTEE,270,689,15);
            for(const [i,count] of [1,10].entries()) {
                const x=35+i*252;
                p.rrFillStroke(x,740,218,93,15,hex(i?'#8e66a5':'#516f9e'),hex('#b4c4d6'),2);
                text('抽取'+count+'次',x+109,761,24);
                p.rrFill(x+36,790,146,33,7,hex('#24364b'));
                this.drawHomeIcon(p,'scroll',x+56,807,28);
                text(String(count*DRAW_COST),x+118,807,20);
                action('draw:'+count,x,740,218,93);
            }
            if(this.recruitNotice) {
                text(this.recruitNotice,177,853,15,'#ffe1a0');
                button('shop','前往商店',330,839,160,33);
            }
        } else if(this.recruitMode==='rates') {
            p.rrFillStroke(44,202,452,483,17,hex('#203a4b'),hex('#92b4bc'),1.8);
            text('单次招募概率',270,230,24,'#ffe3a7');
            for(const [i,t] of DRAW_RATES.entries()) {
                const y=273+i*49;
                p.rrFill(63,y-19,414,40,7,hex('#304d60'));
                text(t.label,185,y,17);
                text(t.weight+'%',389,y,20,'#f6d48e');
            }
            text('每种品质内各小兵等概率出现。第99次必定获得10颗传说石。',270,646,15,'#cbdfe0',382);
            button('normal','返回',169,745,202,58);
        } else if(this.recruitMode==='inventory') {
            p.rrFillStroke(22,188,496,501,15,hex('#20394a'),hex('#91a9b5'),1.6);
            text('小兵碎片',270,211,23,'#ffe7b9');
            for(const [i,def] of C.minions.entries()) {
                const x=43+(i%3)*163,y=244+Math.floor(i/3)*109;
                p.rrFillStroke(x,y,128,98,8,hex('#364e60'),hex(QUALITY_COLOR[def.quality]),1.5);
                this.addGuidePortrait(root,def.id,x+64,y+33,49);
                text(def.name,x+64,y+65,14);
                text('碎片 '+(this.recruitBook.save.shards[def.id]??0),x+64,y+85,14,'#ffe4a9');
            }
            button('guide','前往兵种升级',65,738,200,62,true);
            button('normal','返回招募',275,738,200,62);
        } else {
            text('招募结果',270,172,25,'#ffe3b0');
            const count=this.recruitResults.length;
            for(const [i,reward] of this.recruitResults.entries()) {
                const single=count===1,cols=single?1:5;
                const x=single?270:62+(i%cols)*104,y=single?342:285+Math.floor(i/cols)*137;
                const size=single?116:88;
                const def='unit' in reward?R.MINION[reward.unit]:null;
                p.rrFillStroke(x-size/2,y-size/2,size,size,10,hex('#d1bd95'),hex(def?QUALITY_COLOR[def.quality]:'#f1ca7c'),3);
                if(def) this.addGuidePortrait(root,def.id,x,y,size*.75);
                else if('currency' in reward) this.drawHomeIcon(p,this.currencyIcon(reward.currency),x,y,size*.72);
                text('×'+reward.amount,x,y+size/2+15,single?22:18);
                text(def?def.name+'碎片':'currency' in reward?CURRENCY_NAMES[reward.currency]:'',x,y+size/2+34,single?17:12);
            }
            button('normal','确认',166,748,208,78,true);
        }
        p.rectFill(0,880,540,80,hex('#213a50'));
        p.line(0,880,540,880,hex('#81a5b5'),2);
        p.poly([[72,904],[61,916],[72,928],[65,935],[47,916],[65,897]],hex('#e4e8e0'));
        text('返回',61,945,12);
        p.rrFillStroke(421,886,108,70,10,hex('#405f70'),hex('#d8b477'),1.5);
        this.drawHomeIcon(p,'scroll',475,909,43);
        text('招募',475,944,16,'#ffe4ab');
        action('back',0,880,118,80);
    }

    private recruitActionAt(point:{x:number;y:number}) {
        return this.recruitActions.find(a=>inRect(point,a.rect))?.id??null;
    }

    private handleRecruitAction(id:string) {
        this.audio.play('ui_click',.2);
        if(id==='shop') {
            this.recruit.active=false;
            this.openShop();
            return;
        }
        if(id==='back'||id==='guide') {
            this.recruit.active=false;
            this.home.active=true;
            setText(this.homeGold,String(this.shopBook.save.wallet.gold));
            if(id==='guide') this.handleUI('openGuide');
            return;
        }
        if(id.startsWith('draw:')) {
            const result=this.recruitBook.draw(Number(id.slice(5)));
            if(!result) this.recruitNotice='招募令不足';
            else {
                this.recruitResults=result;
                this.recruitMode='results';
                this.recruitNotice='';
                this.saveMeta(this.meta);
                this.audio.play('summon',.45);
                setText(this.homeGold,String(this.shopBook.save.wallet.gold));
            }
        } else if(id==='normal'||id==='rates'||id==='inventory') {
            this.recruitMode=id;this.recruitNotice='';
        }
        this.renderRecruit();
    }

    // ---------- 双周通行证 ----------
    private openPass() {
        this.home.active=false;
        this.pass.active=true;
        if(this.passBook.refresh()) this.saveMeta(this.meta);
        this.passMessage='';
        this.passNoticeAge=0;
        const next=PASS_REWARDS.findIndex(t=>!this.passBook.isClaimed(t.level));
        this.passScroll=Math.max(0,(next<0?PASS_TIERS-1:next)-1)*148;
        this.renderPass();
    }

    private updatePassClock() {
        const minutes=Math.ceil(this.passBook.remaining()/60000);
        const days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60);
        if(this.passClock) setText(this.passClock,'赛季剩余 '+(days?days+'天 ':'')+hours+'小时 '+minutes%60+'分钟');
    }

    private renderPass() {
        const root=this.pass;
        if(this.passContent) this.clearGuideLayer(this.passContent);
        this.clearGuideLayer(root);
        this.passRows=[];
        this.passActions=[];
        const pen=new Pen(mkNode('PassChrome',root).addComponent(Graphics));
        const label=(parent:Node,str:string,x:number,y:number,size:number,color='#f8eee0')=>{
            const l=mkLabel('PassLabel',parent,str,{size,color});
            placeCenter(l.node,x,y); return l;
        };
        const ink='#172a3e';
        pen.rectFill(0,0,540,960,hex('#24394c'));
        // Banner and existing battle characters.
        pen.rectFill(0,0,540,178,hex('#568d9e'));
        pen.poly([[0,112],[112,63],[228,132],[385,64],[540,121],[540,178],[0,178]],hex('#416d83'));
        pen.poly([[0,141],[136,119],[292,155],[439,120],[540,145],[540,178],[0,178]],hex('#31586f'));
        this.addGuidePortrait(root,'w_bow',102,97,126);
        this.addGuidePortrait(root,'m_ghoul',450,102,91);
        this.drawHomeIcon(pen,'trophy',270,38,43);
        label(root,'狩猎通行证',270,90,31,'#ffe6ad');
        pen.rrFillStroke(144,128,252,31,8,hex('#20394d'),hex('#9db9bb'),1);
        this.passClock=label(root,'',270,143,14,'#eef2e6');
        this.updatePassClock();

        const trophies=this.passBook.save.trophies;
        const tier=Math.min(PASS_TIERS,Math.floor(trophies/PASS_STEP));
        const progress=tier===PASS_TIERS?PASS_STEP:trophies%PASS_STEP;
        pen.rectFill(0,178,540,85,hex('#1c3148'));
        pen.line(0,178,540,178,hex('#bcd1ce'),2);
        this.drawHomeIcon(pen,'trophy',39,217,35);
        label(root,String(trophies),91,204,19,'#ffe1a2');
        pen.rrFillStroke(67,227,218,20,5,hex('#102235'),hex('#7898ab'),1.3);
        if(progress>0)pen.rrFill(69,229,214*progress/PASS_STEP,16,4,hex('#cea35e'));
        label(root,tier===PASS_TIERS?'已满级':progress+'/'+PASS_STEP,176,237,13);
        label(root,'等级 '+tier+' / '+PASS_TIERS,217,204,15,'#c9dce2');
        pen.rrFillStroke(308,191,216,61,10,hex('#896b40'),hex('#e5bd75'),1.8);
        this.drawHomeIcon(pen,'medal',334,220,43);
        label(root,'高级通行证',426,211,17,'#ffe4a6');
        label(root,'暂未开放',426,233,13,'#f8e6c4');
        this.passActions.push({id:'premium',rect:{x:308,y:191,w:216,h:61}});

        // Two parallel tracks with distinct free and premium reward cards.
        const top=263,bottom=879;
        const window=mkNode('PassWindow',root,540,bottom-top);
        placeCenter(window,270,(top+bottom)/2);
        window.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
        const content=this.passContent=mkNode('PassRewards',window);
        const cards=new Pen(mkNode('PassTrack',content).addComponent(Graphics));
        const trackHeight=PASS_TIERS*148+58;
        cards.rectFill(0,top,270,trackHeight,hex('#304c68'));
        cards.rectFill(270,top,270,trackHeight,hex('#86683f'));
        cards.line(270,top,270,top+trackHeight,hex('#cfb16d'),2);
        cards.rrFill(16,top+10,214,30,8,hex('#233a52'));
        cards.rrFill(310,top+10,214,30,8,hex('#725635'));
        label(content,'免费奖励',123,top+25,17,'#d8e9eb');
        label(content,'高级奖励预览',417,top+25,17,'#ffe4ac');
        for(const t of PASS_REWARDS) {
            const y=top+52+(t.level-1)*148;
            const claimed=this.passBook.isClaimed(t.level),ready=this.passBook.isReady(t);
            // subtle repeating trophy motifs distinguish tracks without distracting from the amounts
            for(const x of [24,222,318,516]) {
                cards.poly([[x-12,y+30],[x+12,y+30],[x+8,y+44],[x+3,y+49],[x+3,y+56],[x-3,y+56],[x-3,y+49],[x-8,y+44]],hex('#ffffff',.055));
            }
            const rewardCard=(premium:boolean)=>{
                const reward=premium?t.premium:t.free,x=premium?358:57;
                const fill=premium?'#dfc08a':'#d0d9ce';
                cards.rrFill(x,y+4,126,115,10,hex('#162c3e',.8));
                cards.rrFillStroke(x,y,126,115,10,hex(fill),hex(!premium&&ready?'#ffe18a':ink),!premium&&ready?3:2);
                this.drawHomeIcon(cards,this.currencyIcon(reward.currency),x+63,y+36,50);
                label(content,String(reward.amount),x+63,y+74,20,'#253847');
                const status=premium?'未开放':claimed?'已领取':ready?'领取':'未解锁';
                cards.rrFill(x+5,y+88,116,22,5,hex(premium?'#917748':ready?'#b28a4a':claimed?'#557d72':'#82949b'));
                label(content,status,x+63,y+99,13,'#fff5e7');
                if(premium||(!ready&&!claimed)) {
                    cards.rrFillStroke(x+108,y-6,19,19,4,hex('#526674'),hex(ink),1.1);
                    cards.rrStroke(x+112,y-13,11,13,4,hex('#aebec5'),2);
                }
                this.passRows.push({id:premium?'premium':'claim:'+t.level,rect:{x,y,w:126,h:115}});
            };
            rewardCard(false);rewardCard(true);
            cards.poly([[270,y+9],[303,y+43],[270,y+77],[237,y+43]],hex('#23394e'),hex('#e8c478'),2.5);
            label(content,String(t.level),270,y+43,22,'#fff0cc');
            this.drawHomeIcon(cards,'trophy',250,y+99,23);
            label(content,String(t.trophies),286,y+99,15,'#fff0cc');
        }
        this.passMax=Math.max(0,top+trackHeight-bottom);
        this.passScroll=Math.max(0,Math.min(this.passMax,this.passScroll));
        this.positionPassList();

        pen.rectFill(0,880,540,80,hex('#203750'));
        pen.line(0,880,540,880,hex('#8aabbb'),2);
        pen.poly([[72,904],[61,916],[72,928],[65,935],[47,916],[65,897]],hex('#e4e8e0'));
        label(root,'返回',61,945,12,'#cbdde1');
        label(root,'每通过一波 +1 奖杯',309,923,17,'#d0e1e4');
        this.passActions.push({id:'back',rect:{x:0,y:880,w:118,h:80}});
        this.passNotice=mkNode('PassNotice',root);
        const toast=new Pen(mkNode('NoticeBackground',this.passNotice).addComponent(Graphics));
        toast.rrFillStroke(80,835,380,37,9,hex('#162c3f',.96),hex('#e0bc78'),1.4);
        label(this.passNotice,this.passMessage,270,853,16,'#ffe6b1');
        this.passNotice.active=this.passNoticeAge>0;
    }

    private positionPassList() {
        this.passContent?.setPosition(-X(270),-Y((263+879)/2)+this.passScroll,0);
    }

    private passActionAt(point:{x:number;y:number}):string|null {
        const fixed=this.passActions.find(a=>inRect(point,a.rect));
        if(fixed) return fixed.id;
        if(point.y<263||point.y>=879) return null;
        return this.passRows.find(a=>inRect({x:point.x,y:point.y+this.passScroll},a.rect))?.id??null;
    }

    private handlePassAction(id:string) {
        this.audio.play('ui_click',.2);
        if(id==='back') {
            this.pass.active=false;
            this.home.active=true;
            setText(this.homeGold,String(this.shopBook.save.wallet.gold));
            return;
        }
        if(this.passBook.refresh()) {
            this.saveMeta(this.meta);this.passScroll=0;this.renderPass();return;
        }
        if(id==='premium') {
            this.passMessage='高级通行证暂未开放';
        } else if(id.startsWith('claim:')) {
            const level=Number(id.slice(6)), reward=this.passBook.claim(level,this.shopBook.save.wallet);
            if(reward) {
                this.passMessage='获得 '+reward.amount+' '+CURRENCY_NAMES[reward.currency];
                this.saveMeta(this.meta);
                setText(this.homeGold,String(this.shopBook.save.wallet.gold));
                this.audio.play('reward',.4);
            } else this.passMessage=this.passBook.isClaimed(level)?'奖励已领取':'需要 '+(level*PASS_STEP)+' 奖杯';
        }
        this.passNoticeAge=2;
        this.renderPass();
    }

    // ---------- 幸运奖励及转盘 ----------
    private openActivity(mode:'lucky'|'wheel') {
        this.home.active=false;
        this.activity.active=true;
        this.activityMode=mode;
        this.activityScroll=0;
        this.activityNotice='';
        if(this.activityBook.refreshLucky()) this.saveMeta(this.meta);
        if(mode==='lucky') {
            const next=LUCKY_REWARDS.findIndex(r=>!this.activityBook.save.lucky.claimed.includes(r.threshold));
            this.activityScroll=Math.max(0,(next<0?LUCKY_REWARDS.length-1:next)-1)*145;
        }
        this.renderActivity();
    }

    private renderActivity() {
        const root=this.activity,mode=this.activityMode;
        if(this.activityContent)this.clearGuideLayer(this.activityContent);
        this.clearGuideLayer(root);
        this.activityContent=undefined;
        this.activityClock=undefined;
        this.wheelDisc=undefined;
        this.activityActions=[];
        this.activityRows=[];
        const p=new Pen(mkNode('ActivityChrome',root).addComponent(Graphics));
        const text=(parent:Node,str:string,x:number,y:number,size:number,color='#f8efe0',width?:number)=>{
            const l=mkLabel('ActivityText',parent,str,{size,color,w:width,wrap:!!width,lh:Math.round(size*1.25)});
            placeCenter(l.node,x,y);return l;
        };
        const button=(id:string,label:string,x:number,y:number,w:number,h:number,enabled=true)=>{
            p.rrFillStroke(x,y,w,h,11,hex(enabled?'#8b6ca7':'#526775'),hex(enabled?'#dfc299':'#7b92a0'),1.7);
            text(root,label,x+w/2,y+h/2,enabled?22:17,enabled?'#fff1ce':'#c8d5da');
            this.activityActions.push({id,rect:{x,y,w,h}});
        };
        const header=(title:string,color:string)=>{
            p.poly([[62,62],[478,62],[461,91],[478,120],[62,120],[79,91]],hex(color),hex('#203547'),2);
            text(root,title,270,91,31,'#fff0d8');
        };
        const footer=()=>{
            p.rectFill(0,880,540,80,hex('#20374c'));
            p.line(0,880,540,880,hex('#88adbc'),2);
            p.poly([[72,904],[61,916],[72,928],[65,935],[47,916],[65,897]],hex('#e4e8e0'));
            text(root,'返回',61,945,12,'#d0e0df');
            this.activityActions.push({id:'back',rect:{x:0,y:880,w:118,h:80}});
        };
        if(mode==='lucky') {
            const lucky=this.activityBook.save.lucky;
            p.rectFill(0,0,540,960,hex('#437b8c'));
            p.rectFill(0,0,540,314,hex('#74aeb8'));
            p.poly([[0,259],[91,174],[183,249],[291,164],[420,245],[540,193],[540,367],[0,367]],hex('#598e8b'));
            p.poly([[0,324],[94,287],[205,318],[320,277],[440,320],[540,289],[540,430],[0,430]],hex('#557f6a'));
            p.rectFill(0,379,540,256,hex('#4a9bae'));
            p.poly([[0,635],[79,616],[180,642],[300,608],[431,635],[540,614],[540,880],[0,880]],hex('#365d6f'));
            for(let i=0;i<17;i++) {
                const x=i*35+8,y=403+(i%3)*7;
                p.poly([[x-4,y+27],[x-11,y-21],[x+3,y+6],[x+8,y-31],[x+13,y+25]],hex('#376e69'),hex('#305869'),1);
            }
            header('幸运奖励','#3d826e');
            p.rrFillStroke(156,139,228,31,8,hex('#254d60'),hex('#93b5b9'),1);
            this.activityClock=text(root,'',270,154,15,'#eff1d9');
            button('luckyRules','规则',419,65,52,48);
            const win=mkNode('LuckyWindow',root,540,339);
            placeCenter(win,270,469.5);
            win.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
            const content=this.activityContent=mkNode('LuckyMilestones',win);
            const cards=new Pen(mkNode('LuckyTrack',content).addComponent(Graphics));
            for(const [i,r] of LUCKY_REWARDS.entries()) {
                const x=75+i*145,claimed=lucky.claimed.includes(r.threshold),ready=this.activityBook.claimable('lucky',r.threshold);
                cards.rrFill(x-48,337,96,104,10,hex('#24495a',.55));
                cards.rrFillStroke(x-48,331,96,104,10,hex(claimed?'#8ba39d':'#d1bc91'),hex(ready?'#f8dd8f':'#1f4356'),ready?3:2);
                this.drawHomeIcon(cards,this.currencyIcon(r.currency),x,367,49);
                text(content,String(r.amount),x,407,20,'#2b4046');
                if(claimed||ready)text(content,claimed?'已领取':'可领取',x,429,12,claimed?'#264e45':'#7e4b26');
                cards.ellipseFill(x,522,31,13,hex('#285d67'));
                cards.ellipseFill(x,518,30,12,hex('#82b37e'));
                if(ready)cards.ellipseStroke(x,518,35,15,hex('#ffe2a0'),2.5);
                this.drawHomeIcon(cards,'clover',x-35,563,24);
                text(content,String(r.threshold),x+12,563,18,'#eff3e5');
                this.activityRows.push({id:'lucky:'+r.threshold,rect:{x:x-52,y:327,w:104,h:249}});
            }
            this.activityMax=Math.max(0,LUCKY_REWARDS.length*145-540+10);
            this.activityScroll=Math.max(0,Math.min(this.activityMax,this.activityScroll));
            this.positionActivityList();
            p.rrFillStroke(151,694,238,58,13,hex('#1e4051'),hex('#a5c69a'),2);
            this.drawHomeIcon(p,'clover',178,723,38);
            text(root,String(lucky.points)+' / '+LUCKY_MAX,291,722,22,'#bce7af');
            button('claimLucky','一键领取',162,775,216,73,LUCKY_REWARDS.some(r=>this.activityBook.claimable('lucky',r.threshold)));
            this.updateLuckyClock();
        } else {
            p.rectFill(0,0,540,960,hex('#292b46'));
            for(let i=0;i<32;i++){
                const x=(i*117+19)%540,y=(i*173+35)%880;
                p.circleStroke(x,y,13+i%4*4,hex('#a7adc5',.055),5);
            }
            header('幸运转盘','#69527d');
            button('wheelRewards','奖励',403,70,69,40);
            const wheel=this.activityBook.save.wheel;
            const stage=Math.min(30,Math.floor(wheel.points/100)),progress=stage===30?100:wheel.points%100;
            p.rrFillStroke(23,146,494,76,11,hex('#3b3d55'),hex('#b69c6c'),1.6);
            text(root,'奖励阶段 '+stage+'/30',122,166,16,'#f5d6a2');
            text(root,'累计奖励点 '+wheel.points,387,166,16,'#cfe1e7');
            p.rrFillStroke(64,189,412,20,5,hex('#1c2338'),hex('#b29b73'),1.2);
            if(progress>0)p.rrFill(66,191,408*progress/100,16,4,hex('#d8ad6b'));
            text(root,stage===30?'全部阶段已达成':progress+'/100',270,199,14);
            p.rrFill(174,619,192,62,13,hex('#1d293f'));
            p.rrFillStroke(132,670,276,24,7,hex('#425267'),hex('#202c40'),2);
            p.circleFill(270,452,180,hex('#1b243c'));
            p.circleStroke(270,452,175,hex('#b47869'),13);
            p.circleStroke(270,452,165,hex('#d4a97c'),4);
            const disc=this.wheelDisc=mkNode('WheelDisc',root);
            placeCenter(disc,270,452);
            const g=disc.addComponent(Graphics);
            const hues=['#d2c8b0','#a9c6bf','#d9b77a','#c7b3d4','#c6cc98','#e9ba80'];
            for(const [i,slice] of WHEEL_SLICES.entries()) {
                const angle=i*Math.PI/3,from=angle-Math.PI/6,to=angle+Math.PI/6;
                g.fillColor=hex(hues[i]);g.moveTo(0,0);
                for(let j=0;j<=24;j++){const a=from+(to-from)*j/24;g.lineTo(Math.sin(a)*153,Math.cos(a)*153);}
                g.close();g.fill();
                g.strokeColor=hex('#354056');g.lineWidth=2;g.moveTo(0,0);g.lineTo(Math.sin(from)*153,Math.cos(from)*153);g.stroke();
                const lbl=mkLabel('WheelValue',disc,String(slice.points),{size:24,color:'#25354a'});
                lbl.node.setPosition(Math.sin(angle)*111,Math.cos(angle)*111,0);
                lbl.node.angle=-i*60;
            }
            g.fillColor=hex('#303f55');g.circle(0,0,53);g.fill();g.strokeColor=hex('#d4aa7a');g.lineWidth=4;g.circle(0,0,53);g.stroke();
            const center=new Pen(mkNode('Center',disc).addComponent(Graphics));
            this.drawHomeIcon(center,'wheel',270,480,64);
            disc.angle=this.wheelAngle;
            const pointer=new Pen(mkNode('WheelPointer',root).addComponent(Graphics));
            pointer.poly([[250,264],[290,264],[282,286],[270,311],[258,286]],hex('#cb6869'),hex('#242c42'),2.4);
            pointer.circleFill(270,274,6,hex('#f0bc83'));
            p.rrFillStroke(153,704,234,42,9,hex('#514565'),hex('#b893a6'),1.6);
            this.drawHomeIcon(p,'wheel',176,725,31);
            text(root,'持有 '+wheel.tokens,285,725,20,'#ffe1a8');
            button('multMinus','−',146,764,47,42);
            text(root,'转动 '+this.wheelMultiplier+' 次',270,785,18);
            button('multPlus','+',347,764,47,42);
            button('spin','转动！  '+(WHEEL_COST*this.wheelMultiplier),157,824,226,48,wheel.tokens>=WHEEL_COST*this.wheelMultiplier);

            if(mode==='wheelRewards') {
                const overlay=new Pen(mkNode('WheelRewardShade',root).addComponent(Graphics));
                overlay.rectFill(0,0,540,960,hex('#0b1425',.84));
                overlay.rrFillStroke(39,124,462,700,18,hex('#263c53'),hex('#c8aa7d'),2.4);
                overlay.rrFill(51,136,438,53,10,hex('#42566e'));
                const close='关闭';
                text(root,'阶段奖励',270,161,25,'#ffe4b1');
                text(root,close,453,162,14,'#d5e5e9');
                this.activityActions=[{id:'closeWheelRewards',rect:{x:417,y:135,w:72,h:51}}];
                const win=mkNode('WheelRewardWindow',root,432,570);
                placeCenter(win,270,485);
                win.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
                const content=this.activityContent=mkNode('WheelRewardList',win);
                const cards=new Pen(mkNode('WheelRewardCards',content).addComponent(Graphics));
                for(const [index,r] of WHEEL_REWARDS.entries()) {
                    const y=204+index*104,claimed=wheel.claimed.includes(r.threshold),ready=this.activityBook.claimable('wheel',r.threshold);
                    cards.rrFillStroke(58,y,424,94,10,hex(claimed?'#354f5a':'#405a70'),hex(ready?'#f6d292':'#5d7688'),1.5);
                    text(content,String(r.threshold),113,y+46,22,'#ffe1a0');
                    this.drawHomeIcon(cards,this.currencyIcon(r.currency),226,y+46,49);
                    text(content,String(r.amount),294,y+46,19);
                    cards.rrFill(355,y+26,113,42,8,hex(ready?'#b58c50':'#2d4257'));
                    text(content,claimed?'已领取':ready?'领取':'未解锁',411,y+47,15,ready?'#fff0c9':'#bccdd3');
                    this.activityRows.push({id:'wheelReward:'+r.threshold,rect:{x:58,y,w:424,h:94}});
                }
                this.activityMax=Math.max(0,WHEEL_REWARDS.length*104-570);
                this.activityScroll=Math.min(this.activityScroll,this.activityMax);
                this.positionActivityList();
            }
        }
        if(mode!=='wheelRewards')footer();
        if(this.activityNotice) {
            const notice=new Pen(mkNode('ActivityNotice',root).addComponent(Graphics));
            const y=mode==='wheelRewards'?789:647;
            notice.rrFillStroke(66,y,408,32,8,hex('#142b40',.95),hex('#aabebb'),1.2);
            text(root,this.activityNotice,270,y+16,15,'#ffe8b1');
        }
    }

    private updateLuckyClock() {
        if(!this.activityClock)return;
        const minutes=Math.ceil(this.activityBook.luckyRemaining()/60000);
        setText(this.activityClock,'刷新剩余 '+Math.floor(minutes/60)+'小时 '+minutes%60+'分钟');
    }

    private positionActivityList() {
        if(this.activityMode==='lucky')this.activityContent?.setPosition(-X(270)-this.activityScroll,-Y(469.5),0);
        else this.activityContent?.setPosition(-X(270),-Y(485)+this.activityScroll,0);
    }

    private activityActionAt(point:{x:number;y:number}):string|null {
        if(this.wheelAnimation)return null;
        const fixed=this.activityActions.find(a=>inRect(point,a.rect));
        if(fixed)return fixed.id;
        if(this.activityMode==='lucky'&&point.y>=300&&point.y<640)
            return this.activityRows.find(a=>inRect({x:point.x+this.activityScroll,y:point.y},a.rect))?.id??null;
        if(this.activityMode==='wheelRewards'&&point.y>=200&&point.y<770)
            return this.activityRows.find(a=>inRect({x:point.x,y:point.y+this.activityScroll},a.rect))?.id??null;
        return null;
    }

    private handleActivityAction(id:string) {
        if(this.wheelAnimation)return;
        this.audio.play('ui_click',.2);
        if(id==='back') {
            this.activity.active=false;this.home.active=true;
            setText(this.homeGold,String(this.shopBook.save.wallet.gold));return;
        }
        if(id==='luckyRules')this.activityNotice='召唤品质对应点数：2 / 8 / 25 / 333';
        else if(id==='multMinus'||id==='multPlus') {
            this.wheelMultiplier=id==='multPlus'?10:1;this.activityNotice='';
        } else if(id==='wheelRewards') {
            this.activityMode='wheelRewards';
            const next=WHEEL_REWARDS.findIndex(r=>!this.activityBook.save.wheel.claimed.includes(r.threshold));
            this.activityScroll=Math.max(0,next-1)*104;this.activityNotice='';
        } else if(id==='closeWheelRewards') {
            this.activityMode='wheel';this.activityScroll=0;this.activityNotice='';
        } else if(id==='spin') {
            const result=this.activityBook.spin(this.wheelMultiplier);
            if(!result)this.activityNotice='转盘点数不足';
            else {
                this.saveMeta(this.meta);
                const target=result.indices[result.indices.length-1]*60;
                const remainder=(target-this.wheelAngle%360+360)%360;
                this.wheelAnimation={start:this.wheelAngle,end:this.wheelAngle+1440+remainder,elapsed:0,points:result.points};
                this.audio.play('summon',.35);
                return;
            }
        } else {
            const type=id==='claimLucky'||id.startsWith('lucky:')?'lucky':'wheel';
            if(type==='lucky'&&this.activityBook.refreshLucky()) {this.saveMeta(this.meta);this.activityScroll=0;this.renderActivity();return;}
            const threshold=id==='claimLucky'?undefined:Number(id.slice(id.indexOf(':')+1));
            const rewards=this.activityBook.claim(type,this.shopBook.save.wallet,threshold);
            if(rewards.length) {
                this.saveMeta(this.meta);this.audio.play('reward',.4);
                setText(this.homeGold,String(this.shopBook.save.wallet.gold));
                this.activityNotice=rewards.length===1?'获得 '+rewards[0].amount+' '+CURRENCY_NAMES[rewards[0].currency]:'已领取 '+rewards.length+' 项奖励';
            } else this.activityNotice='暂无可领取的奖励';
        }
        this.renderActivity();
    }

    private updateActivity(dt:number) {
        this.activityTick-=dt;
        if(this.activityTick<=0) {
            this.activityTick=1;
            if(this.activityBook.refreshLucky()) {
                this.saveMeta(this.meta);
                if(this.activityMode==='lucky'){this.activityScroll=0;this.activityNotice='';this.renderActivity();}
            } else if(this.activityMode==='lucky')this.updateLuckyClock();
        }
        if(this.wheelAnimation) {
            const spin=this.wheelAnimation;
            spin.elapsed+=dt;
            const t=Math.min(1,spin.elapsed/2.6);
            this.wheelAngle=spin.start+(spin.end-spin.start)*(1-Math.pow(1-t,3));
            if(this.wheelDisc)this.wheelDisc.angle=this.wheelAngle;
            if(t>=1) {
                this.wheelAngle=spin.end%360;this.wheelAnimation=undefined;
                this.activityNotice='获得 '+spin.points+' 奖励点数';
                this.audio.play('reward',.45);this.renderActivity();
            }
        }
    }

    // ---------- 宝物 ----------
    private openRelics() {
        this.home.active=false;
        this.relicPage.active=true;
        this.relicScroll=0;this.relicSelected=undefined;
        this.relicModal='none';this.relicNotice='';
        this.renderRelics();
    }

    private renderRelics() {
        const root=this.relicPage;
        if(this.relicContent)this.clearGuideLayer(this.relicContent);
        this.clearGuideLayer(root);
        this.relicRows=[];this.relicActions=[];
        const p=new Pen(mkNode('RelicChrome',root).addComponent(Graphics));
        const wallet=this.shopBook.save.wallet;
        const text=(parent:Node,str:string,x:number,y:number,size:number,color='#f6efe2',width?:number)=>{
            const label=mkLabel('RelicText',parent,str,{size,color,w:width,wrap:!!width,lh:Math.round(size*1.25)});
            placeCenter(label.node,x,y);return label;
        };
        const action=(id:string,x:number,y:number,w:number,h:number)=>this.relicActions.push({id,rect:{x,y,w,h}});
        const button=(pen:Pen,id:string,caption:string,x:number,y:number,w:number,h:number,active=true)=>{
            pen.rrFillStroke(x,y,w,h,10,hex(active?'#b38c50':'#415669'),hex(active?'#e7c387':'#748c9d'),1.7);
            text(root,caption,x+w/2,y+h/2,18,active?'#fff2ce':'#ccdce2');
            action(id,x,y,w,h);
        };
        p.rectFill(0,0,540,960,hex('#263749'));
        p.rectFill(0,0,540,195,hex('#4d5e72'));
        p.poly([[0,0],[160,0],[95,195],[0,195]],hex('#5a7283'));
        p.poly([[540,0],[380,0],[448,195],[540,195]],hex('#364b63'));
        p.rrFillStroke(230,15,140,42,10,hex('#1a3348'),hex('#91a9b6'),1.4);
        this.drawHomeIcon(p,'coin',247,36,27);
        text(root,String(wallet.gold),314,36,19);
        p.rrFillStroke(379,15,145,42,10,hex('#1a3348'),hex('#91a9b6'),1.4);
        this.drawHomeIcon(p,'key',397,36,28);
        text(root,String(wallet.key),457,36,19);
        this.drawRelicIcon(p,'shield',79,130,70);
        this.drawRelicIcon(p,'orb',140,151,52);
        this.drawRelicIcon(p,'hammer',420,131,64);
        this.drawHomeIcon(p,'chest',476,150,57);
        this.addGuidePortrait(root,'h_goldfang',270,121,115);
        p.poly([[153,163],[387,163],[374,181],[387,198],[153,198],[166,181]],hex('#1c344b'),hex('#cfb278'),1.5);
        text(root,'宝物收藏',270,181,23,'#fce2ad');

        const top=204,bottom=790;
        const win=mkNode('RelicWindow',root,522,bottom-top);
        placeCenter(win,270,(top+bottom)/2);
        win.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
        const content=this.relicContent=mkNode('RelicList',win);
        const cards=new Pen(mkNode('RelicCards',content).addComponent(Graphics));
        const unlocked=RELICS.filter(r=>this.relicBook.level(r.id)>0).length;
        text(content,'已激活 '+unlocked+' / '+RELICS.length,270,222,15,'#bdd2d9');
        for(const [i,r] of RELICS.entries()) {
            const x=14+i%4*130,y=244+Math.floor(i/4)*166,w=122,h=145;
            const cost=this.relicBook.cost(r.id);
            const max=cost.level>=r.max,ready=!max&&cost.owned>=cost.fragments;
            cards.rrFill(x,y+4,w,h,10,hex('#15283b'));
            cards.rrFillStroke(x,y,w,h,10,hex(cost.level?'#677b83':'#384c60'),hex(ready?'#e6ba70':'#91a2ac'),ready?2.5:1.5);
            cards.rrFill(x+5,y+5,w-10,73,8,hex(cost.level?'#7f958f':'#4f6174'));
            this.drawRelicIcon(cards,r.icon,x+w/2,y+41,59);
            text(content,cost.level?'Lv.'+cost.level:'未激活',x+w/2,y+88,15,cost.level?'#ffdfab':'#d2e1e5');
            cards.rrFillStroke(x+9,y+107,w-18,22,4,hex('#223542'),hex('#182b3e'),1.5);
            if(cost.owned>0||max)cards.rrFill(x+11,y+109,(w-22)*(max?1:Math.min(1,cost.owned/cost.fragments)),18,3,hex('#69aa8a'));
            text(content,max?'满级':cost.owned+'/'+cost.fragments,x+w/2,y+118,13);
            text(content,r.name,x+w/2,y+155,13,'#dce8e9');
            this.relicRows.push({id:'select:'+i,rect:{x,y,w,h:166}});
        }
        this.relicMax=Math.max(0,244+Math.ceil(RELICS.length/4)*166-bottom);
        this.relicScroll=Math.max(0,Math.min(this.relicMax,this.relicScroll));
        this.positionRelicList();

        p.rectFill(0,798,540,162,hex('#20364c'));
        p.line(0,798,540,798,hex('#91b0be'),2);
        button(p,'draw','使用钥匙抽取',135,808,270,50,wallet.key>0);
        this.drawHomeIcon(p,'key',158,834,31);
        text(root,'1',389,834,18,'#fff2d1');
        button(p,'rates','概率',425,813,95,41,true);
        if(this.relicNotice&&this.relicModal==='none')text(root,this.relicNotice,270,874,14,'#ffe2a9');
        p.poly([[72,904],[61,916],[72,928],[65,935],[47,916],[65,897]],hex('#e4e8e0'));
        text(root,'返回',61,945,12,'#d4e2e5');
        text(root,'宝物',270,927,20,'#ffe4b0');
        action('back',0,880,118,80);

        if(this.relicModal!=='none') {
            // Modal actions replace every underlying hit target.
            this.relicActions=[];
            const overlay=new Pen(mkNode('RelicModal',root).addComponent(Graphics));
            overlay.rectFill(0,0,540,960,hex('#101b2c',.88));
            overlay.rrFillStroke(53,190,434,573,20,hex('#334a61'),hex('#d2b17a'),2.5);
            overlay.rrFill(66,206,408,88,13,hex('#425c73'));
            button(overlay,'close','×',438,201,36,36);
            if(this.relicModal==='rates') {
                text(root,'宝物抽取概率',270,248,26,'#ffe2ad');
                text(root,'共有 21 件宝物\n每把钥匙随机获得 1 个宝物碎片\n每件宝物概率相同（约 4.76%）',270,425,19,'#e1e9e9',360);
                button(overlay,'close','确认',158,648,224,58);
            } else {
                const index=this.relicSelected??0,r=RELICS[index],cost=this.relicBook.cost(r.id),max=cost.level>=r.max;
                this.drawRelicIcon(overlay,r.icon,270,241,82);
                text(root,this.relicModal==='result'?'获得 '+r.name+'碎片 ×1':r.name,270,328,27,'#ffe6b7');
                text(root,cost.level?'Lv.'+cost.level+' / '+r.max:'未激活',270,369,20,'#e1ebed');
                overlay.rrFillStroke(114,393,312,27,6,hex('#182e41'),hex('#93a8ad'),1.4);
                if(cost.owned>0||max)overlay.rrFill(117,396,306*(max?1:Math.min(cost.owned/cost.fragments,1)),21,4,hex('#6eb195'));
                text(root,max?'满级':cost.owned+' / '+cost.fragments,270,406,15);
                overlay.rrFill(75,444,390,123,12,hex('#253b50'));
                text(root,'当前效果',270,463,14,'#aac2ce');
                text(root,r.description+' '+this.relicBook.valueText(r),270,492,21,'#e7e8dc');
                if(!max)text(root,'下一级 '+this.relicBook.valueText(r,cost.level+1),270,536,19,'#a9ddbb');
                if(this.relicModal==='result') {
                    button(overlay,'detail','查看宝物',81,632,177,58);
                    button(overlay,'close','确认',282,632,177,58);
                } else {
                    const can=!max&&cost.owned>=cost.fragments&&wallet.gold>=cost.gold;
                    text(root,max?'已达到最高等级':'消耗碎片 '+cost.fragments+'  ·  金币 '+cost.gold,270,607,16,'#d8e2e5');
                    button(overlay,'upgrade',max?'已满级':cost.level?'升级宝物':'激活宝物',153,642,234,63,can);
                    button(overlay,'previous','‹',15,464,36,48);
                    button(overlay,'next','›',489,464,36,48);
                }
                if(this.relicNotice)text(root,this.relicNotice,270,731,15,'#ffe3a8');
            }
        }
    }

    private positionRelicList() {
        this.relicContent?.setPosition(-X(270),-Y((204+790)/2)+this.relicScroll,0);
    }

    private relicActionAt(point:{x:number;y:number}) {
        const fixed=this.relicActions.find(a=>inRect(point,a.rect));
        if(fixed)return fixed.id;
        if(this.relicModal!=='none'||point.y<204||point.y>=790)return null;
        return this.relicRows.find(a=>inRect({x:point.x,y:point.y+this.relicScroll},a.rect))?.id??null;
    }

    private handleRelicAction(id:string) {
        this.audio.play('ui_click',.2);
        this.relicNotice='';
        if(id==='back') {
            this.relicPage.active=false;this.home.active=true;
            setText(this.homeGold,String(this.shopBook.save.wallet.gold));return;
        }
        if(id==='close')this.relicModal='none';
        else if(id==='rates')this.relicModal='rates';
        else if(id==='draw') {
            const reward=this.relicBook.draw();
            if(!reward)this.relicNotice='钥匙不足，可前往每日商店补充';
            else {
                this.relicSelected=RELICS.indexOf(reward);this.relicModal='result';this.saveMeta(this.meta);
                this.audio.play('reward',.4);
            }
        } else if(id.startsWith('select:')) {
            this.relicSelected=Number(id.slice(7));this.relicModal='detail';
        } else if(id==='detail')this.relicModal='detail';
        else if(id==='previous'||id==='next')this.relicSelected=((this.relicSelected??0)+(id==='next'?1:RELICS.length-1))%RELICS.length;
        else if(id==='upgrade') {
            const result=this.relicBook.upgrade(RELICS[this.relicSelected??0].id);
            this.relicNotice=result.message;
            if(result.ok) {
                this.saveMeta(this.meta);setText(this.homeGold,String(this.shopBook.save.wallet.gold));this.audio.play('reward',.4);
            }
        }
        this.renderRelics();
    }

    private drawRelicIcon(p:Pen,kind:string,x:number,y:number,size:number) {
        if(['target','scroll','medal','hourglass','gate','coin','gem'].includes(kind)) {
            this.drawHomeIcon(p,kind,x,y,size);return;
        }
        const k=size/48,ink=hex('#1c3042'),steel=hex('#9bb4c0'),gold=hex('#dcb779'),wood=hex('#926b4b'),blue=hex('#70b7d4');
        const poly=(pts:number[][],color:Color)=>p.poly(pts.map(([a,b])=>[x+a*k,y+b*k]),color,ink,2*k);
        const box=(a:number,b:number,w:number,h:number,r:number,color:Color)=>p.rrFillStroke(x+a*k,y+b*k,w*k,h*k,r*k,color,ink,2*k);
        const dot=(a:number,b:number,r:number,color:Color)=>{p.circleFill(x+a*k,y+b*k,r*k,color);p.circleStroke(x+a*k,y+b*k,r*k,ink,1.4*k);};
        const line=(a:number,b:number,c:number,d:number,color:Color,w=2)=>p.line(x+a*k,y+b*k,x+c*k,y+d*k,color,w*k);
        switch(kind) {
            case 'sword':case 'dagger':
                poly([[-7,8],[5,-17],[18,-23],[15,-8],[0,13]],steel);
                poly([[-7,8],[5,-17],[10,-19],[1,7]],hex('#e2e9e8'));
                poly([[-17,8],[-4,15],[5,7],[8,12],[-3,24],[-9,16],[-20,13]],gold);
                if(kind==='dagger')dot(10,-8,4,hex('#c57077'));break;
            case 'boot':
                poly([[-10,-20],[9,-20],[7,1],[20,7],[21,17],[-15,18],[-20,9],[-10,2]],hex('#729b91'));
                poly([[-19,10],[21,10],[21,19],[-17,19]],steel);line(-11,-6,5,-7,gold,3);line(-11,0,5,-1,gold,3);break;
            case 'fist':
                poly([[-17,-4],[-16,-17],[-8,-21],[-2,-16],[4,-19],[11,-15],[17,-16],[21,-6],[15,12],[7,20],[-12,17]],hex('#ad8059'));
                box(-14,-6,26,12,4,steel);line(-3,-17,-2,-7,ink);line(6,-16,6,-7,ink);break;
            case 'staff':
                poly([[-16,21],[-20,16],[12,-16],[17,-12]],wood);dot(14,-15,10,blue);dot(11,-18,4,hex('#d3f0f6'));break;
            case 'dice':
                poly([[-18,-11],[0,-22],[19,-10],[19,12],[0,22],[-18,11]],hex('#ae8dc3'));
                poly([[-18,-11],[0,-22],[19,-10],[0,1]],hex('#d0b4df'));
                for(const [a,b] of [[0,-10],[-10,3],[10,5],[3,14]])dot(a,b,2.4,hex('#f5e9d4'));break;
            case 'axe':
                poly([[-17,22],[-22,17],[13,-18],[18,-13]],wood);
                poly([[-9,-16],[1,-22],[13,-20],[22,-13],[23,-4],[18,7],[7,13],[8,2],[-1,-6]],steel);
                line(13,-19,21,-11,hex('#dce9ed'),3);line(21,-11,22,-4,hex('#dce9ed'),3);break;
            case 'shield':
                poly([[-20,-17],[0,-23],[20,-17],[17,8],[0,23],[-17,8]],steel);
                poly([[-14,-12],[0,-17],[14,-12],[11,6],[0,16],[-11,6]],hex('#688d9b'));dot(0,0,5,gold);break;
            case 'orb':
                dot(0,-4,19,hex('#7569aa'));dot(-5,-10,12,blue);dot(-9,-13,4,hex('#e2f2ff'));box(-16,15,32,8,4,gold);break;
            case 'purse':
                poly([[-8,-20],[8,-20],[7,-8],[19,6],[17,18],[-17,18],[-20,6],[-7,-8]],wood);
                box(-11,-11,22,6,3,gold);dot(0,7,8,gold);line(0,2,0,12,wood,2);break;
            case 'horn':
                poly([[-21,-2],[-14,-9],[-7,-4],[15,-20],[22,17],[1,9],[-15,11]],gold);
                poly([[14,-20],[22,17],[13,13],[7,-16]],steel);box(-23,-3,12,11,3,wood);break;
            case 'hammer':
                poly([[-17,22],[-22,17],[10,-15],[15,-10]],wood);
                poly([[-6,-18],[2,-24],[22,-8],[15,4],[-9,-12]],steel);
                line(0,-20,17,-7,hex('#e0e7e8'),3);break;
            case 'compass':
                dot(0,0,20,gold);dot(0,0,15,hex('#42687c'));
                poly([[0,-15],[7,6],[0,2],[-7,-6]],hex('#e47c72'));
                poly([[0,15],[-7,-6],[0,-2],[7,6]],steel);break;
            case 'flag':
                box(-14,-22,5,44,2,wood);
                poly([[-9,-20],[20,-15],[10,-2],[20,13],[-9,9]],hex('#c66d72'));
                poly([[2,-12],[9,-3],[2,5],[-5,-3]],gold);break;
            default:this.drawHomeIcon(p,'star',x,y,size);
        }
    }

    // ---------- 局外小兵图鉴 ----------
    private guideText(parent: Node, text: string, x: number, y: number, size: number, color = '#f5ecdb', width?: number) {
        const label = mkLabel('GuideText', parent, text, {
            size, color, w: width, wrap: width !== undefined, lh: Math.round(size * 1.24),
            align: width === undefined ? Label.HorizontalAlign.CENTER : Label.HorizontalAlign.LEFT,
        });
        placeCenter(label.node, width === undefined ? x : x + width / 2, y);
    }

    private guideButton(parent: Node, p: Pen, actions: MenuAction[], id: string, text: string, rect: Rect,
        selected = false, enabled = true) {
        const { x, y, w, h } = rect;
        p.rrFillStroke(x, y, w, h, 9, hex(selected ? '#d5b680' : '#20363e'),
            hex(selected ? '#f3d9a9' : '#426069'), 1.5);
        this.guideText(parent, text, x + w / 2, y + h / 2, 18, selected ? '#1a282a' : enabled ? '#e8e6d9' : '#637c80');
        if (enabled) actions.push({ id, rect });
    }

    private addGuidePortrait(parent: Node, id: string, x: number, y: number, size: number) {
        const node = mkNode('Portrait_' + id, parent, size, size);
        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.trim = false;
        placeCenter(node, x, y);
        const portrait = { sprite, id, size };
        this.guidePortraits.push(portrait);
        this.setGuidePortrait(portrait);
    }

    private setGuidePortrait({ sprite, id, size }: GuidePortrait) {
        const frame = this.frames[id];
        if (!frame) return;
        sprite.spriteFrame = frame;
        const fit = size / Math.max(frame.originalSize.width, frame.originalSize.height);
        ui(sprite.node).setContentSize(frame.originalSize.width * fit, frame.originalSize.height * fit);
    }

    private clearGuideLayer(layer: Node) {
        this.guidePortraits = this.guidePortraits.filter(portrait => portrait.sprite.node.parent !== layer);
        for (const child of layer.children.slice()) {
            child.removeFromParent();
            child.destroy();
        }
    }

    private buildMinionGuide() {
        const guide = this.guide = mkNode('MinionGuide', this.hud);
        const p = new Pen(guide.addComponent(Graphics));
        p.rectFill(0, 0, L.W, L.H, hex('#101d25'));
        p.rectFill(0, 0, L.W, 91, hex('#1b2c34'));
        p.line(24, 87, 516, 87, hex('#59757b'), 1.4);
        this.guideText(guide, '兵种', 270, 28, 26);
        p.rectFill(0, 898, L.W, 62, hex('#1b2c34'));
        p.line(22, 898, 518, 898, hex('#59757b'), 1.4);
        this.guideRoster = mkNode('GuideRoster', guide);
        this.guideSpotlight = mkNode('GuideSpotlight', guide);
        this.guideDetail = mkNode('GuideDetail', guide);
        this.guideDetail.active = false;
        this.renderGuideRoster();
        this.renderGuideSpotlight();
        guide.active = false;
    }

    private renderGuideRoster() {
        const layer = this.guideRoster;
        this.clearGuideLayer(layer);
        this.guideListActions.length = 0;
        const p = new Pen(mkNode('RosterSurface', layer).addComponent(Graphics));
        const isHero = this.guideGroup === 'heroes';
        this.guideButton(layer, p, this.guideListActions, 'minions', '小兵', { x: 22, y: 53, w: 241, h: 34 }, !isHero);
        this.guideButton(layer, p, this.guideListActions, 'heroes', '传奇英雄', { x: 277, y: 53, w: 241, h: 34 }, isHero);
        this.guideButton(layer, p, this.guideListActions, 'back', '‹  返回', { x: 22, y: 907, w: 105, h: 39 });
        const defs = isHero ? C.heroes : MINION_GUIDE.map(entry => R.MINION[entry.id]);
        for (const [i, def] of defs.entries()) {
            const accent = QUALITY_COLOR[def.quality];
            const row = Math.floor(i / 3), col = i % 3;
            const rect = { x: 22 + col * 170, y: 374 + row * 135, w: 156, h: isHero ? 116 : 105 };
            if (col === 0 && (!isHero || row === 0)) {
                this.guideText(layer, C.qualityNames[def.quality], 24, rect.y - 15, 17, accent, 68);
                p.line(90, rect.y - 15, 516, rect.y - 15, hex(accent, 0.35), 1);
            }
            p.rrFill(rect.x, rect.y + 4, rect.w, rect.h, 12, hex('#0a141a'));
            p.rrFillStroke(rect.x, rect.y, rect.w, rect.h, 12, hex('#1a303a'), hex(accent, 0.52), 1.2);
            p.rrFill(rect.x + 2, rect.y + 2, rect.w - 4, 73, 10, hex(accent, isHero ? 0.12 : 0.065));
            p.ellipseFill(rect.x + 78, rect.y + (68), 24, 4.5, hex('#0b171c', 0.6));
            this.addGuidePortrait(layer, def.id, rect.x + 78, rect.y + (38), 64);
            this.guideText(layer, def.name, rect.x + 78, rect.y + (87), isHero ? 22 : 18);
            if (isHero) this.guideText(layer, def.title, rect.x + 78, rect.y + 106, 12, '#e5bc96');
            this.guideText(layer,'Lv.'+this.recruitBook.level(def.id,isHero),rect.x+26,rect.y+14,11,'#dce8e7');
            this.guideListActions.push({ id: 'unit:' + i, rect });
        }
    }

    private renderGuideSpotlight() {
        const layer = this.guideSpotlight;
        this.clearGuideLayer(layer);
        const isHero = this.guideGroup === 'heroes';
        const entry = MINION_GUIDE[this.guideIndex];
        const def = isHero ? C.heroes[this.guideIndex] : R.MINION[entry.id];
        const accent = QUALITY_COLOR[def.quality];
        const p = new Pen(mkNode('SpotlightSurface', layer).addComponent(Graphics));
        p.rrFillStroke(22, 107, 496, 215, 17, hex(isHero ? '#302834' : '#25414b'), hex(isHero ? '#9d6954' : '#496c73'), 1.6);
        p.poly([[257, 109], [499, 109], [516, 129], [516, 300], [301, 319], [342, 247]], hex(isHero ? '#493638' : '#304f58'));
        p.circleStroke(389, 210, 74, hex(accent, 0.28), 1.2);
        p.circleStroke(389, 210, 62, hex(accent, 0.16), 1);
        p.ellipseFill(389, 274, 57, 13, hex('#122934'));
        p.ellipseFill(389, 271, 55, 11, hex('#4a6870'));
        const card = this.guideListActions.find(action => action.id === 'unit:' + this.guideIndex)!.rect;
        p.rrStroke(card.x, card.y, card.w, card.h, 12, hex(accent), 2.6);
        this.addGuidePortrait(layer, def.id, 389, 195, isHero ? 136 : 124);
        this.guideText(layer, C.qualityNames[def.quality], 45, 149, 18, accent, 205);
        this.guideText(layer, def.name, 44, 193, 42, '#f5ecdb', 225);
        const traits = isHero ? [def.title, def.damageType === 'magic' ? '魔法' : '物理'] : [entry.race, entry.range, entry.damage];
        this.guideText(layer, traits.join('  ·  '), 45, 236, 16, isHero ? '#e5bc96' : '#c4d9d7', 235);
        const detail = GUIDE_DETAIL_RECT;
        p.rrFillStroke(detail.x, detail.y, detail.w, detail.h, 8, hex('#152e38'), hex('#61828a'), 1.3);
        this.guideText(layer, '查看详情', 109, 282, 16);
        const cost=this.recruitBook.upgradeCost(def.id,isHero);
        this.guideText(layer,'Lv.'+cost.level+' / 15',215,252,15,accent);
        p.rrFillStroke(184,264,143,36,8,hex(cost.level>=15?'#344753':'#b88d4c'),hex('#e8c78c'),1.2);
        this.guideText(layer,cost.level>=15?'已满级':'升级',255,282,17,'#fff0cf');
        this.guideText(layer,cost.level>=15?'已达到最高等级':(isHero?'传说石 ':'碎片 ')+cost.owned+'/'+cost.material+' · 金币 '+cost.gold,173,310,12,'#d5e4e2');
        if(this.guideUpgradeNotice) this.guideText(layer,this.guideUpgradeNotice,389,306,13,'#ffe4a8');
    }

    private renderGuideDetail() {
        const layer = this.guideDetail;
        this.clearGuideLayer(layer);
        this.guideDetailActions.length = 0;
        const isHero = this.guideGroup === 'heroes';
        const entry = MINION_GUIDE[this.guideIndex];
        const def = isHero ? C.heroes[this.guideIndex] : R.MINION[entry.id];
        const accent = QUALITY_COLOR[def.quality];
        const level = GUIDE_LEVELS[this.guideLevel];
        const p = new Pen(mkNode('DetailSurface', layer).addComponent(Graphics));
        p.rectFill(0, 0, L.W, L.H, rgba(5, 11, 16, 0.81));
        p.rrFill(29, 65, 482, 833, 23, hex('#08141a'));
        p.rrFillStroke(29, 56, 482, 833, 23, hex(isHero ? '#251f2b' : '#172d37'), hex(isHero ? '#b7805c' : '#678185'), 2);
        p.rrFill(45, 72, 450, 319, 18, hex(isHero ? '#3d2e36' : '#243f4a'));
        this.addGuidePortrait(layer, def.id, 77, 100, 45);
        this.guideButton(layer, p, this.guideDetailActions, 'close', '×', { x: 451, y: 85, w: 35, h: 35 });
        this.guideText(layer, def.name, 109, 90, 21, '#f5ecdb', 197);
        const traits = isHero ? [def.title, def.damageType === 'magic' ? '魔法' : '物理'] : [entry.range, entry.race, entry.damage];
        this.guideText(layer, [C.qualityNames[def.quality], ...traits].join('  ·  '), 109, 113, 13, accent, 233);
        this.buildGuideBattle(layer,p,def,isHero?this.recruitBook.level(def.id,true):level);
        if (isHero) {
            this.drawGuideHero(p, def, accent);
            return;
        }
        this.guideButton(layer, p, this.guideDetailActions, 'base', '基础能力', { x: 49, y: 404, w: 215, h: 40 }, this.guidePage === 'base');
        this.guideButton(layer, p, this.guideDetailActions, 'growth', '等级成长', { x: 276, y: 404, w: 215, h: 40 }, this.guidePage === 'growth');

        if (this.guidePage === 'base') this.drawGuideBase(p, entry, level, accent);
        else this.drawGuideGrowth(p, entry, level, accent);

        p.line(52, 796, 488, 796, hex('#3d5962'), 1);
        this.guideText(layer, '预览等级', 210, 831, 17, '#adc4c4');
        this.guideText(layer, 'Lv.' + level + ' / 15', 315, 831, 21, '#f4d9a4');
        this.guideButton(layer, p, this.guideDetailActions, 'prev', '−', { x: 55, y: 809, w: 60, h: 42 }, false, this.guideLevel > 0);
        this.guideButton(layer, p, this.guideDetailActions, 'next', '+', { x: 425, y: 809, w: 60, h: 42 }, false, this.guideLevel < GUIDE_LEVELS.length - 1);
    }

    private buildGuideBattle(layer: Node, p: Pen, def: any, level: number) {
        const caption = mkLabel('DemoCaption', layer, '', { size: 16, color: '#ffda8f', w: 106 });
        placeCenter(caption.node, 392, 101);
        p.rrFill(52, 126, 436, 259, 6, hex('#10212a'));
        const window = mkNode('DemoWindow', layer, 432, 255);
        placeCenter(window, 270, 255.5);
        window.addComponent(Mask).type = Mask.Type.GRAPHICS_RECT;
        const scene = mkNode('TrainingGround', window);
        const cameraY = def.range < 2 ? 376 : 400;
        scene.setPosition(-X(210), -Y(cameraY), 0);
        const path = new Pen(mkNode('Path', scene).addComponent(Graphics));
        path.rectFill(-30, 210, 540, 320, hex('#45624b'));
        for (let i = 0; i < 65; i++) {
            const x = i*113 % 485 - 22, y = 228 + i*61 % 272;
            path.ellipseFill(x, y, 9 + i%6, 3, hex(i%2 ? '#607e52' : '#304f41', 0.55));
            path.poly([[x-3,y],[x-5,y-5],[x,y-2],[x+2,y-7],[x+3,y]], hex('#89a461', 0.73));
        }
        for (let i = 0; i < R.CELLS; i++) {
            const r = R.cellRect(i);
            path.rrFillStroke(r.x, r.y, r.w, r.h, 4, hex("#3a5544", 0.15), hex("#71916b", 0.24), 1);
        }
        const { L: left, T: top } = R.PATH;
        for (const [w, c] of [[33, '#304039'], [30, '#866749'], [26, '#c8a66c']] as const) {
            path.rrFill(left-w, top-w, 540, w*2, 13, hex(c));
            path.rrFill(left-w, top-w, w*2, 224, 13, hex(c));
        }
        for (let i = 0; i < 16; i++) {
            path.ellipseFill(6+i*30, top+Math.sin(i*2)*17, 8, 2.5, hex('#946e43', 0.32));
        }
        const ground = new Pen(mkNode('DemoGround', scene).addComponent(Graphics));
        const actors = mkNode('DemoActors', scene);
        const fx = new Pen(mkNode('DemoEffects', scene).addComponent(Graphics));
        this.demo = { battle: new GuideBattle(def, level), ground, actors, fx, pool: { items: [], used: 0 }, caption };
        this.drawGuideBattle(0);
    }

    private drawGuideBattle(dt: number) {
        const { battle, ground, actors, fx, pool, caption } = this.demo!;
        setText(caption, battle.update(dt));
        const s = battle.state;
        ground.g.clear();
        fx.g.clear();
        this.resetPool(pool);
        for (const e of R.allUnits(s)) {
            const { x, y } = R.unitPos(e);
            if (e.hero) this.drawHeroBody(e.unit, x, y-2, 1.05, 255, ground, false, s.time, pool, actors);
            else this.drawMinion(e.def.id, x, y+2, 255, ground, e.unit, s.time, pool, actors);
        }
        for (const m of s.monsters) {
            ground.ellipseFill(m.x, m.y+13, 12, 4, hex('#412815', 0.38));
            const bounce = Math.sin(s.time*12+m.uid);
            const image = this.putUnitImage(pool, 'm_ghoul', m.x, m.y+12-bounce*2, 32, 32, 255, actors);
            if (image) image.node.setScale(1, 1+bounce*0.05, 1);
        }
        for (let i = pool.used; i < pool.items.length; i++) pool.items[i].node.active = false;
        this.drawCombatArt(s, ground, fx);
        for (const m of s.monsters) drawEnemyStatus(fx, m, s.time);
    }

    private drawGuideHero(p: Pen, hero: any, accent: string) {
        const layer = this.guideDetail;
        const stats = [['基础攻击力', String(hero.atk)], ['基础攻速', (1 / hero.interval).toFixed(2) + ' 次/秒'], ['射程', hero.range + ' 格']];
        for (const [i, [name, value]] of stats.entries()) {
            const x = 49 + i * 151;
            p.rrFill(x, 406, 140, 66, 9, hex('#3b303c'));
            this.guideText(layer, name, x + 12, 423, 14, '#d5c0b7', 116);
            this.guideText(layer, value, x + 12, 450, 19, '#f3d7b0', 120);
        }
        const level = this.recruitBook.level(hero.id,true);
        const abilities = [hero.skills[0], hero.skills[1], hero.ultimate, hero.skills[2]];
        for (const [i, ability] of abilities.entries()) {
            const y = 481 + i * 65;
            p.rrFill(49, y, 442, 60, 9, hex('#3b303c'));
            this.guideText(layer, ability.name, 62, y + 15, 17, accent, 210);
            const lock = level < ability.level ? 'Lv.' + ability.level + ' 解锁' : '已解锁';
            const mode = ability.manaCost ? ability.manaCost + ' 魔力 · ' : '';
            this.guideText(layer, mode + lock, 407, y + 15, 13, '#a9dfff');
            this.guideText(layer, ability.text, 62, y + 40, 13, '#f5ecdb', 417);
        }
        this.guideText(layer, '局外 Lv.' + level + ' / ' + C.heroGrowth.maxLevel, 61, 759, 16, accent, 172);
        this.guideText(layer, '升级消耗传说石和金币', 389, 759, 14, '#cbb2ab');
        const materials = Object.entries(hero.recipe) as [string, number][];
        for (const [i, [id, count]] of materials.entries()) {
            const unit = R.MINION[id], x = 49 + i * 151;
            p.rrFillStroke(x, 785, 140, 82, 10, hex('#362e38'), hex(QUALITY_COLOR[unit.quality], 0.65), 1.2);
            this.addGuidePortrait(layer, id, x + 70, 812, 50);
            this.guideText(layer, unit.name + ' ×' + count, x + 70, 850, 15);
        }
    }

    private drawGuideBase(p: Pen, entry: GuideEntry, level: number, accent: string) {
        const layer = this.guideDetail;
        const def = R.MINION[entry.id];
        const stats = guideStats(def.atk, def.interval, level);
        const blocks = [['攻击力', String(+stats.attack.toFixed(1))], ['攻击速度', stats.speed.toFixed(2) + ' 次/秒']];
        for (const [i, [name, value]] of blocks.entries()) {
            const x = 49 + i * 227;
            p.rrFill(x, 460, 215, 70, 10, hex('#29444e'));
            this.guideText(layer, name, x + 16, 477, 14, '#c2d3d3', 170);
            this.guideText(layer, value, x + 16, 504, 22, '#f0d4a5', 178);
        }
        for (const [i, ability] of entry.abilities.entries()) {
            const y = 543 + i * 76;
            const unlocked = level >= ability.level;
            p.rrFill(49, y, 442, 69, 10, hex(unlocked ? '#243d47' : '#1e333d'));
            p.rrFill(60, y + 12, 40, 40, 9, hex(accent, unlocked ? 0.26 : 0.12));
            this.guideText(layer, ability.name.charAt(0), 80, y + 32, 21, accent);
            this.guideText(layer, ability.name, 114, y + 18, 18, '#f5ecdb', 215);
            this.guideText(layer, unlocked ? '已解锁' : 'Lv.' + ability.level + ' 解锁', 439, y + 18, 13, unlocked ? accent : '#b5bbb7');
            const text = (level >= 12 ? ability.at12 : undefined)
                ?? (level >= 6 ? ability.at6 : undefined) ?? ability.text;
            this.guideText(layer, text, 114, y + 46, 14, unlocked ? '#d6e2df' : '#a9babd', 355);
        }
    }

    private drawGuideGrowth(p: Pen, entry: GuideEntry, level: number, accent: string) {
        const milestones = [
            [3, '攻击力 +10%'], [6, entry.level6], [9, '攻击速度 +10%'],
            [12, entry.level12], [15, '攻击力与攻击速度各 +10%'],
        ] as const;
        for (const [i, [at, text]] of milestones.entries()) {
            const layer = this.guideDetail;
            const y = 461 + i * 63;
            const unlocked = at <= level;
            p.rrFill(49, y, 442, 54, 9, hex(unlocked ? '#2a4651' : '#203842'));
            p.rrFill(57, y + 7, 62, 40, 7, hex(accent, unlocked ? 0.24 : 0.12));
            this.guideText(layer, 'Lv.' + at, 88, y + 27, 17, unlocked ? accent : '#a6b8bc');
            this.guideText(layer, text, 132, y + 27, 16, '#e3e7dd', 272);
            this.guideText(layer, unlocked ? '已解锁' : '未解锁', 446, y + 27, 13, unlocked ? accent : '#a7b8bb');
        }
    }

    private guideActionAt(point: { x: number; y: number }): string | null {
        const actions = this.guideDetail.active ? this.guideDetailActions : this.guideListActions;
        const action = actions.find(item => inRect(point, item.rect));
        if (!action && !this.guideDetail.active && inRect(point, GUIDE_DETAIL_RECT)) return 'guide:open';
        if (!action && !this.guideDetail.active && inRect(point,{x:184,y:264,w:143,h:36})) return 'guide:upgrade';
        return action ? 'guide:' + action.id : null;
    }

    private handleGuideAction(action: string) {
        if(action==='upgrade') {
            const hero=this.guideGroup==='heroes',id=hero?C.heroes[this.guideIndex].id:MINION_GUIDE[this.guideIndex].id;
            const result=this.recruitBook.upgrade(id,hero);
            this.guideUpgradeNotice=result.message;
            if(result.ok) {
                this.saveMeta(this.meta);
                setText(this.homeGold,String(this.shopBook.save.wallet.gold));
                setText(this.homeLevel,'Lv.'+this.recruitBook.level('h_bloodblade',true));
                this.audio.play('reward',.33);
            }
            this.renderGuideRoster(); this.renderGuideSpotlight();
            return;
        }
        this.guideUpgradeNotice='';
        if (action === 'back') {
            this.guide.active = false;
            this.guideArmedIndex = null;
            this.home.active = true;
            return;
        }
        if (action === 'close') { this.guideDetail.active = false; this.demo = undefined; return; }
        if (action === 'minions' || action === 'heroes') {
            if (this.guideGroup === action) return;
            this.guideGroup = action;
            this.guideIndex = 0;
            this.guideArmedIndex = null;
            this.renderGuideRoster();
            this.renderGuideSpotlight();
            return;
        }
        if (action.startsWith('unit:')) {
            const index = Number(action.slice(5));
            if (this.guideArmedIndex !== index) {
                this.guideArmedIndex = index;
                this.guideIndex = index;
                this.renderGuideSpotlight();
                return;
            }
        }
        if (action === 'open' || action.startsWith('unit:')) {
            this.guidePage = 'base';
            const hero=this.guideGroup==='heroes';
            const id=hero?C.heroes[this.guideIndex].id:MINION_GUIDE[this.guideIndex].id;
            const current=this.recruitBook.level(id,hero);
            this.guideLevel = Math.max(0, GUIDE_LEVELS.filter(lv => lv <= current).length - 1);
            this.guideDetail.active = true;
        } else if (action === 'base' || action === 'growth') {
            this.guidePage = action;
        } else {
            const step = action === 'next' ? 1 : -1;
            this.guideLevel = Math.max(0, Math.min(GUIDE_LEVELS.length - 1, this.guideLevel + step));
        }
        this.renderGuideDetail();
    }

    private metaText() {
        const bonus = R.metaBonusFromPoints(this.meta.points);
        return '局外养成点 ' + this.meta.points + ' · 人口上限 ' + (C.rules.basePopulation + bonus + (this.relicBook.bonuses().population||0)) + ' / ' + (C.rules.basePopulation + C.meta.maxBonus + (this.relicBook.bonuses().population||0));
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
    private putUnitImage(pool: Pool<UnitSprite>, id: string, x: number, footY: number, maxW: number, maxH: number, alpha = 255, parent = this.unitLayer, animationFrame?: SpriteFrame): UnitSprite | null {
        const sf = this.frames[id];
        if (!sf) return null; // 图片尚未加载或加载失败：不绘制，也不退回旧的程序绘制圆球
        const u = this.takeUnit(pool, parent);
        const displayedFrame = animationFrame ?? sf;
        if (u.sprite.spriteFrame !== displayedFrame) u.sprite.spriteFrame = displayedFrame;
        u.id = id;
        const ow = sf.originalSize.width || sf.rect.width, oh = sf.originalSize.height || sf.rect.height;
        const k = Math.min(maxW / ow, maxH / oh);
        const transform = ui(u.node);
        if (animationFrame) {
            transform.setAnchorPoint(0.5, MINION_FRAME_ANCHOR);
            transform.setContentSize(MINION_FRAME_CANVAS * k, MINION_FRAME_CANVAS * k);
        } else {
            transform.setAnchorPoint(0.5, 0);
            transform.setContentSize(ow * k, oh * k);
        }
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
        for (const [i, tile] of this.state.tiles.entries()) {
            if (!tile) continue;
            const r = R.cellRect(i);
            const color = tile === 'attack' ? '#ffbc75' : '#78dbeb';
            p.rrFillStroke(r.x + 4, r.y + 4, r.w - 8, r.h - 8, 7, hex(color, 0.17), hex(color, 0.85), 2);
            p.circleFill(r.x + 9, r.y + 9, 3, hex(color));
        }
        this.drawAttackRange(p);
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

    private drawAttackRange(p: Pen) {
        const s = this.state;
        if (s.selected == null || this.modalOpen()) return;
        const unit = R.allUnits(s).find(entry => entry.cell === s.selected);
        if (!unit) return;
        const center = R.cellCenter(unit.cell);
        const radius = R.unitStats(s, unit).range * L.cell;
        p.circleFill(center.x, center.y, radius, hex('#75d8fa', 0.15));
        p.circleStroke(center.x, center.y, radius, hex('#a7eaff', 0.7), 1.6);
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
                    this.drawMinion(c.id, pos.x, pos.y + 2, alpha, p, c.units[k]);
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
            else this.drawMinion(c.id, view.dragPos.x, view.dragPos.y, 217, p);
        }
        // 保证文字在图片之上
        for (const pool of [this.badgeLabels, this.silenceLabels]) for (const lb of pool.items) if (lb.node.active) lb.node.setSiblingIndex(this.unitLayer.children.length - 1);
    }

    private drawMinion(id: string, x: number, y: number, alpha: number, p: Pen, unit?: MinionUnit,
        time = this.state.time, pool = this.unitPool, layer = this.unitLayer) {
        const def = R.MINION[id];
        const size = MINION_SCALE[def.quality];
        const rosterScale = id === 'w_fire' || id === 'b_hammer' ? 1 : 0.9;
        const artSize = size * rosterScale;
        const motion = MINION_MOTION[def.kind];
        const pose = unit?.attackPose;
        const facing = pose?.facing ?? 1;
        const phase = unit ? time * Math.PI * 2 / motion.period + unit.uid * 2.399 : 0;
        const wave = Math.sin(phase);
        const duration = pose ? Math.min(motion.duration * (pose.power && id !== "w_bow" ? 1.45 : 1), pose.interval * 0.8) : motion.duration;
        const elapsed = pose ? Math.max(0, time - pose.at) : duration;
        const progress = Math.min(1, elapsed / duration);
        const release = progress < motion.strikeAt
            ? Math.sin(progress / motion.strikeAt * Math.PI / 2)
            : Math.pow((1 - progress) / (1 - motion.strikeAt), 2);
        const power = pose?.power ? Math.sin(progress * Math.PI) : 0;
        const lift = unit ? Math.max(0, motion.hover + motion.lift * (0.5 + 0.5 * wave) + motion.jump * release * 1.5 + power*13) : 0;
        const frames = this.minionAnimationFrames[id];
        let animationFrame: SpriteFrame | undefined;
        if (unit && frames) {
            if (progress < 1) {
                animationFrame = frames[(pose?.power ? MINION_FRAME_COUNT * 2 : 0) + Math.min(MINION_FRAME_COUNT - 1, Math.floor(progress * MINION_FRAME_COUNT))];
            } else if (FLYING_MINIONS.has(id)) {
                const idleFrame = Math.floor((phase / (Math.PI * 2) % 1) * MINION_FRAME_COUNT);
                animationFrame = frames[MINION_FRAME_COUNT + idleFrame];
            }
        }
        const step = facing * motion.step * release * (animationFrame ? 0.85 : 1.15) * (1 + 0.8*power);
        const squash = unit ? motion.breath * wave : 0;
        const bodyX = x + step * size;
        p.ellipseFill(bodyX, y + 15 * size, (14 - lift * 0.35) * artSize, 4.5 * artSize, rgba(0, 0, 0, Math.max(0.08, 0.24 - lift * 0.012) * alpha / 255));
        const qualityColor = QUALITY_COLOR[def.quality];
        p.ellipseFill(bodyX, y + 15 * size, 15 * artSize, 5.2 * artSize, hex(qualityColor, 0.64 * alpha / 255));
        p.ellipseStroke(bodyX, y + 15 * size, 15 * artSize, 5.2 * artSize, hex(qualityColor, 0.95 * alpha / 255), 1.7 * artSize);
        const image = this.putUnitImage(pool, id, bodyX, y + (16 - lift) * size,
            40 * artSize, 40 * artSize, alpha, layer, animationFrame);
        if (image) {
            image.node.setScale(facing * (1 + squash * 0.6 + 0.1*power), 1 - squash + 0.14*power, 1);
            image.node.angle = unit ? -facing * (motion.sway * wave + motion.tilt * release * (animationFrame ? 0.6 : 1.3) + 16*power) : 0;
        }
        if (unit) drawUnitAura(p, unit, x, y, time);
        if (unit && unit.silence > 0) this.drawSilence(p, x, y, size);
    }

    private drawHeroBody(hero: any, x: number, y: number, s: number, alpha: number, p: Pen, ghost: boolean,
        time: number, pool: Pool<UnitSprite>, layer: Node) {
        p.ellipseFill(x, y + 20 * s, 18 * s, 5 * s, rgba(0, 0, 0, 0.25 * alpha / 255));
        // 传奇英雄使用橙色品质光圈
        const qualityColor = QUALITY_COLOR.orange;
        p.ellipseFill(x, y + 19 * s, 19 * s, 6 * s, hex(qualityColor, 0.64 * alpha / 255));
        p.ellipseStroke(x, y + 19 * s, 19 * s, 6 * s, hex(qualityColor, 0.95 * alpha / 255), 2.5 * s);
        const cast = hero.castPose, pose = hero.attackPose;
        const casting = !ghost && cast && time - cast.at < 0.78;
        const attacking = !ghost && pose && time - pose.at < pose.duration;
        const action = casting ? cast : attacking ? pose : undefined;
        const facing = ghost ? 1 : (action ?? pose ?? cast)?.facing ?? 1;
        const frames = this.minionAnimationFrames[hero.heroId];
        const t = action ? (time - action.at) / (casting ? 0.78 : action.duration) : 0;
        const row = casting ? 2 : pose?.power ? 1 : 0;
        const frame = action && frames ? frames[row * MINION_FRAME_COUNT + Math.floor(t * MINION_FRAME_COUNT)] : undefined;
        // 普攻和强化普攻在帧内完成转腰、抬手和收招，脚底与坐骑始终锚在原处。
        const energy = casting ? Math.sin(Math.PI * t) : 0;
        const image = this.putUnitImage(pool, hero.heroId, x, y + 20*s - 22*energy,
            46*s, 46*s, alpha, layer, frame);
        if (image) {
            image.node.setScale(facing * (1 + 0.28 * energy), 1 + 0.34 * energy, 1);
            image.node.angle = casting ? facing * Math.sin(t * Math.PI * 2) * 22 : 0;
        }
        if (!ghost) drawUnitAura(p, hero, x, y, time);
    }

    private drawHero(hero: any, x: number, y: number, s: number, alpha: number, p: Pen, ghost = false) {
        this.drawHeroBody(hero, x, y, s, alpha, p, ghost, this.state.time, this.unitPool, this.unitLayer);
        if (!ghost) {
            const stars = this.takeLabel(this.badgeLabels, this.unitLayer, 10);
            stars.fontSize = 10; stars.lineHeight = 12; stars.color = hex('#ffe09b');
            setText(stars, '★'.repeat(hero.stars || 1));
            stars.node.setPosition(X(x), Y(y - 16 * s), 0);
            if (R.heroUltimateUnlocked(hero)) {
                const progress = Math.max(0, Math.min(1, (hero.mana ?? 0) / R.heroManaCost(hero)));
                p.rrFillStroke(x - 21 * s, y + 25 * s, 42 * s, 6 * s, 3 * s,
                    hex('#172135', alpha / 255), hex(progress >= 1 ? '#e6faff' : '#607a9a', alpha / 255), 1);
                if (progress > 0) p.rrFill(x - 19.5 * s, y + 26.3 * s, 39 * s * progress, 3.4 * s, 1.6,
                    hex(progress >= 1 ? '#c5f4ff' : '#65baff', alpha / 255));
            }
        }
        // 装备标记
        hero.equips.forEach((it: any, i: number) => {
            p.rrFillStroke(x - 24 * s + i * 36 * s, y + 8 * s, 12 * s, 12 * s, 3 * s, hex(it.tier === 'high' ? '#ffb347' : '#cfe8ff'), hex('#3b2430'), 1.4 * s);
            const lb = this.takeLabel(this.badgeLabels, this.unitLayer, Math.round(8 * s));
            lb.fontSize = Math.max(6, Math.round(8 * s)); lb.lineHeight = lb.fontSize + 3; lb.color = hex('#2a1c22');
            setText(lb, it.tier === 'high' ? '高' : R.EQUIP[it.base].icon);
            lb.node.setPosition(X(x - 18 * s + i * 36 * s), Y(y + 14.5 * s), 0);
        });
        if (hero.silence > 0) this.drawSilence(p, x, y, s * 1.1);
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
        this.monsterOverlayG.clear();
        this.resetPool(this.monsterPool);
        this.resetPool(this.monsterLabels);
        const p = new Pen(g);
        const overlay = new Pen(this.monsterOverlayG);
        const ms = s.monsters.slice().sort((a: any, b: any) => a.y - b.y);
        for (const m of ms) this.drawMonster(m, p, overlay);
    }

    private drawMonster(m: any, p: Pen, overlay: Pen) {
        const x = m.x, y = m.y;
        let scale = 1;
        if (m.type === 'boss') scale = 1.8;
        else if (m.type === 'elite') scale = 1.45;
        else if (m.type === 'tank') scale = 1.2;
        else if (m.type === 'fast') scale = 0.85;
        const footY = y + 16 * scale;
        const art = MONSTER_ART[m.type];
        p.ellipseFill(x, footY, 16 * scale, 5 * scale, rgba(0, 0, 0, 0.25));
        const sprite = art && this.putUnitImage(this.monsterPool, art, x, footY, 38 * scale, 38 * scale, 255, this.monsterSpriteLayer);
        if (!sprite) this.drawMonsterBody(m, p, scale);
        const top = sprite ? footY - ui(sprite.node).height : y - 20 * scale;
        if (m.hit > 0) overlay.ellipseFill(x, y, 16 * scale, 15 * scale, rgba(255, 255, 255, 0.3));
        drawEnemyStatus(overlay, m, this.state.time);

        const w = m.type === 'boss' ? 70 : m.type === 'elite' ? 46 : 30;
        const yy = y - (m.type === 'boss' ? 62 : m.type === 'elite' ? 46 : 24 * scale) - 4;
        overlay.rrFill(x - w / 2, yy, w, 5, 2, rgba(0, 0, 0, 0.55));
        const hw = Math.max(0, w * m.hp / m.maxHp);
        if (hw > 0.5) overlay.rrFill(x - w / 2, yy, hw, 5, Math.min(2, hw / 2), hex(m.type === 'boss' ? '#ff4d6d' : m.type === 'elite' ? '#ffb347' : '#7CFC6A'));
        if (m.type === 'silencer') this.mlabel('默', x, Math.min(y - 20 * scale, top - 1), Math.round(10 * scale), '#f3e8ff', 1, false);
        if (m.slowT > 0) this.mlabel('❄', x + w / 2 + 7, yy + 1, 11, '#bff3ff', 1, false);
        if (m.type === 'boss' || m.type === 'elite') this.mlabel(m.type === 'boss' ? m.name : '精英野怪', x, yy - 10, 13, '#ffffff');
    }

    private drawMonsterBody(m: any, p: Pen, scale: number) {
        const g = p.g;
        const { x, y } = m;
        // 局部坐标：相对怪物中心，浏览器方向
        const px = (lx: number) => X(x + lx * scale);
        const py = (ly: number) => Y(y + ly * scale);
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
    }

    // ---------- 弹道、特效、伤害数字 ----------
    private drawCombatArt(s: any, ground: Pen, p: Pen) {
        drawFields(ground, p, s);
        for (const pr of s.projectiles) {
            if (pr.piercing || pr.melee || pr.t < 0) continue;
            let t = pr.t / pr.dur;
            if (pr.kind === 'bow') {
                const releaseAt = MINION_MOTION.bow.strikeAt;
                if (t < releaseAt) continue;
                t = (t - releaseAt) / (1 - releaseAt);
            }
            const tx = pr.tx2 != null ? pr.tx2 : pr.x0, ty = pr.ty2 != null ? pr.ty2 : pr.y0;
            const motion = MINION_MOTION[pr.kind];
            if (pr.volley) {
                for (const side of [-1, 1]) arrow(p, pr.x0, pr.y0, tx, ty, t, '#f8d4ff', side*9);
            } else if (motion) {
                this.drawMinionAttack(p, motion, pr.x0, pr.y0, tx, ty, t);
            } else {
                drawHeroShot(p, pr, t);
            }
        }
        for (const e of s.effects) {
            const a = Math.max(0, e.t / 0.35);
            if (e.kind === 'poof') {
                p.circleStroke(e.x, e.y, 10 + (1 - a) * 18, rgba(255, 255, 255, a), 3);
            } else if (e.kind === 'skill') {
                drawSkill(ground, p, e);
            } else if (e.kind === 'ultimate') {
                drawUltimate(ground, p, e);
            } else if (e.kind === 'silencewave') {
                p.circleStroke(e.x, e.y, 20 + (1 - e.t / 0.5) * 30, rgba(190, 130, 255, Math.min(1, e.t / 0.5)), 3);
            }
        }
    }

    private drawEffects() {
        const s = this.state;
        this.fxG.clear();
        this.groundFxG.clear();
        this.drawCombatArt(s, new Pen(this.groundFxG), new Pen(this.fxG));
        this.resetPool(this.floatLabels);
        for (const f of s.floats) {
            const lb = this.takeLabel(this.floatLabels, this.floatLayer, 14);
            lb.fontSize = f.victim == null ? 14 : 12; lb.lineHeight = 18;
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
                arrow(p, x0, y0, tx, ty, t, motion.color);
                break;
            case 'slash': {
                const sweep = angle + (t - 0.5) * 2.2;
                const cx = x0 + dx * 0.72, cy = y0 + dy * 0.72;
                const point = (a: number, r: number) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
                const arc = Array.from({ length: 9 }, (_, i) => sweep - 1 + i * 0.22);
                p.poly([...arc.map(a => point(a, 17)), ...arc.reverse().map(a => point(a, 11))], fade);
                break;
            }
            case 'shield': {
                const d = Math.min(1, t * 2.4);
                const cx = x0 + dx * d, cy = y0 + dy * d;
                p.ellipseStroke(cx, cy, 5 + 10 * t, 4 + 8 * t, fade, 2);
                for (const side of [-1, 1]) {
                    p.line(cx - ux * 6 + uy * side * 6, cy - uy * 6 - ux * side * 6,
                        cx + ux * 7 + uy * side * 11, cy + uy * 7 - ux * side * 11, fade, 2);
                }
                break;
            }
            case 'impact':
                p.ellipseStroke(tx, ty + 6, 7 + t * 20, 3 + t * 9, fade, 2.5);
                for (let i = 0; i < 5; i++) {
                    const a = angle + i * Math.PI * 2 / 5;
                    p.line(tx + Math.cos(a) * (5 + t * 9), ty + Math.sin(a) * (3 + t * 5),
                        tx + Math.cos(a) * (9 + t * 18), ty + Math.sin(a) * (6 + t * 10), fade, 2);
                }
                break;
            case 'bullet':
                p.line(x - ux * 17, y - uy * 17, x, y, color, 2.5);
                p.circleFill(x, y, 2.5, hex('#ffffff'));
                if (t < 0.5) p.circleStroke(x0 + ux * 8, y0 + uy * 8, 3 + 5 * t, fade, 1.8);
                break;
            case 'spear':
                p.line(x - ux * 23, y - uy * 23, x, y, hex('#e7c59d'), 2);
                p.poly([[x + ux * 6, y + uy * 6], [x - uy * 3, y + ux * 3], [x + uy * 3, y - ux * 3]], color);
                break;
            case 'shell': {
                const arcY = y - Math.sin(Math.PI * t) * 14;
                p.line(x - ux * 10, arcY - uy * 10, x, arcY, fade, 4);
                p.circleFill(x, arcY, 4.8, hex('#51444a'));
                p.circleStroke(x, arcY, 4.8, color, 1.5);
                if (t > 0.72) p.circleStroke(tx, ty, 5 + (t - 0.72) * 40, fade, 2.5);
                break;
            }
            case 'sonic':
                for (let i = 0; i < 3; i++) {
                    const a = Math.max(0, t - i * 0.15);
                    p.ellipseStroke(x0 + dx * a, y0 + dy * a, 3 + a * 10, 2 + a * 6, hex(motion.color, 1 - a), 1.5);
                }
                break;
            case 'lightning': {
                let px = x0, py = y0;
                for (let i = 1; i <= 5; i++) {
                    const bend = i === 5 ? 0 : (i % 2 === 0 ? -1 : 1) * 6;
                    const nx = x0 + dx * i / 5 + uy * bend;
                    const ny = y0 + dy * i / 5 - ux * bend;
                    p.line(px, py, nx, ny, fade, 3);
                    p.line(px, py, nx, ny, hex('#eaf6ff', 1 - t), 1);
                    px = nx; py = ny;
                }
                break;
            }
            case 'wind':
                for (const side of [-1, 1]) {
                    const spread = 5 + t * 11;
                    p.line(x - ux * 16 + uy * side * spread, y - uy * 16 - ux * side * spread,
                        x + uy * side * 4, y - ux * side * 4, fade, 2);
                }
                p.ellipseStroke(x, y, 6 + t * 8, 3 + t * 3, fade, 1.5);
                break;
            case 'arcane':
                p.ellipseStroke(tx, ty, 5 + 13 * t, 5 + 13 * t, fade, 2);
                p.poly([[x + ux * 8, y + uy * 8], [x - uy * 5, y + ux * 5], [x - ux * 7, y - uy * 7], [x + uy * 5, y - ux * 5]], fade);
                break;
            case 'star':
                p.poly([[x, y - 6], [x + 2, y - 2], [x + 6, y], [x + 2, y + 2],
                    [x, y + 6], [x - 2, y + 2], [x - 6, y], [x - 2, y - 2]], color);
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

    private updateHud(dt = 0) {
        const s = this.state;
        const refs = this.hudRefs;
        setText(refs.waveText, 'WAVE ' + s.wave);
        setText(refs.waveClock, this.fmtTime(C.waves.interval - s.waveTimer));
        const pct = Math.min(1, s.waveTimer / C.waves.interval);
        if (s.barPaused) this.drawHBar(refs.barFill, -117, 0, 234, 12, pct, '#ffb0b0', '#e05050');
        else this.drawHBar(refs.barFill, -117, 0, 234, 12, pct, '#6fe3ff', '#2aa8e0');
        const n = R.livingNormalCount(s);
        setText(refs.monsterCount, n + ' / ' + R.monsterCap(s));
        const danger = n > R.monsterCap(s) * 0.8;
        if (danger !== refs.skullDanger) this.drawSkullBox(danger);
        setText(refs.goldText, String(Math.floor(s.gold)));
        setText(refs.popText, R.population(s) + ' / ' + R.popCap(s));
        setText(refs.costText, s.freeSummons > 0 ? '免费 ×' + s.freeSummons : String(R.summonCost(s)));
        refs.summonOpacity.opacity = R.canSummon(s).ok ? 255 : 200;
        setText(refs.bagCount, String(R.bagCount(s)));

        // 自动登场的精英和 Boss 共用击杀倒计时
        const challenge = s.boss ?? s.elite;
        if (challenge) {
            const remaining = s.boss ? s.boss.countdown : s.elite.timer;
            refs.bossBox.active = true;
            setText(refs.bossName, s.boss ? s.boss.name : '精英野怪');
            this.drawHBar(refs.bossFill, -138, 4, 276, 12, Math.max(0, remaining / challenge.total), '#ffdb9a', '#cb7139');
            setText(refs.bossCd, '击杀倒计时 ' + Math.ceil(remaining) + ' 秒');
        } else refs.bossBox.active = false;

        // 可合成传奇英雄时提示配方入口
        this.updateQuickHeroes();

        // 到下一张卡所需的击杀数
        setText(refs.killRewardText, s.killRewardProgress + ' / ' + s.killRewardGoal);
        this.drawHBar(refs.killRewardFill, -46, -4, 92, 12, s.killRewardProgress / s.killRewardGoal, '#b8f27a', '#6cc23a');
        if (this.killRewardPop > 0) {
            this.killRewardPop = Math.max(0, this.killRewardPop - 1 / 30);
            const k = 1 - this.killRewardPop; // 0 → 1
            const sc = k < 0.4 ? 1 + 0.15 * (k / 0.4) : 1.15 - 0.15 * ((k - 0.4) / 0.6);
            refs.killRewardBox.setScale(sc, sc, 1);
        } else refs.killRewardBox.setScale(1, 1, 1);

        // buff 列表
        const keys = Object.keys(s.buffs);
        setText(refs.buffList, keys.map((k) => R.BUFF[k].name + (s.buffs[k] > 1 ? ' ×' + s.buffs[k] : '')).join('   '));

        this.updateLevelReward(dt);
        if ((s.status === 'victory' || s.status === 'defeat') && !this.ended) this.showEnd();
        if (s.selected != null && !s.cells[s.selected]) { s.selected = null; }
        this.updateCellActions();
        this.updateUnitDetails();
    }

    // ---------- 提示 ----------
    private toast(text: string) {
        if (this.levelRewardView) return; // 3 选 1 面板打开时不显示提示，避免透出
        const refs = this.hudRefs;
        setText(refs.toast, text);
        const w = Math.max(120, text.length * 22 + 40);
        const g: Graphics = refs.toastG;
        g.clear();
        g.fillColor = rgba(20, 10, 16, 0.88); g.roundRect(-w / 2, -24, w, 48, 14); g.fill();
        placeCenter(refs.toastNode, 270, this.quickHeroButtons.some(button => button.node.active) ? 721 : 672);
        refs.toastNode.active = true;
        this.toastTimer = 1.5;
    }
    private hideToast() { this.hudRefs.toastNode.active = false; this.toastTimer = 0; }

    // ---------- 事件 ----------
    private handleEvents() {
        this.recordExploration();
        const s = this.state;
        for (const e of s.events) {
            if (e.type === 'toast') this.toast(e.text);
            if (e.type === 'getitem') { this.toast('获得装备：' + e.name); this.audio.play('reward', .35); }
            if (e.type === 'boss') { this.toast('Boss 出现：' + e.name); this.audio.play('boss', .55); }
            if (e.type === 'elite') { this.toast('精英野怪出现'); this.audio.play('boss', .42); }
            if (e.type === 'killRewardReady') { this.rewardFlightAge = 0; this.killRewardPop = 1; this.audio.play('reward', .4); }
        }
        s.events.length = 0;
    }

    // ---------- 格子操作 ----------
    private updateCellActions() {
        const refs = this.hudRefs;
        const box: Node = refs.caBox;
        const s = this.state;
        const i = s.selected;
        if (s.status !== 'playing' || i == null || !s.cells[i] || this.view.dragFrom != null || this.modalOpen()) { box.active = false; this.hits.ca = null; return; }
        const c = s.cells[i];
        const r = R.cellRect(i);
        box.active = true;
        const g: Graphics = refs.caG;
        const he: Node = refs.heroEquips;
        const cx = r.x + r.w / 2;
        if (c.kind === 'minion') {
            g.clear();
            if (he.active) refs.heroEquipKey = null;
            he.active = false;
            const cy = r.y + r.h / 2;
            const sellY = r.y - 23;
            const canMerge = R.canMergeCell(s, i);
            placeCenter(box, cx, cy);
            refs.btnSell.active = true;
            refs.btnSell.setPosition(0, cy - sellY, 0);
            refs.btnMerge.active = canMerge;
            refs.btnMerge.setPosition(0, -r.h / 2 - 11, 0);
            this.hits.ca = {
                merge: canMerge ? this.nodeRect(refs.btnMerge) : null,
                sell: this.nodeRect(refs.btnSell),
                box: null,
            };
            return;
        }

        refs.btnMerge.active = false;
        refs.btnSell.active = false;
        he.active = true;
        const equipKey = c.equips.map((item: any) => item.uid).join(',');
        if (refs.heroEquipKey !== equipKey) {
            refs.heroEquipKey = equipKey;
            for (const child of he.children.slice()) { child.removeFromParent(); child.destroy(); }
            const chips = c.equips.map((item: any) => ({ text: R.itemName(item), high: item.tier === 'high' }));
            if (!chips.length) chips.push({ text: '未装备', high: false });
            const widths = chips.map((chip: { text: string }) => chip.text.length * 12 + 12);
            const total = widths.reduce((sum: number, width: number) => sum + width, 0) + 4 * (chips.length - 1);
            ui(he).setContentSize(total, 20);
            let x = -total / 2;
            for (const [index, chip] of chips.entries()) {
                const width = widths[index];
                const tag = this.panelBg('Equipment', he, width, 20, hex(chip.high ? '#ffb347' : '#cfe8ff'), undefined, 0, 6).node;
                tag.setPosition(x + width / 2, 0, 0);
                mkLabel('Name', tag, chip.text, { size: 12, color: '#1d2430' });
                x += width + 4;
            }
            const w = total + 10;
            ui(box).setContentSize(w, 28);
            g.clear();
            g.fillColor = hex('#211b28', 0.94); g.roundRect(-w / 2, -14, w, 28, 7); g.fill();
            g.strokeColor = hex('#a98f65'); g.lineWidth = 1.5;
            g.roundRect(-w / 2, -14, w, 28, 7); g.stroke();
        }
        const half = ui(box).width / 2 + 4;
        const tooltipY = r.y - 26 < UNIT_DETAIL_RECT.y + UNIT_DETAIL_RECT.h ? r.y + r.h + 22 : r.y - 21;
        placeCenter(box, Math.max(half, Math.min(L.W - half, cx)), tooltipY);
        this.hits.ca = {
            merge: null,
            sell: null,
            box: this.nodeRect(box),
        };
    }

    // 节点在 Stage 逻辑坐标（浏览器方向）中的矩形
    private nodeRect(n: Node): Rect {
        const lp = ui(this.stage).convertToNodeSpaceAR(n.worldPosition);
        const t = ui(n);
        return { x: lp.x + L.W / 2 - t.width / 2, y: L.H / 2 - lp.y - t.height / 2, w: t.width, h: t.height };
    }

    private modalOpen(): boolean {
        const P = this.panels;
        return this.home.active || this.relicPage.active || this.activity.active || this.pass.active || this.recruit.active || this.shop.active || this.exploration.active || this.guide.active || P.pause.active || P.end.active
            || P.levelChoices.active || this.recipePanel.active;
    }

    // ---------- 配方 ----------
    private recipeOrder() {
        return this.recipeTab === 'heroes' ? R.heroRecipeOrder(this.state) : R.equipmentRecipeOrder(this.state);
    }

    private recipeStateSignature(): string {
        const s = this.state;
        if (this.recipeTab === 'equipment') return s.bag.map((item: any) => item?.base ?? '').join('|');
        return s.status + '|' + s.cells.map((cell: any) => {
            if (!cell) return '';
            return cell.kind === 'hero' ? cell.heroId + ':' + (cell.stars ?? 1) : cell.id + ':' + cell.units.length;
        }).join('|');
    }

    private recipeIcon(parent: Node, frame: SpriteFrame | undefined, x: number, y: number, size: number) {
        if (!frame) return;
        const node = mkNode('RecipeIcon', parent);
        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.trim = false;
        sprite.spriteFrame = frame;
        const fit = size / Math.max(frame.originalSize.width, frame.originalSize.height);
        ui(node).setContentSize(frame.originalSize.width * fit, frame.originalSize.height * fit);
        placeCenter(node, x, y);
    }

    private renderRecipes() {
        const layer = this.recipeContent;
        for (const child of layer.children.slice()) {
            child.removeFromParent();
            child.destroy();
        }
        this.recipeActions = [];
        const graphics = layer.getComponent(Graphics) ?? layer.addComponent(Graphics);
        graphics.clear();
        const p = new Pen(graphics);
        const text = (value: string, x: number, y: number, size: number, color?: string, width?: number) =>
            this.guideText(layer, value, x, y, size, color, width);
        const button = (id: string, label: string, rect: Rect, selected = false, enabled = true) =>
            this.guideButton(layer, p, this.recipeActions, id, label, rect, selected, enabled);

        const bounds = RECIPE_PANEL_RECT;
        p.rrFillStroke(bounds.x, bounds.y, bounds.w, bounds.h, 19, hex('#202d38'), hex('#55697b'), 2);
        p.rrFill(19, 560, 502, 209, 13, hex('#15212c'));
        p.rrFill(18, 888, 504, 58, 12, hex('#151f29'));
        text('配方', 25, 538, 26, '#f3d6a0', 150);

        const isHero = this.recipeTab === 'heroes';
        const order = this.recipeOrder();
        const selectedPosition = Math.max(0, order.findIndex((entry: any) => entry.index === this.recipeSelection[this.recipeTab]));
        const selected = order[selectedPosition];
        const index = selected.index;
        this.recipeSelection[this.recipeTab] = index;
        this.recipeSig = this.recipeStateSignature();
        const counts = isHero ? R.countMinions(this.state) : {};
        const start = Math.floor(selectedPosition / RECIPE_PAGE_SIZE) * RECIPE_PAGE_SIZE;
        text((start / RECIPE_PAGE_SIZE + 1) + ' / ' + Math.ceil(order.length / RECIPE_PAGE_SIZE), 482, 538, 14, '#a7bccd');
        const makeMaterial = (frame: SpriteFrame | undefined, name: string, i: number, ready?: boolean, caption?: string) => {
            const x = 35 + i * 92;
            const edge = ready == null ? '#547164' : ready ? '#80d893' : '#606878';
            p.rrFillStroke(x, 680, 64, 51, 8, hex('#293746'), hex(edge), 1.5);
            this.recipeIcon(layer, frame, x + 32, 705, 43);
            if (ready) {
                p.circleFill(x + 59, 686, 10, hex('#176340'));
                text('✓', x + 59, 686, 14, '#d7ffca');
            }
            text(caption ? name + ' ' + caption : name, x + 32, 745, 13, ready ? '#c5f6bb' : '#e3e7ed');
            if (i > 0) text('+', x - 14, 704, 18, '#9bb0c1');
        };
        const readyCount = (id: string, required: number) => Math.min(counts[id] || 0, required);

        if (isHero) {
            const hero = C.heroes[index];
            const materials = Object.entries(hero.recipe) as [string, number][];
            const status = selected.status;
            const canCraft = this.state.status === 'playing' && status.ok;
            const action = status.stars >= C.heroGrowth.maxStars ? '已满星'
                : !status.hasRoom && !status.missing.length ? '棋盘无空格'
                : status.stars === 0 ? '合成英雄' : '升至 ' + (status.stars + 1) + ' 星';
            this.recipeIcon(layer, this.frames[hero.id], 68, 612, 78);
            text(hero.name + (status.stars ? ' · ' + status.stars + ' 星' : ' · ' + hero.title), 122, 584, 22, '#ffc17a', 375);
            text('基础攻击力 ' + hero.atk + '   基础攻速 ' + (1 / hero.interval).toFixed(2) + ' 次/秒   射程 ' + hero.range + ' 格', 123, 610, 14, '#c1d6e3', 380);
            text(hero.trait, 123, 634, 15, '#edf1f0', 380);
            text(hero.ultimate.name + ' · ' + hero.ultimate.manaCost + ' 魔力 · ' + hero.ultimate.text, 123, 657, 14, '#a9dfff', 380);
            materials.forEach(([id, needed], i) => {
                const have = readyCount(id, needed);
                makeMaterial(this.frames[id], R.MINION[id].name, i, have >= needed, have + '/' + needed);
            });
            button('craft', action, { x: 355, y: 694, w: 148, h: 42 }, canCraft, canCraft);
        } else {
            const recipe = EQUIPMENT_RECIPES[index];
            const [first, second] = recipe.materials;
            this.recipeIcon(layer, this.equipmentFrames[EQUIPMENT_MATERIALS.length + index], 68, 612, 78);
            text(recipe.name, 122, 584, 22, '#ffc17a', 340);
            text(recipe.effect, 123, 620, 16, '#edf1f0', 375);
            if (!recipe.random) {
                text(EQUIPMENT_MATERIALS[first].bonus + ' · ' + EQUIPMENT_MATERIALS[second].bonus, 123, 656, 14, '#a9dfff', 375);
            }
            recipe.materials.forEach((id, i) => makeMaterial(this.equipmentFrames[id], EQUIPMENT_MATERIALS[id].name, i, selected.ready[i]));
            text(selected.missing === 0 ? '可在背包合成' : '缺 ' + selected.missing + ' 件材料', 435, 716, 15,
                selected.missing === 0 ? '#a7efa0' : '#a7bccd');
        }

        for (const [offset, row] of order.slice(start, start + RECIPE_PAGE_SIZE).entries()) {
            const i = row.index;
            const x = 49 + offset * 74;
            const rect = { x, y: 784, w: 68, h: 87 };
            const chosen = index === i;
            p.rrFillStroke(x, rect.y, rect.w, rect.h, 9, hex(chosen ? '#314958' : '#182530'), hex(chosen ? '#e6c283' : '#435769'), chosen ? 2 : 1);
            const hero = isHero ? C.heroes[i] : null;
            const frame = hero ? this.frames[hero.id] : this.equipmentFrames[EQUIPMENT_MATERIALS.length + i];
            this.recipeIcon(layer, frame, x + 34, 813, 48);
            text(hero?.name ?? EQUIPMENT_RECIPES[i].name, x + 34, 844, 12, '#edf0f5');
            const maxStars = hero && row.status.stars >= C.heroGrowth.maxStars;
            const ready = hero ? row.status.ok : row.missing === 0;
            text(maxStars ? '已满星' : row.have + '/' + row.total, x + 34, 860, 11, ready ? '#a7efa0' : '#afc2d1');
            this.recipeActions.push({ id: 'select:' + i, rect });
        }
        button('previous', '‹', { x: 12, y: 801, w: 30, h: 46 }, false, start > 0);
        button('next', '›', { x: 498, y: 801, w: 30, h: 46 }, false, start + RECIPE_PAGE_SIZE < order.length);
        button('close', '×', { x: 25, y: 897, w: 43, h: 40 });
        button('heroes', '传奇英雄', { x: 80, y: 897, w: 207, h: 40 }, isHero);
        button('equipment', '装备', { x: 299, y: 897, w: 211, h: 40 }, !isHero);
    }

    private recipeActionAt(point: { x: number; y: number }): string | null {
        return this.recipeActions.find(action => inRect(point, action.rect))?.id ?? null;
    }

    private updateQuickHeroes() {
        const s = this.state;
        const counts = R.countMinions(s);
        const ready = C.heroes.map(hero => ({ hero, status: R.recipeStatus(s, hero.id, counts) }))
            .filter(entry => entry.status.ok);
        this.hudRefs.recipeDot.active = ready.length > 0;
        const visible = this.started && s.status === 'playing' && !this.modalOpen() && !this.panels.bag.active;
        this.quickHeroButtons.forEach((button, i) => {
            const entry = ready[i];
            button.node.active = visible && !!entry;
            if (!button.node.active) return;
            button.heroId = entry.hero.id;
            button.portrait.node.active = !!this.frames[button.heroId];
            if (button.portrait.spriteFrame !== this.frames[button.heroId]) {
                this.setGuidePortrait({ sprite: button.portrait, id: button.heroId, size: 32 });
            }
            setText(button.label, entry.status.stars ? '升星' : '合成');
            placeCenter(button.node, 270 + (i - (ready.length - 1) / 2) * 43, 666);
        });
    }

    private craftBattleHero(heroId: string) {
        const result = R.craftHero(this.state, heroId);
        if (result.upgraded) this.updateLevelReward();
        else if (result.ok) {
            this.recipeSelection.heroes = null;
            this.toast('合成英雄：' + R.HERO[heroId].name);
        }
        this.updateQuickHeroes();
    }

    private handleRecipeAction(action: string) {
        if (action === 'close') {
            this.recipePanel.active = false;
            return;
        }
        if (action === 'heroes' || action === 'equipment') {
            if (this.recipeTab === action) return;
            this.recipeTab = action;
        } else if (action.startsWith('select:')) {
            this.recipeSelection[this.recipeTab] = Number(action.slice(7));
        } else if (action === 'previous' || action === 'next') {
            const order = this.recipeOrder();
            const index = this.recipeSelection[this.recipeTab];
            const position = Math.max(0, order.findIndex((entry: any) => entry.index === index));
            const last = Math.floor((order.length - 1) / RECIPE_PAGE_SIZE) * RECIPE_PAGE_SIZE;
            const step = action === 'next' ? RECIPE_PAGE_SIZE : -RECIPE_PAGE_SIZE;
            const start = Math.floor(position / RECIPE_PAGE_SIZE) * RECIPE_PAGE_SIZE;
            this.recipeSelection[this.recipeTab] = order[Math.min(last, Math.max(0, start + step))].index;
        } else if (action === 'craft' && this.recipeTab === 'heroes') {
            const index = this.recipeSelection.heroes;
            if (index == null) return;
            this.craftBattleHero(C.heroes[index].id);
        }
        this.renderRecipes();
    }

    // ---------- 装备背包 ----------
    private makeEquipmentIcon(node: Node): Sprite {
        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        return sprite;
    }

    private paintEquipmentIcon(sprite: Sprite, item: any) {
        sprite.spriteFrame = this.equipmentFrames[battleEquipmentArtwork(item)] ?? null;
    }

    private drawSlot(slot: any, it: any, sel: boolean, drop: boolean) {
        const g: Graphics = slot.g;
        const w = slot.rect.w, h = slot.rect.h;
        g.clear();
        g.fillColor = hex(drop ? '#2a3a22' : '#1f131b'); g.roundRect(-w / 2, -h / 2, w, h, 12); g.fill();
        g.strokeColor = hex(drop ? '#7CFC6A' : sel ? '#ffe678' : '#5a3a48'); g.lineWidth = 3; g.roundRect(-w / 2, -h / 2, w, h, 12); g.stroke();
        slot.ico.active = !!it;
        if (it) this.paintEquipmentIcon(slot.artwork, it);
    }
    private drawBagSell() {
        const { g, rect: { w, h } } = this.panels.bagSell;
        const active = this.bdrag?.moved && this.bdrag.overSell;
        g.clear();
        g.fillColor = hex(active ? '#672f36' : '#241a24');
        g.roundRect(-w / 2, -h / 2, w, h, 12); g.fill();
        g.strokeColor = hex(active ? '#ffab9b' : '#72505f'); g.lineWidth = 2;
        g.roundRect(-w / 2, -h / 2, w, h, 12); g.stroke();
        g.fillColor = hex('#f3dfda');
        g.roundRect(-10, 11, 20, 19, 3); g.fill();
        g.roundRect(-13, 31, 26, 3, 1); g.fill();
        g.roundRect(-4, 34, 8, 3, 1); g.fill();
        g.strokeColor = hex(active ? '#672f36' : '#241a24'); g.lineWidth = 2;
        for (const x of [-5, 0, 5]) {
            g.moveTo(x, 15); g.lineTo(x, 26);
        }
        g.stroke();
    }
    private renderBag() {
        const s = this.state;
        const P = this.panels;
        const dropSlot = this.bdrag && this.bdrag.moved ? this.bdrag.overSlot : -1;
        s.bag.forEach((it: any, i: number) => {
            this.drawSlot(P.bagSlots[i], it, this.bagSel === i, dropSlot === i && dropSlot !== this.bdrag.slot);
        });
        setText(P.bagHeadCount, R.bagCount(s) + ' / ' + C.rules.bagSize);
        const held = this.bdrag?.item;
        P.bagSellPrice.node.active = Boolean(held);
        if (held) setText(P.bagSellPrice, '+' + R.equipmentSalePrice(held) + ' 金币');
        const preview = dropSlot >= 0 ? R.previewEquipmentMerge(held, s.bag[dropSlot]) : null;
        const selected = preview ?? (this.bagSel == null ? null : s.bag[this.bagSel]);
        const description = selected ? equipmentDesignDescription(battleEquipmentArtwork(selected)) : '点击装备查看属性';
        setText(P.bagDetailName, (preview ? '合成预览 · ' : '') + R.itemName(selected));
        setText(P.bagDetail, description);
        this.drawBagSell();
    }
    private drawGhost(it: any) {
        if (it) this.paintEquipmentIcon(this.panels.ghostArtwork, it);
    }

    private buildLevelReward() {
        const P = this.panels;
        const button = mkNode('PendingRewards', this.hud, 112, 44);
        placeCenter(button, 472, 129);
        const glow = mkNode('Glow', button);
        const g = glow.addComponent(Graphics);
        g.strokeColor = hex('#ecd6ff'); g.lineWidth = 3;
        g.roundRect(-56, -23, 112, 46, 11); g.stroke();
        const face = this.panelBg('Face', button, 106, 40, hex('#42345f'), hex('#d9bcff'), 2, 9).node;
        P.rewardButton = button;
        P.rewardButtonFace = face;
        P.rewardGlow = glow.addComponent(UIOpacity);
        P.rewardCount = mkLabel('Count', face, '', { size: 17, color: '#fff1ca' });
        P.rewardFlight = this.panelBg('FlyingCard', this.hud, 24, 32, hex('#7853aa'), hex('#ecd6ff'), 2, 5).node;
        mkLabel('Mark', P.rewardFlight, '✦', { size: 15, color: '#fff1ca' });
        button.active = false;
        P.rewardFlight.active = false;

        const choices = this.mask('LevelRewardChoices');
        const surface = new Pen(choices.getComponent(Graphics)!);
        surface.rectFill(0, 0, L.W, L.H, hex('#1e233b'));
        for (let y = 20; y < L.H; y += 88) {
            surface.line(0, y, L.W, y + 145, hex('#778dbc', 0.10), 1);
            surface.line(0, y, L.W, y - 145, hex('#778dbc', 0.08), 1);
        }
        surface.line(54, 233, 486, 233, hex('#63818f'), 1.2);
        const title = mkLabel('RewardTitle', choices, '', { size: 33, color: '#ffdfad' });
        placeCenter(title.node, 270, 200);
        P.levelSubtitle = mkLabel('RewardSubtitle', choices, '选择一张奖励卡', { size: 17, color: '#c8d9e8' });
        placeCenter(P.levelSubtitle.node, 270, 251);
        P.levelTitle = title;
        P.levelCards = Array.from({ length: 3 }, (_, i) => {
            const node = mkNode('LevelCard' + i, choices, 150, 326);
            placeTL(node, 35 + 160 * i, 296);
            const g = node.addComponent(Graphics);
            const glyph = mkLabel('Emblem', node, '', { size: 47 });
            glyph.node.setPosition(0, 84, 0);
            const name = mkLabel('Name', node, '', { size: 17, color: '#ffebcf', w: 132, h: 44, wrap: true });
            name.overflow = Label.Overflow.SHRINK;
            name.node.setPosition(0, 19, 0);
            const desc = mkLabel('Description', node, '', { size: 15, w: 122, h: 128, wrap: true, lh: 21, bold: false });
            desc.overflow = Label.Overflow.SHRINK;
            desc.node.setPosition(0, -69, 0);
            const portraitNode = mkNode('TargetPortrait', node);
            portraitNode.setPosition(0, -203, 0);
            const portrait = portraitNode.addComponent(Sprite);
            portrait.sizeMode = Sprite.SizeMode.CUSTOM;
            return { node, g, glyph, name, desc, portrait, id: '' };
        });
        const refresh = this.panelBg('Refresh', choices, 152, 49, hex('#303b52'), hex('#7895a3'), 2, 10).node;
        placeTL(refresh, 34, 848);
        const refreshText = mkLabel('Label', refresh, '', { size: 16, color: '#eaf8fb' });
        P.levelRefresh = refresh;
        P.levelRefreshText = refreshText;
        P.levelDetailsButton = this.makeLevelTool(choices, 'Details', 'details', 776);
        P.levelPeekButton = this.makeLevelTool(choices, 'Peek', 'eye', 848);
        P.levelChoices = choices;
    }

    private makeLevelTool(parent: Node, name: string, kind: 'details' | 'eye', y: number) {
        const { node, g } = this.panelBg(name, parent, 54, 49, hex('#303b52'), hex('#7895a3'), 2, 10);
        placeTL(node, 452, y);
        g.strokeColor = hex('#eaf8fb'); g.lineWidth = 2.5;
        if (kind === 'details') {
            g.circle(-3, 3, 8); g.stroke();
            g.moveTo(3, -3); g.lineTo(11, -11); g.stroke();
        } else {
            g.moveTo(-14, 0); g.quadraticCurveTo(0, 16, 14, 0); g.quadraticCurveTo(0, -16, -14, 0); g.close(); g.stroke();
            g.fillColor = hex('#eaf8fb'); g.circle(0, 0, 4); g.fill();
        }
        return node;
    }

    private renderLevelChoices() {
        const s = this.state, P = this.panels;
        const showDetails = this.levelRewardPress?.action === 'details';
        const tier = s.buffChoices[0]?.tier;
        const boss = s.status === 'buff';
        const canRefresh = R.canRefreshLevelReward(s);
        const starReward = s.status === 'herobuff';
        const title = boss ? 'Boss 奖励' : starReward ? '升星奖励' : '击杀奖励';
        P.levelRefresh.active = !starReward;
        setText(P.levelTitle, title + (tier ? ' · ' + tier + ' 阶' : ''));
        setText(P.levelSubtitle, boss ? '选择一张卡，进入下一波' : '选择一张奖励卡');
        setText(P.levelRefreshText, canRefresh ? '刷新 · 1 次' : s.levelRewardRefreshes ? '候选不足' : '已刷新');
        P.levelRefreshText.color = hex(canRefresh ? '#eaf8fb' : '#a2a9b6');
        for (const [i, card] of P.levelCards.entries()) {
            const buff = s.buffChoices[i];
            card.node.active = Boolean(buff);
            if (!buff) continue;
            card.id = buff.id;
            const style = LEVEL_CARD_DETAILS[buff.id];
            const color = style?.color ?? '#e4c2a6';
            const g: Graphics = card.g;
            g.clear();
            g.fillColor = hex(showDetails ? '#252b3d' : '#302a46');
            g.roundRect(-75, -163, 150, 326, 13); g.fill();
            g.fillColor = hex(color, showDetails ? 0.08 : 0.14);
            g.roundRect(-69, 46, 138, 110, 8); g.fill();
            g.strokeColor = hex(color, 0.82); g.lineWidth = 2;
            g.roundRect(-75, -163, 150, 326, 13); g.stroke();
            g.moveTo(-61, -7); g.lineTo(61, -7); g.stroke();
            setText(card.glyph, buff.glyph ?? style?.glyph ?? buff.name.charAt(0));
            card.glyph.color = hex(color, showDetails ? 0.45 : 1);
            const targetUid = starReward ? s.heroBuffUid : buff.targetUid;
            const target = targetUid == null ? null : s.cells[R.findHeroByUid(s, targetUid)];
            card.portrait.node.active = !!target;
            if (target) this.setGuidePortrait({ sprite: card.portrait, id: target.heroId, size: 65 });
            setText(card.name, target ? buff.name + '\n给 ' + R.HERO[target.heroId].name : buff.name);
            const description = showDetails ? buff.detail ?? style?.text ?? buff.desc : buff.desc;
            setText(card.desc, description + (showDetails && buff.oncePerRun ? '\n本局限领一次' : ''));
        }
    }

    private updateLevelReward(dt = 0) {
        const P = this.panels, s = this.state;
        const phase = s.status === 'killbuff' || s.status === 'buff' || s.status === 'herobuff' ? s.status : '';
        if (phase !== this.levelRewardView) {
            this.levelRewardView = phase;
            this.levelRewardPress = null;
            this.levelPeekTouch = null;
            this.levelPeekInspect = null;
            if (phase) {
                P.bag.active = false;
                this.bagOpen = false;
                P.ghost.active = false;
                this.bdrag = null;
                this.recipePanel.active = false;
                this.ptr = null;
                this.touchUI = null;
                this.view.dragFrom = null;
                this.view.dragPos = null;
                this.view.dropTarget = null;
                this.hideToast();
            }
            if (phase) this.renderLevelChoices();
        }
        P.levelChoices.active = Boolean(phase) && this.levelPeekTouch === null;
        const canClaim = this.started && !this.paused && s.status === 'playing' && s.pendingKillRewards > 0;
        P.rewardButton.active = canClaim;
        this.rewardFlightAge = Math.min(1, this.rewardFlightAge + dt);
        P.rewardFlight.active = canClaim && this.rewardFlightAge < 0.55;
        if (canClaim) {
            this.rewardButtonAge += dt;
            const pulse = Math.sin(this.rewardButtonAge * 4);
            P.rewardGlow.opacity = Math.round(125 + pulse * 85);
            P.rewardButtonFace.setPosition(0, pulse * 2, 0);
            setText(P.rewardCount, '卡牌 ×' + s.pendingKillRewards);
        }
        if (P.rewardFlight.active) {
            const t = this.rewardFlightAge / 0.55;
            placeCenter(P.rewardFlight, 464 + 8 * t - 48 * Math.sin(Math.PI * t), 57 + 72 * t);
            P.rewardFlight.setScale(1 - 0.45 * t, 1 - 0.45 * t, 1);
        }
    }

    private levelRewardHit(p: { x: number; y: number }): string {
        const P = this.panels;
        if (!P.levelChoices.active) return '';
        if (inRect(p, this.nodeRect(P.levelPeekButton))) return 'peek';
        if (inRect(p, this.nodeRect(P.levelDetailsButton))) return 'details';
        if (P.levelRefresh.active && inRect(p, this.nodeRect(P.levelRefresh))) return R.canRefreshLevelReward(this.state) ? 'refresh' : '';
        for (const card of P.levelCards) if (card.node.active && inRect(p, this.nodeRect(card.node))) return 'choose:' + card.id;
        return '';
    }

    private endLevelRewardTouch(id: number, p?: { x: number; y: number }) {
        if (this.levelPeekTouch === id) {
            this.levelPeekTouch = null;
            this.levelPeekInspect = null;
            this.updateLevelReward();
            return;
        }
        if (this.levelPeekInspect?.id === id) {
            const cell = this.levelPeekInspect.cell;
            this.levelPeekInspect = null;
            if (p && cell === this.cellAt(p)) {
                this.state.selected = this.state.cells[cell] ? cell : null;
                this.updateUnitDetails();
            }
            return;
        }
        const press = this.levelRewardPress;
        if (!press || press.id !== id) return;
        this.levelRewardPress = null;
        if (press.action === 'details') {
            this.renderLevelChoices();
            return;
        }
        if (!p || press.action !== this.levelRewardHit(p)) return;
        if (press.action === 'refresh') {
            if (R.refreshLevelReward(this.state)) this.renderLevelChoices();
        } else if (press.action.startsWith('choose:')) {
            const card = press.action.slice(7);
            if (this.state.status === 'buff') R.chooseBuff(this.state, card);
            else if (this.state.status === 'herobuff') R.chooseHeroCard(this.state, card);
            else R.chooseKillReward(this.state, card);
        }
        this.updateLevelReward();
    }

    // ---------- buff ----------
    private finishIfNeeded() {
        if(this.ended) return this.settlement;
        this.recordExploration();
        this.ended=true;
        const rewards=this.settlement=battleSettlement(this.runWaves,this.runLucky);
        const wallet=this.shopBook.save.wallet;
        wallet.gold+=rewards.gold;
        wallet.recruit+=rewards.recruit;
        wallet.legend+=rewards.legend;
        this.meta.points=(this.meta.points||0)+rewards.experience;
        // Trophy, lucky and wheel points are credited during the battle.
        this.saveMeta(this.meta);
        setText(this.homeGold,String(wallet.gold));
        return rewards;
    }
    private showEnd() {
        const s=this.state,P=this.panels,win=s.status==='victory';
        this.audio.play(win?'victory':'defeat',.55);
        const rewards=this.finishIfNeeded()!;
        setText(P.endTitle,win?'胜利 · 游戏结果':'游戏结果');
        setText(P.endWave,String(rewards.waves));
        setText(P.endReason,win?'守住了全部 '+C.rules.totalWaves+' 波':s.defeatReason);
        const seconds=Math.floor(s.time);
        setText(P.endStats,'冰霜哨站 · 用时 '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' · 击杀 '+s.stats.kills);
        for(const key of Object.keys(P.endRewards))setText(P.endRewards[key],String((rewards as any)[key]));
        P.end.active=true;
    }
    private newGame() {
        this.runWaves=0;this.runLucky=0;this.settlement=undefined;
        this.recordedKills = 0;
        this.recordedEvents = new WeakSet<object>();
        this.state = R.createGame({
            metaPopBonus: R.metaBonusFromPoints(this.meta.points),
            heroLevel: C.meta.startingUnitLevel,
            minionLevel: C.meta.startingUnitLevel,
            minionLevels: this.recruitBook.save.minionLevels,
            heroLevels: this.recruitBook.save.heroLevels,
            relicBonuses: this.relicBook.bonuses(),
        });
        this.ended = false; this.paused = false;
        this.rewardFlightAge = 1;
        this.rewardButtonAge = 0;
        this.killRewardPop = 0;
        const P = this.panels;
        P.end.active = false;
        P.pause.active = false;
        this.recipePanel.active = false;
        this.recipeTab = 'heroes';
        this.recipeSelection = { heroes: null, equipment: null };
        this.recipeTouchX = null;
        P.bag.active = false;
        P.ghost.active = false;
        this.hideToast();
        this.bagOpen = false;
        this.ptr = null; this.bdrag = null; this.bagSel = null;
        this.state.selected = null;
        this.inspectedUid = null; this.inspectedAbility = null;
        this.unitDetails.summary.active = false; this.unitDetails.tooltip.active = false;
        this.view.dragFrom = null; this.view.dragPos = null; this.view.dropTarget = null;
        this.updateLevelReward();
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
        if (this.levelRewardView) {
            const id = ev.getID();
            if (this.levelPeekTouch !== null) {
                if (id !== this.levelPeekTouch && this.levelPeekInspect === null) {
                    this.levelPeekInspect = { id, cell: this.cellAt(p) };
                }
            } else if (this.levelRewardPress === null) {
                const action = this.levelRewardHit(p);
                if (action === 'peek') {
                    this.levelPeekTouch = id;
                    this.updateLevelReward();
                } else if (action) {
                    this.levelRewardPress = { id, action };
                    if (action === 'details') this.renderLevelChoices();
                }
            }
            return;
        }
        this.touchUI = null;
        this.recipeTouchX = null;

        // 模态面板
        if(this.relicPage.active) {
            this.touchUI=this.relicActionAt(p);
            this.relicTouch={id:ev.getID(),y:p.y,scroll:this.relicScroll,moved:false};
            return;
        }
        if(this.activity.active) {
            this.touchUI=this.activityActionAt(p);
            this.activityTouch={id:ev.getID(),x:p.x,y:p.y,scroll:this.activityScroll,moved:false};
            return;
        }
        if(this.pass.active) {
            this.touchUI=this.passActionAt(p);
            this.passTouch={id:ev.getID(),y:p.y,scroll:this.passScroll,moved:false};
            return;
        }
        if(this.recruit.active) { this.touchUI=this.recruitActionAt(p); return; }
        if (this.shop.active) {
            this.touchUI=this.shopActionAt(p);
            this.shopTouch={id:ev.getID(),y:p.y,scroll:this.shopScroll,moved:false};
            return;
        }
        if (this.exploration.active) {
            this.touchUI = this.explorationActionAt(p);
            this.explorationTouch = {id:ev.getID(),y:p.y,scroll:this.explorationScroll,moved:false};
            return;
        }
        if (this.guide.active) { this.touchUI = this.guideActionAt(p); return; }
        if (this.home.active) {
            this.touchUI = this.homeActionAt(p);
            return;
        }
        if (P.end.active) {
            if (inRect(p, this.nodeRect(P.again))) this.touchUI = 'again';
            else if (inRect(p, this.nodeRect(P.endHome))) this.touchUI = 'returnHome';
            return;
        }
        if (P.pause.active) {
            if (inRect(p, this.nodeRect(P.resume))) this.touchUI = 'resume';
            else if (inRect(p, this.nodeRect(P.restart))) this.touchUI = 'restart';
            else if (inRect(p, this.nodeRect(P.pauseHome))) this.touchUI = 'returnHome';
            return;
        }
        if (!this.ptr && !this.bdrag && P.rewardButton.active && inRect(p, this.nodeRect(P.rewardButton))) {
            this.touchUI = 'openKillReward';
            this.rewardTouchId = ev.getID();
            return;
        }
        if (this.recipePanel.active) {
            this.touchUI = inRect(p, RECIPE_PANEL_RECT) ? this.recipeActionAt(p) : 'recipeOutside';
            if (inRect(p, RECIPE_RAIL)) this.recipeTouchX = p.x;
            return;
        }

        // 背包装备拖拽
        if (P.bag.active) {
            if (inRect(p, this.nodeRect(P.bagClose))) { this.touchUI = 'bagClose'; return; }
            const bi = this.bagSlotAt(p);
            if (bi >= 0) {
                if (s.bag[bi]) {
                    this.bdrag = { slot: bi, item: s.bag[bi], x: p.x, y: p.y, moved: false, overSlot: -1, overSell: false };
                    this.renderBag();
                }
                return;
            }
            if (!inRect(p, this.nodeRect(P.bag))) this.touchUI = 'bagOutside';
            return;
        }

        const detail = this.unitDetailHit(p);
        if (detail) { this.touchUI = detail; return; }
        const quickHero = this.quickHeroButtons.find(button => button.node.active && inRect(p, this.nodeRect(button.node)));
        if (quickHero) { this.touchUI = 'quickHero:' + quickHero.heroId; return; }

        // 格子操作按钮
        const ca = this.hits.ca;
        if (ca && this.hudRefs.caBox.active) {
            if (ca.merge && inRect(p, ca.merge)) { this.touchUI = 'merge'; return; }
            if (ca.sell && inRect(p, ca.sell)) { this.touchUI = 'sell'; return; }
            if (ca.box && inRect(p, ca.box)) return;
        }

        // HUD 按钮
        const refs = this.hudRefs;
        if (inRect(p, refs.pause)) { this.touchUI = 'pause'; return; }
        if (inRect(p, refs.recipe)) { this.touchUI = 'recipe'; return; }
        if (inRect(p, refs.summon)) { this.touchUI = 'summon'; return; }
        if (inRect(p, refs.bag)) { this.touchUI = 'bag'; return; }

        // 棋盘指针：点击 / 拖动
        if (!this.started || this.paused) return;
        const i = this.cellAt(p);
        this.ptr = { x: p.x, y: p.y, cell: i, moved: false };
    }
    private touchUI: string | null = null;
    private rewardTouchId: number | null = null;

    private onTouchMove(ev: EventTouch) {
        if (this.levelRewardView) return;
        const p = this.stagePoint(ev);
        if(this.relicPage.active) {
            const touch=this.relicTouch;
            if(touch&&touch.id===ev.getID()&&this.relicModal==='none'&&touch.y>=204&&touch.y<790) {
                const diff=touch.y-p.y;
                if(Math.abs(diff)>6)touch.moved=true;
                if(touch.moved){this.relicScroll=Math.max(0,Math.min(this.relicMax,touch.scroll+diff));this.positionRelicList();}
            }
            return;
        }
        if(this.activity.active) {
            const touch=this.activityTouch;
            if(touch&&touch.id===ev.getID()&&(this.activityMode==='lucky'||this.activityMode==='wheelRewards')) {
                const horizontal=this.activityMode==='lucky';
                if((horizontal&&touch.y>=300&&touch.y<640)||(!horizontal&&touch.y>=200&&touch.y<780)) {
                    const diff=horizontal?touch.x-p.x:touch.y-p.y;
                    if(Math.abs(diff)>6)touch.moved=true;
                    if(touch.moved){this.activityScroll=Math.max(0,Math.min(this.activityMax,touch.scroll+diff));this.positionActivityList();}
                }
            }
            return;
        }
        if(this.pass.active) {
            const touch=this.passTouch;
            if(touch&&touch.id===ev.getID()&&touch.y>=263&&touch.y<879) {
                const diff=touch.y-p.y;
                if(Math.abs(diff)>6) touch.moved=true;
                if(touch.moved) {
                    this.passScroll=Math.max(0,Math.min(this.passMax,touch.scroll+diff));
                    this.positionPassList();
                }
            }
            return;
        }
        if(this.recruit.active) return;
        if(this.shop.active) {
            const touch=this.shopTouch;
            if(touch&&touch.id===ev.getID()&&touch.y>=219&&touch.y<879) {
                const diff=touch.y-p.y;
                if(Math.abs(diff)>6) touch.moved=true;
                if(touch.moved) {
                    this.shopScroll=Math.max(0,Math.min(this.shopMax,touch.scroll+diff));
                    this.positionShopList();
                }
            }
            return;
        }
        if(this.exploration.active) {
            const touch=this.explorationTouch;
            if(touch&&touch.id===ev.getID()&&touch.y>=243&&touch.y<790) {
                const diff=touch.y-p.y;
                if(Math.abs(diff)>6) touch.moved=true;
                if(touch.moved) {
                    this.explorationScroll=Math.max(0,Math.min(this.explorationMax,touch.scroll+diff));
                    this.positionExplorationList();
                }
            }
            return;
        }
        const s = this.state;
        if (this.bdrag) {
            const d = this.bdrag;
            if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) > 8) {
                d.moved = true;
                this.drawGhost(d.item);
                this.panels.ghost.active = true;
            }
            if (d.moved) {
                placeCenter(this.panels.ghost, p.x, p.y);
                const slot = this.bagSlotAt(p);
                d.overSlot = slot >= 0 && slot !== d.slot ? slot : -1;
                d.overSell = this.panels.bag.active && inRect(p, this.panels.bagSell.rect);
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
        this.audio.unlock();
        const p = this.stagePoint(ev);
        const s = this.state;
        const P = this.panels;
        if (this.levelRewardView) { this.endLevelRewardTouch(ev.getID(), p); return; }
        if(this.relicPage.active) {
            const touch=this.relicTouch,action=this.touchUI;
            this.relicTouch=undefined;this.touchUI=null;
            if(touch&&touch.id===ev.getID()&&!touch.moved&&action&&action===this.relicActionAt(p))this.handleRelicAction(action);
            return;
        }
        if(this.activity.active) {
            const touch=this.activityTouch,action=this.touchUI;
            this.activityTouch=undefined;this.touchUI=null;
            if(touch&&touch.id===ev.getID()&&!touch.moved&&action&&action===this.activityActionAt(p))this.handleActivityAction(action);
            return;
        }
        if(this.pass.active) {
            const touch=this.passTouch,action=this.touchUI;
            this.passTouch=undefined;this.touchUI=null;
            if(touch&&touch.id===ev.getID()&&!touch.moved&&action&&action===this.passActionAt(p)) this.handlePassAction(action);
            return;
        }
        if(this.recruit.active) {
            const action=this.touchUI;this.touchUI=null;
            if(action&&action===this.recruitActionAt(p)) this.handleRecruitAction(action);
            return;
        }
        if(this.shop.active) {
            const touch=this.shopTouch,action=this.touchUI;
            this.shopTouch=undefined;this.touchUI=null;
            if(touch&&touch.id===ev.getID()&&!touch.moved&&action&&action===this.shopActionAt(p)) this.handleShopAction(action);
            return;
        }
        if(this.exploration.active) {
            const touch=this.explorationTouch, action=this.touchUI;
            this.explorationTouch=undefined; this.touchUI=null;
            if(touch&&touch.id===ev.getID()&&!touch.moved&&action&&action===this.explorationActionAt(p)) this.handleExplorationAction(action);
            return;
        }
        if (this.guide.active) {
            const action = this.touchUI;
            this.touchUI = null;
            if (action && action === this.guideActionAt(p)) this.handleGuideAction(action.slice(6));
            return;
        }
        if (this.home.active) {
            const action = this.touchUI;
            this.touchUI = null;
            if (action && action === this.homeActionAt(p)) this.handleUI(action);
            return;
        }
        if (this.touchUI === 'openKillReward') {
            this.touchUI = null;
            if (this.rewardTouchId === ev.getID() && P.rewardButton.active && inRect(p, this.nodeRect(P.rewardButton))) {
                R.openKillReward(s);
                this.updateLevelReward();
            }
            this.rewardTouchId = null;
            return;
        }
        if (this.recipePanel.active && !P.end.active && !P.pause.active) {
            const action = this.touchUI;
            const swipeStart = this.recipeTouchX;
            this.touchUI = null;
            this.recipeTouchX = null;
            if (action === 'recipeOutside' && !inRect(p, RECIPE_PANEL_RECT)) {
                this.handleRecipeAction('close');
            } else if (swipeStart !== null && Math.abs(p.x - swipeStart) > 36) {
                this.handleRecipeAction(p.x < swipeStart ? 'next' : 'previous');
            } else if (action && action === this.recipeActionAt(p)) {
                this.handleRecipeAction(action);
            }
            return;
        }
        if (this.bdrag) {
            const d = this.bdrag; this.bdrag = null;
            P.ghost.active = false;
            this.view.dropTarget = null;
            if (!P.bag.active || s.status !== 'playing' || s.bag[d.slot] !== d.item) {
                this.renderBag();
                return;
            }
            if (!d.moved) {
                this.bagSel = d.slot;
                this.renderBag();
                return;
            }
            const slot = this.bagSlotAt(p);
            if (inRect(p, P.bagSell.rect)) {
                const selected = this.bagSel == null ? null : s.bag[this.bagSel];
                const res = R.sellEquipment(s, d.slot);
                if (res.ok) {
                    const index = selected ? s.bag.indexOf(selected) : -1;
                    this.bagSel = index < 0 ? null : index;
                    this.toast('出售装备 +' + res.gold + ' 金币');
                    this.updateHud();
                }
            } else if (slot >= 0) {
                const j = slot;
                if (j !== d.slot) {
                    if (s.bag[j]) {
                        const res = R.mergeBag(s, d.slot, j);
                        if (res.ok) { this.bagSel = j; this.toast('合成成品装备'); }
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
                    if (res.ok) { this.toast(res.merged ? '已合成并装备成品' : '装备成功'); this.bagSel = null; }
                }
            }
            this.renderBag();
            return;
        }
        if (this.touchUI) {
            const a = this.touchUI; this.touchUI = null;
            if (a.startsWith('quickHero:')) {
                const heroId = a.slice('quickHero:'.length);
                const button = this.quickHeroButtons.find(entry => entry.node.active && entry.heroId === heroId);
                if (button && inRect(p, this.nodeRect(button.node))) this.craftBattleHero(heroId);
                return;
            }
            if (a.startsWith('unitAbility:')) {
                if (a === this.unitDetailHit(p) && a !== 'unitAbility:panel') {
                    const index = Number(a.slice('unitAbility:'.length));
                    this.inspectedAbility = Number.isNaN(index) || this.inspectedAbility === index ? null : index;
                    this.updateUnitDetails();
                }
                return;
            }
            if (a === 'merge' || a === 'sell') {
                const hit = this.hits.ca?.[a];
                if (!hit || !inRect(p, hit)) return;
            }
            if (a === 'bagOutside') {
                if (!inRect(p, this.nodeRect(P.bag))) this.handleUI('bagClose');
                return;
            }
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
        this.updateUnitDetails();
    }

    private onTouchCancel(ev: EventTouch) {
        this.explorationTouch=undefined;
        this.shopTouch=undefined;
        this.passTouch=undefined;this.activityTouch=undefined;this.relicTouch=undefined;
        if (this.levelRewardView) { this.endLevelRewardTouch(ev.getID()); return; }
        this.view.dragFrom = null; this.view.dropTarget = null; this.view.dragPos = null; this.ptr = null;
        if (this.bdrag) {
            this.bdrag = null;
            this.panels.ghost.active = false;
            this.renderBag();
        }
        this.touchUI = null;
        this.recipeTouchX = null;
        void ev;
    }

    private handleUI(a: string) {
        this.audio.play('ui_click', .21);
        const s = this.state;
        const P = this.panels;
        if (a === 'homeClose') { this.homeModal.active = false; return; }
        if (a === 'homeGuide') a = 'openGuide';
        if (a === 'homeExplore' || a === 'homeTasks') { this.openExploration(); return; }
        if (a === 'homePass') { this.openPass(); return; }
        if (a === 'homeLucky' || a === 'homeWheel') { this.openActivity(a==='homeLucky'?'lucky':'wheel'); return; }
        if (a === 'homeShop') { this.openShop(); return; }
        if (a === 'homeTreasure') { this.openRelics(); return; }
        if (a === 'homeRecruit') { this.openRecruit('normal'); return; }
        if (a.startsWith('home')) { this.showHomeInfo(a); return; }
        if (a === 'assault') {
            this.newGame();
            this.home.active = false;
            this.started = true;
            this.audio.setBattle(true);
            return;
        }
        if (a === 'openGuide') {
            this.home.active = false;
            this.guide.active = true;
            this.guideArmedIndex = null;
            return;
        }
        if (a === 'returnHome') {
            this.finishIfNeeded();
            this.newGame();
            this.started = false;
            this.audio.setBattle(false);
            setText(this.homePoints, this.homePointsText());
            setText(this.homeLevel, 'Lv.' + this.recruitBook.level('h_bloodblade',true));
            this.home.active = true;
            return;
        }
        if (a === 'again') { this.newGame(); return; }
        if (a === 'resume') { this.paused = false; P.pause.active = false; return; }
        if (a === 'restart') { this.finishIfNeeded(); this.newGame(); return; }
        if (a === 'bagClose') { P.bag.active = false; this.bagOpen = false; return; }
        if (a === 'merge') {
            if (s.selected == null) return;
            const res = R.mergeCell(s, s.selected);
            if (res.ok) { this.toast('合成出 ' + R.MINION[res.id].name); this.audio.play('summon', .42); }
            this.updateCellActions();
            this.updateUnitDetails();
            return;
        }
        if (a === 'sell') {
            if (s.selected == null) return;
            const res = R.sellMinion(s, s.selected);
            if (res.ok) this.toast('售出 +' + res.price + ' 金币');
            this.updateCellActions();
            return;
        }
        if (a === 'pause') {
            if (!this.started || this.ended) return;
            this.paused = true;
            setText(P.pauseMeta, this.metaText());
            P.pause.active = true;
            return;
        }
        if (a === 'recipe') {
            if (!this.started) return;
            s.selected = null;
            this.recipePanel.active = true;
            this.updateCellActions();
            this.recipeSelection[this.recipeTab] = null;
            this.renderRecipes();
            return;
        }
        if (a === 'summon') {
            if (!this.started || this.paused) return;
            const res = R.summon(s);
            if (res.ok) {
                this.audio.play('summon', .32);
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
            P.bag.active = true; this.bagOpen = true;
            return;
        }
    }

    // =====================================================================
    //  主循环
    // =====================================================================
    update(dt: number) {
        this.audio.tick(dt);
        if(this.relicPage.active)return;
        if(this.activity.active){this.updateActivity(dt);return;}
        if(this.pass.active) {
            this.passTick-=dt;
            if(this.passTick<=0) {
                this.passTick=1;
                if(this.passBook.refresh()) { this.saveMeta(this.meta);this.passScroll=0;this.renderPass(); }
                else this.updatePassClock();
            }
            if(this.passNoticeAge>0) {
                this.passNoticeAge-=dt;
                if(this.passNoticeAge<=0&&this.passNotice) this.passNotice.active=false;
            }
            return;
        }
        if(this.recruit.active) return;
        if(this.shop.active) {
            this.shopTick-=dt;
            if(this.shopTick<=0) {
                this.shopTick=1;
                if(this.shopBook.refreshDay()) { this.saveMeta(this.meta); this.renderShop(); }
                else this.updateShopClock();
            }
            if(this.shopMessageAge>0) {
                this.shopMessageAge-=dt;
                if(this.shopMessageAge<=0) {
                    this.shopMessageLabel!.node.active=false;
                    const badge=this.shop.getChildByName('ShopMessage');
                    if(badge) badge.active=false;
                }
            }
            return;
        }
        if(this.exploration.active) {
            this.explorationRefresh-=dt;
            if(this.explorationRefresh<=0) { this.explorationRefresh=1; this.updateExplorationClock(); }
            return;
        }
        if (this.home.active) {
            this.homeAge += dt;
            this.homeActors.forEach((actor,i) => placeCenter(actor.node, actor.x, actor.y + Math.sin(this.homeAge*3.8+i*1.1)*1.8));
        }
        if (this.demo && this.guide.active && this.guideDetail.active) {
            this.drawGuideBattle(Math.min(dt, 0.1));
            this.audio.observeBattle(this.demo.battle.state);
            return;
        }
        if (!this.state || !this.started) return;
        const s = this.state;
        dt = Math.min(0.1, dt);
        if (this.started && !this.paused && s.status === 'playing') {
            let remain = dt * this.speed;
            while (remain > 0) { const step = Math.min(0.05, remain); R.update(s, step); remain -= step; }
            this.audio.observeBattle(s);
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
        this.updateHud(dt);
        if (this.recipePanel.active && this.recipeStateSignature() !== this.recipeSig) this.renderRecipes();
        if (this.panels.bag.active && !this.bdrag) {
            const sig = s.bag.map((b: any) => (b ? b.uid : 0)).join(',') + '|' + this.bagSel;
            if (sig !== this.bagSig) { this.bagSig = sig; this.renderBag(); }
        }
    }

}

function cellAt0(self: any, p: { x: number; y: number }) { return self.cellAt(p); }
