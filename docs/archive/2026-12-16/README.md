# 2026-12-16 开发归档

- [装备合成设计案](../../装备合成设计案.md)记录装备命名、21 种配方、结算规则及装备新术语。[首版](../equipment/装备合成设计案-首版.md)和[结算确认版](../equipment/装备合成设计案-结算确认版.md)保留当时的内容。
- [初版装备图标](../../temp/equipment-icons-v1/)保留剑与盾的棕底样图。[完整装备图标](../../temp/equipment-icons-v2/)包含 6 张绿底材料装备和 21 张红底成品配方图标。[装备图标总览](../../temp/装备图标总览.png)标注装备名称和合成材料。
- [传奇英雄设计案](../../传奇英雄设计案.md)记录大招的魔力消耗、普攻回魔和引灯回魔机制。战斗代码同时更新了基础攻击力、基础攻速及最终数值的结算顺序。
- [三选一设计案](../../三选一设计案.md)保存 21 张英雄卡和 20 张通用卡的原案。[三选一评审建议](三选一评审建议.md)保存后续讨论的首测建议。

## Cocos 本地预览记录

- [传奇英雄配方](preview/recipe-heroes-preview.png)和[装备配方](preview/recipe-equipment-preview.png)对应[配方测试脚本](preview/recipe-smoke.cjs)，覆盖页卡切换、装备翻页、英雄合成和关闭后继续召唤。
- [装备背包](preview/battle-bag-preview.png)、[英雄攻击范围](preview/hero-attack-range-preview.png)和[小兵攻击范围](preview/minion-attack-range-preview.png)对应[战斗界面测试脚本](preview/battle-visual-smoke.cjs)，覆盖新版图标、同格小兵、装备和增益的射程加成及取消选中。

测试脚本保留执行时的本地 Cocos 预览地址，以及当时使用的 Edge 和 Playwright 路径。规则测试通过 289 项。
