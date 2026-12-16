const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');

(async () => {
    const browser = await chromium.launch({
        executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
        headless: true,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
    try {
        const page = await browser.newPage({ viewport: { width: 540, height: 960 }, hasTouch: true, isMobile: true });
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('console', msg => {
            if (msg.type() === 'error' && /装备图标|recipe|GameController/i.test(msg.text())) errors.push(msg.text());
        });
        await page.goto('http://127.0.0.1:7456/', { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => !!window.System && !!document.querySelector('#GameCanvas'));
        await page.evaluate(async () => {
            const cc = await System.import('cc');
            window.findRecipeController = () => cc.director.getScene()?.getChildByName('Canvas')?.getComponent('GameController');
        });
        await page.waitForFunction(() => window.findRecipeController()?.equipmentFrames.length === 27, undefined, { timeout: 60000 });
        const canvas = page.locator('#GameCanvas');
        const rect = await canvas.boundingBox();
        const scale = Math.min(rect.width / 540, rect.height / 960);
        const origin = { x: rect.x + (rect.width - 540 * scale) / 2, y: rect.y + (rect.height - 960 * scale) / 2 };
        const point = (x, y) => ({ x: Math.round(origin.x + x * scale), y: Math.round(origin.y + y * scale) });
        const tap = (x, y) => { const p = point(x, y); return page.touchscreen.tap(p.x, p.y); };
        const state = () => page.evaluate(() => {
            const game = window.findRecipeController();
            return { started: game.started, open: game.recipePanel.active, tab: game.recipeTab, selected: game.recipeSelection,
                units: game.state.cells.map(c => c?.heroId).filter(Boolean), summons: game.state.stats.summons,
                bitmap: game.equipmentFrames[0].originalSize.width, clip: game.equipmentFrames[0].rect.width };
        });
        await tap(270, 785);
        assert.equal((await state()).started, true);
        await tap(95, 875);
        assert.equal((await state()).open, true);
        await tap(155, 812);
        assert.equal((await state()).selected.heroes, 1);
        await page.evaluate(() => {
            const game = window.findRecipeController();
            const materials = Object.keys(game.state.cells[0]?.recipe ?? { o_wind: 1, b_ice: 1, p_cross: 1 });
            materials.forEach((id, i) => {
                game.state.cells[i] = { kind: 'minion', id, units: [{ uid: game.state.nextUid++, cd: 0, silence: 0, attacks: 0 }] };
            });
        });
        await page.waitForFunction(() => window.findRecipeController().recipeActions.some(action => action.id === 'craft'));
        await page.screenshot({ path: path.join(__dirname, 'recipe-heroes-preview.png') });
        await tap(424, 716);
        assert.deepEqual((await state()).units, ['h_ranger']);
        await tap(398, 915);
        assert.equal((await state()).tab, 'equipment');
        await tap(511, 821);
        assert.equal((await state()).selected.equipment, 6);
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(413, 823)] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(212, 823)] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        assert.equal((await state()).selected.equipment, 12);
        await tap(511, 821);
        assert.equal((await state()).selected.equipment, 18);
        await tap(230, 823);
        assert.equal((await state()).selected.equipment, 20);

        await page.screenshot({ path: path.join(__dirname, 'recipe-equipment-preview.png') });
        const atlasState = await state(); console.log('Atlas sample', atlasState.bitmap, atlasState.clip); assert.equal(atlasState.bitmap, 192); assert.equal(atlasState.clip, 192);
        await tap(47, 916);
        assert.equal((await state()).open, false);
        await tap(270, 883);
        assert.equal((await state()).summons, 1);
        assert.deepEqual(errors, []);
        console.log('Cocos preview passed: heroes, crafting, equipment tabs, paging, swipe, sprites, close and summon.');
    } finally {
        await browser.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
