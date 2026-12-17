'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { readPage } = require('../scripts/preview.cjs');

// Local fixtures only. Fulfil every browser request in memory, without signing in.
test('single visible slide and input guards', async t => {
  const browser = await chromium.launch({
    channel: process.env.TEST_BROWSER || 'chrome', chromiumSandbox:true, headless:true
  });
  t.after(() => browser.close());
  const context = await browser.newContext({ serviceWorkers:'block', acceptDownloads:false });
  const page = await context.newPage();
  const origin = 'https://demo.chaoxing.com';
  const image = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300"><rect width="480" height="300" fill="green"/></svg>');
  const viewer = '<title>文档</title><style>body{margin:0}img{display:block}</style>' +
    [1,2,3].map(n => '<div><img src="' + image + '">' + n + '</div>').join('');
  const outer = '<div id="mainid"><div class="prev_title">Demo</div>' +
    '<iframe width="530" height="340" src="/viewer"></iframe></div>';
  await context.route('**/*', route => {
    const url = route.request().url();
    if (url !== origin + '/' && url !== origin + '/viewer') return route.abort();
    return route.fulfill({contentType:'text/html; charset=utf-8',
      body: url.endsWith('/viewer') ? viewer : outer});
  });
  await page.goto(origin);
  await assert.rejects(readPage(page,'Other',1), /标题/);
  await assert.rejects(readPage(page,'Demo',[1,2]), /正整数/);
  await assert.rejects(readPage(page,'Demo',4), /未找到/);
  assert.equal((await readPage(page,'Demo')).info.page,1);
  const result = await readPage(page,'Demo',2);
  assert.equal(result.info.page,2);
  assert.equal(result.png.subarray(1,4).toString(),'PNG');
  assert.ok(result.png.readUInt32BE(16) < page.viewportSize().width);
  await page.locator('iframe').evaluate(el => {el.style.display='none'});
  await assert.rejects(readPage(page,'Demo',1), /未定位/);
});
