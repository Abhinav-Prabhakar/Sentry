// Run from the repository root with Playwright and Chrome installed.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await browser.newPage({ viewport: { width: 1300, height: 850 }, reducedMotion: 'reduce' });
    p.setDefaultTimeout(4500);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const click = (s) => p.locator(s).first().click();
    const act = (k) => click('[data-do="' + k + '"]');
    const nav = async (k) => {
      await click('.nav [data-view="' + k + '"]');
      await p.waitForSelector('.nav .active[data-view="' + k + '"]');
    };
    const value = (s) => p.locator(s).first().innerText();
    const download = async (cmd) => {
      const [file] = await Promise.all([p.waitForEvent('download'), act(cmd)]);
      return fs.readFileSync(await file.path());
    };
    await p.goto(pathToFileURL('index.html').href);
    assert.equal(await value('.kpi:last-child .pct'), '40');
    await p.selectOption('[name=region]', 'Europe');
    assert.equal(await value('.kpi:last-child .pct'), '8');
    await p.fill('.search input', 'Prague');
    assert.equal(await value('.kpi:last-child .pct'), '4');
    await p.selectOption('[name=days]', '7');
    await click('.trendcard .pill');
    await act('days/30');
    await act('reset');
    await click('.legend-map [data-do="level/High"]');
    await p.waitForSelector('dialog .row');
    await act('dismiss');
    await click('#dots g[role=button]');
    await p.waitForSelector('dialog .reportscore');
    await act('dismiss');
    await nav('map');
    await act('layer/density');
    await p.waitForSelector('.density-field path');
    await act('layer/sites');
    await click('#geo-world .geo-marker');
    await act('group');
    await click('dialog .row');
    await click('dialog [data-do^="locate/"]');
    await click('.close');
    await act('reset');
    await nav('assets');
    await p.waitForSelector('#globe');
    await act('next');
    assert.match(await value('.pager'), /9–16/);
    await nav('alerts');
    await click('.alertline .soft');
    await act('tab/Reviewed');
    assert.equal(await p.locator('.alertline').count(), 1);
    await p.reload();
    await act('tab/Reviewed');
    assert.equal(await p.locator('.alertline').count(), 1);
    await click('.alertline .soft');
    await nav('settings');
    await p.locator('input[type=range]').press('End');
    await click('#prefs button');
    await nav('alerts');
    assert.equal(await p.locator('.alertline').count(), 0);
    await nav('data');
    await click('.activity button');
    await p.waitForSelector('dialog .bar');
    await act('dismiss');
    const backup = await download('backup');
    assert.equal(JSON.parse(backup).assets.length, 40);
    await act('clear');
    await click('#confirm');
    await act('add');
    for (const [k, v] of Object.entries({
      name: 'A <west> & co',
      region: 'Andes',
      lon: '-71',
      lat: '-40',
      score: '85',
    }))
      await p.fill('#editor [name=' + k + ']', v);
    await click('#editor button');
    await click('.panel .row');
    await click('dialog [data-do^="edit/"]');
    await p.fill('#editor [name=score]', '91');
    await click('#editor button');
    await nav('overview');
    assert.equal(await value('.score b'), '91');
    await nav('map');
    await click('#geo-world .geo-marker');
    assert.equal(await value('.pname'), 'A <west> & co');
    await nav('reports');
    assert.match((await download('csv')).toString(), /A <west> & co,Andes,-40,-71,Wildfire,91/);
    await nav('assets');
    await click('.panel .row');
    await click('dialog [data-do^="edit/"]');
    await click('.danger');
    await click('dialog .solid');
    await nav('data');
    const upload = (buffer) =>
      p.setInputFiles('#upload', { name: 'example.json', mimeType: 'application/json', buffer });
    await upload(Buffer.from('{}'));
    await p.waitForSelector('#error:not(:empty)');
    const template = await download('template');
    await p.setInputFiles('#upload', { name: 'assets.csv', mimeType: 'text/csv', buffer: template });
    await click('#confirm');
    await p.waitForSelector('#workspace .row');
    await nav('data');
    await upload(backup);
    await click('#confirm');
    await p.waitForSelector('.pager');
    await p.setViewportSize({ width: 390, height: 840 });
    await nav('insights');
    await act('filters');
    assert.equal(await p.locator('.filters select:visible').count(), 4);
    await p.selectOption('.filters [name=days]', '30');
    await act('filters');
    assert.equal(await p.locator('.calendar button').count(), 30);
    await click('.calendar button');
    await act('dismiss');
    await nav('assets');
    await act('type/flood');
    await p.waitForSelector('.pager');
    await click('.avatar');
    await act('data');
    await p.waitForSelector('#upload');
    assert.deepEqual(errors, []);
    console.log('Passed workspace workflows');
  } finally {
    await browser.close();
  }
})();
