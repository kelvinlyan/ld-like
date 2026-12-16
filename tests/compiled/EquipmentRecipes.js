"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EQUIPMENT_RECIPES = exports.EQUIPMENT_ATLAS = exports.EQUIPMENT_MATERIALS = void 0;
exports.battleEquipmentArtwork = battleEquipmentArtwork;
exports.equipmentDesignDescription = equipmentDesignDescription;
exports.EQUIPMENT_MATERIALS = [
    { name: '剑', bonus: '基础攻击力加成 +5%' },
    { name: '长枪', bonus: '基础攻速加成 +5%' },
    { name: '弓', bonus: '暴击率 +5%' },
    { name: '戒指', bonus: '技能触发概率 +2%' },
    { name: '魔石', bonus: '大招消耗 −5 魔力' },
    { name: '盾', bonus: '受到控制的持续时间缩短 20%' },
];
// Atlas order: the six materials, followed by these recipes, left to right.
exports.EQUIPMENT_ATLAS = { columns: 6, stride: 196, inset: 2, size: 192 };
exports.EQUIPMENT_RECIPES = [
    { name: '饮血双刃', materials: [0, 0], effect: '每次击杀累计基础攻击力加成 +0.5%，最高 +80%。卸下后清零。' },
    { name: '裂心枪', materials: [0, 1], effect: '普攻额外造成相当于目标当前生命值 0.1% 的伤害。' },
    { name: '贯星弓', materials: [0, 2], effect: '大招也可以暴击。' },
    { name: '分锋魔戒', materials: [0, 3], effect: '普攻额外攻击 1 个目标，造成 60% 伤害。' },
    { name: '回响魔剑', materials: [0, 4], effect: '发动大招时有 16% 概率再发动 1 次。' },
    { name: '破晓剑盾', materials: [0, 5], effect: '每波开始后的前 5 秒，伤害量 +50%。' },
    { name: '疾风双枪', materials: [1, 1], effect: '使用大招后基础攻速加成 +50%，持续 3 秒。' },
    { name: '追风弩', materials: [1, 2], effect: '暴击后基础攻速加成 +20%，持续 1.5 秒。内置冷却 3 秒。' },
    { name: '复咏长枪', materials: [1, 3], effect: '发动技能时有 20% 概率再发动 1 次。' },
    { name: '汲魔枪', materials: [1, 4], effect: '每次普攻额外回复 1 点魔力。' },
    { name: '拒潮枪盾', materials: [1, 5], effect: '场上每有 1 个怪物，基础攻击力和基础攻速的加成各 +0.2%。' },
    { name: '鹰眼长弓', materials: [2, 2], effect: '射程 +1 格，远程单位的加成减半。' },
    { name: '碎星指环', materials: [2, 3], effect: '暴击伤害 +50%。' },
    { name: '雷鸣弓', materials: [2, 4], effect: '每第 3 次攻击向最多 3 个目标发射连锁闪电，造成 60% 伤害。' },
    { name: '缚影弓', materials: [2, 5], effect: '施加的控制持续时间 +20%。' },
    { name: '百相之匣', materials: [3, 3], effect: '从其余 20 种成品装备中随机获得 1 件。', random: true },
    { name: '晨辉魔戒', materials: [3, 4], effect: '每波开始时回复 10 点魔力。' },
    { name: '先锋徽戒', materials: [3, 5], effect: '自身纵向相邻单位的基础攻击力加成 +20%。' },
    { name: '双生魔晶', materials: [4, 4], effect: '大招所需魔力额外减少 10%。' },
    { name: '疾行战旗', materials: [4, 5], effect: '自身横向相邻单位的基础攻速加成 +10%。' },
    { name: '磐石双盾', materials: [5, 5], effect: '免疫控制，每波最多触发 1 次。' },
];
// Current battle equipment uses these artwork entries and keeps its existing effects.
const battleMaterialIndex = {
    e_stone: 0, e_feather: 1, e_bow: 2, e_scope: 3, e_energy: 4, e_bounty: 5,
};
function battleEquipmentArtwork(item) {
    var _a, _b, _c;
    if (item.tier === 'low')
        return (_b = battleMaterialIndex[(_a = item.base) !== null && _a !== void 0 ? _a : '']) !== null && _b !== void 0 ? _b : -1;
    const [first, second] = ((_c = item.parts) !== null && _c !== void 0 ? _c : []).map(id => battleMaterialIndex[id]);
    const recipe = exports.EQUIPMENT_RECIPES.findIndex(({ materials: [a, b] }) => (a === first && b === second) || (a === second && b === first));
    return recipe < 0 ? -1 : exports.EQUIPMENT_MATERIALS.length + recipe;
}
function equipmentDesignDescription(artwork) {
    const material = exports.EQUIPMENT_MATERIALS[artwork];
    if (material)
        return material.bonus;
    const recipe = exports.EQUIPMENT_RECIPES[artwork - exports.EQUIPMENT_MATERIALS.length];
    if (!recipe)
        return '';
    const [first, second] = recipe.materials;
    const inherited = first === second
        ? exports.EQUIPMENT_MATERIALS[first].bonus + '（×2）'
        : [exports.EQUIPMENT_MATERIALS[first].bonus, exports.EQUIPMENT_MATERIALS[second].bonus].join('，');
    return inherited + '\n' + recipe.effect;
}
