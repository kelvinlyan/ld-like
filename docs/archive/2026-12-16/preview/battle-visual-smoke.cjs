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
        await page.goto('http://127.0.0.1:7456/', { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => !!window.System && !!document.querySelector('#GameCanvas'));
        await page.evaluate(async () => {
            const cc = await System.import('cc');
            window.getGame = () => cc.director.getScene()?.getChildByName('Canvas')?.getComponent('GameController');
        });
        await page.waitForFunction(() => window.getGame()?.hudRefs.bagIcon?.spriteFrame, undefined, { timeout: 60000 });
        const rect = await page.locator('#GameCanvas').boundingBox();
        const scale = Math.min(rect.width / 540, rect.height / 960);
        const ox = rect.x + (rect.width - 540 * scale) / 2;
        const oy = rect.y + (rect.height - 960 * scale) / 2;
        const tap = (x, y) => page.touchscreen.tap(ox + x * scale, oy + y * scale);
        await tap(270, 785);
        await page.evaluate(() => {
            const game = window.getGame();
            const s = game.state;
            s.cells[8] = { kind: 'minion', id: 'w_bow', units: [1, 2].map(uid => ({ uid, cd: 99, silence: 0, attacks: 0 })) };
            s.cells[9] = { kind: 'hero', heroId: 'h_ranger', uid: 3, cd: 99, silence: 0, mana: 0, equips: [{ uid: 4, tier: 'low', base: 'e_scope' }] };
            s.bag[0] = { uid: 5, tier: 'low', base: 'e_bow' };
            s.bag[1] = { uid: 6, tier: 'low', base: 'e_feather' };
            s.bag[2] = { uid: 7, tier: 'high', parts: ['e_bow', 'e_energy'], affix: 'crit' };
            s.buffs.range = 1;
            s.nextUid = 50;
        });
        const getCircles = () => page.evaluate(() => {
            const game = window.getGame();
            const circles = [];
            game.drawAttackRange({ circleFill: (x, y, radius) => circles.push({ x, y, radius }), circleStroke() {} });
            return { circles, selected: game.state.selected };
        });
        assert.deepEqual((await getCircles()).circles, []);
        await tap(236, 472);
        const minion = await getCircles();
        assert.equal(minion.selected, 8);
        assert.deepEqual(minion.circles.map(circle => circle.radius), [256, 256]);
        assert.equal(minion.circles[1].x - minion.circles[0].x, 28);
        await page.screenshot({ path: path.join(__dirname, 'minion-attack-range-preview.png') });

        await tap(304, 472);
        const hero = await getCircles();
        assert.equal(hero.selected, 9);
        assert.equal(hero.circles.length, 1);
        assert.ok(Math.abs(hero.circles[0].radius - (4.2 + 0.5 + 0.4) * 64) < 1e-6);
        await page.screenshot({ path: path.join(__dirname, 'hero-attack-range-preview.png') });
        await tap(304, 472);
        assert.deepEqual((await getCircles()).circles, []);

        await tap(445, 884);
        const equipment = await page.evaluate(() => {
            const game = window.getGame();
            const slotArts = game.panels.bagSlots.map(slot => slot.artwork.parts);
            return {
                open: game.panels.bag.active,
                badge: game.equipmentFrames.indexOf(game.hudRefs.bagIcon.spriteFrame),
                bow: game.equipmentFrames.indexOf(slotArts[0][0].sprite.spriteFrame),
                fallback: slotArts[1][0].label.string,
                high: slotArts[2].map(part => game.equipmentFrames.indexOf(part.sprite.spriteFrame)),
            };
        });
        assert.deepEqual(equipment, { open: true, badge: 11, bow: 2, fallback: '羽', high: [2, 4] });
        await page.screenshot({ path: path.join(__dirname, 'battle-bag-preview.png') });
        assert.deepEqual(errors, []);
        console.log('Cocos preview passed: new equipment artwork, bag sprites, minion stack, equipped hero, deselection, and live range modifiers.');
    } finally {
        await browser.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
