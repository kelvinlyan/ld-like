# 肉鸽塔防 —— Cocos Creator 3.8.5 工程

这是一个 **Cocos Creator 3.8.5** 工程，由竖屏肉鸽塔防浏览器版（`roguelike-td`）移植而来。
游戏使用 Cocos 的场景、节点和组件运行（Canvas、Camera、Sprite、Label、Graphics、UITransform 等），不是把原来的 `index.html` 放进 WebView。

- 项目 uuid：`5951542e-15f5-4112-8da7-2c87dd44e3d4`（与仓库初始工程一致）
- 引擎版本：Cocos Creator 3.8.5
- 屏幕方向：竖屏，设计分辨率 **1080 × 1920**（宽高同时适配，效果接近浏览器版的等比完整显示）

## 用 Cocos Creator 打开和预览

1. 安装 Cocos Creator **3.8.5**（Cocos Dashboard → 编辑器 → 安装 3.8.5）。
2. 如果拿到的是压缩包，先解压。压缩包根目录就是工程文件（`assets`、`settings`、`package.json` 等）。如果要放进已有的本地仓库，把这些内容解压到仓库根目录即可，压缩包里没有 `.git`。
3. 在 Cocos Dashboard 中选择「打开项目」，选中本工程根目录（包含 `package.json` 的那一层）。第一次打开时编辑器会生成 `library/`、`temp/` 等目录，这些目录已被 `.gitignore` 忽略。
4. 在「资源管理器」中打开 `assets/scenes/Main.scene`。
5. 点击编辑器顶部的「预览」，选择浏览器预览。建议把预览窗口调成竖屏比例（例如 540 × 960 或 1080 × 1920）。
6. 点击「开始游戏」进入战斗。底部按钮为「神话」「召唤」「装备」。

## 目录结构

```
assets/
  scenes/Main.scene          主场景：Canvas + UI 相机 + GameController 组件
  scripts/GameController.ts  表现层与交互层（绘制、界面、触摸操作）
  scripts/game/Config.ts     数值与内容配置（由浏览器版 js/config.js 移植）
  scripts/game/Logic.ts      游戏规则逻辑（由浏览器版 js/logic.js 移植）
  resources/bg.png           背景图（由浏览器版的背景与路径绘制结果导出）
  resources/units/*.png      12 个小兵 + 6 个英雄的透明 PNG（与浏览器版 assets/units 完全一致）
settings/v2/packages/        工程设置（project.json 中设置了 1080 × 1920 设计分辨率）
tests/                       规则测试与自动对局脚本
```

每个资源旁边都有对应的 `.meta` 文件，UUID 由项目 uuid 和资源路径生成，保持稳定。

## 与浏览器版的对应关系

| 浏览器版 | Cocos Creator 工程 | 说明 |
| --- | --- | --- |
| `js/config.js` | `assets/scripts/game/Config.ts` | 内容一致，只改成 ES 模块导出。标注「暂定」的数值仍然是暂定，并非已确认 |
| `js/logic.js` | `assets/scripts/game/Logic.ts` | 规则代码逐行移植，只改了模块导出方式。召唤、合成、神话合成、出售、移动、升级、升级 3 选 1、Boss 奖励、随机装备、装备合成与装备、精英、波次、胜负判定都在这里 |
| `js/render.js` | `assets/scripts/GameController.ts` + `assets/resources/bg.png` | 棋盘、怪物、Boss、特效、飘字等用 Graphics / Label / Sprite 绘制；背景和路径因为原版使用渐变，改为预先导出的背景图 |
| `js/main.js`、`index.html`、`css/style.css` | `assets/scripts/GameController.ts` | 开始界面、HUD、暂停、神话面板、装备背包、格子操作、升级 / Boss 三选一、结算等界面和交互 |
| `assets/units/*.png`（`js/unit-art.js` 为内嵌备份） | `assets/resources/units/*.png` | 小兵和英雄使用同一批 18 张 PNG，通过 resources 以 Sprite 显示 |
| `localStorage` 键 `roguelike-td-meta-v1` | `sys.localStorage`，同一个键 | 局外养成点存档 |
| `test/logic.test.js` 等 | `tests/` | 规则测试，只把引用改成编译后的 `tests/compiled/Logic.js` |

坐标说明：浏览器版逻辑画布是 540 × 960，左上角为原点、y 向下。Cocos 版内部沿用这套 540 × 960 坐标，再由 Stage 节点放大 2 倍，对应 1080 × 1920 的设计分辨率，所以布局比例与浏览器版一致。

## 运行规则测试

`tests/compiled/` 是由 `assets/scripts/game/Logic.ts` 和 `Config.ts` 编译出的 CommonJS 文件，供 Node 直接运行测试：

```bash
cd tests
node logic.test.js     # 规则测试
node autoplay.js       # 自动对局（使用 Math.random，每次结果不同）
node autoplay2.js
```

如果修改了 `Logic.ts` 或 `Config.ts`，可以重新编译：

```bash
tsc assets/scripts/game/Logic.ts assets/scripts/game/Config.ts --module commonjs --target es2019 --outDir tests/compiled --skipLibCheck
```

## 已知说明

- 怪物和 Boss 与浏览器版一样，用程序绘制。
- 字体使用系统字体（Noto Sans CJK SC / PingFang SC / Microsoft YaHei 等），不同系统上的字形和换行可能略有差别。
- 本工程已用 Cocos Creator 3.8.5 编辑器导入，并成功构建 web-mobile。构建结果能加载 `Main.scene`，开始界面、战斗和召唤后的新角色形象都能显示。调试构建会在画面左下角显示编辑器的性能统计，正式构建不会带这个面板。

## 设计案与参考图

- [docs/正式设计案.md](docs/正式设计案.md)：正式设计案（12 月 14 日修订稿）。标为「暂定」的数值和内容不是用户确认的规则。
- [docs/references/](docs/references/)：用户上传的参考图，以及每张图对应的说明。
