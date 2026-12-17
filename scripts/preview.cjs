'use strict';

// Use from a persistent Node session. No server, session export or files of slides.
const { chromium } = require('playwright-core');
const { performance } = require('node:perf_hooks');
const ms = start => Math.round((performance.now() - start) * 10) / 10;

async function launchBrowser(channel) {
  const { existsSync } = require('node:fs');
  const candidates = channel === 'chrome' ? [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
  ] : [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
  ];
  const executablePath = require('node:os').platform() === 'win32' && candidates.find(existsSync);
  const choice = executablePath ? {executablePath} : {channel};
  return chromium.launch({ ...choice, headless: false, chromiumSandbox: true });
}

async function open(channel = 'chrome') {
  if (!['chrome', 'msedge'].includes(channel)) throw Error('请选择 chrome 或 msedge。');
  const start = performance.now();
  const browser = await launchBrowser(channel);
  try {
    const context = await browser.newContext({
      acceptDownloads: false, viewport: { width: 1380, height: 920 }
    });
    const page = await context.newPage();
    const launchMs = ms(start);
    await page.goto('https://i.chaoxing.com/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    return { browser, context, page, launchMs, readyMs: ms(start) };
  } catch {
    await browser.close();
    throw Error('登录页加载失败，请检查网络。');
  }
}

async function verify(page, title) {
  const url = new URL(page.url());
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.chaoxing.com') || !title?.trim())
    throw Error('请先进入指定学习通章节。');
  const header = page.locator('#mainid .prev_title:visible');
  if (await header.count() !== 1 || (await header.innerText({timeout:1500})).trim() !== title)
    throw Error('未确认当前章节标题，停止操作。');
}

async function locate(page, title) {
  await verify(page, title);
  const frames = await Promise.all(page.frames().map(async f => {
    if (f === page.mainFrame() || !/^https:\/\/[a-z0-9.-]+\.chaoxing\.com\//i.test(f.url()) ||
        await f.title().catch(() => '') !== '文档') return;
    const el = await f.frameElement();
    try {
      const box = await el.boundingBox();
      if (box && box.width >= 300 && box.height >= 150) return { f, box };
    } finally { await el.dispose(); }
  }));
  const matches = frames.filter(Boolean);
  if (matches.length !== 1) throw Error('未定位到唯一文档预览框，请检查加载状态和展示方式。');
  const { f, box } = matches[0];
  const screen = await page.evaluate(() => ({ width:innerWidth, height:innerHeight }));
  const x = Math.ceil(Math.max(0, box.x)), y = Math.ceil(Math.max(0, box.y));
  const width = Math.floor(Math.min(box.x + box.width, screen.width)) - x;
  const height = Math.floor(Math.min(box.y + box.height, screen.height)) - y;
  if (width < box.width * 0.95 || height < box.height * 0.95)
    throw Error('请先把文档预览框移到浏览器可见区域。');
  const clip = { x, y, width, height };
  const pages = await f.locator('img').evaluateAll(imgs => imgs.flatMap(img => {
    const r = img.getBoundingClientRect();
    if (r.width < 300 || r.height < 140) return [];
    const label = img.parentElement?.innerText.trim();
    if (!/^\d+$/.test(label)) return [];
    return [{number:Number(label), top:r.top, bottom:r.bottom,
      ready:img.complete && img.naturalWidth > 0}];
  }));
  if (!pages.length) throw Error('未识别到带页码的图片预览，请检查可见文字或改用手动预览。');
  const area = p => Math.max(0, Math.min(p.bottom, height) - Math.max(0, p.top));
  const current = pages.reduce((a,b) => area(b) > area(a) ? b : a);
  if (area(current) < 100) throw Error('预览区没有清晰可见的页面。');
  return { f, clip, pages, current };
}

// One normal wheel movement in the viewer, never a click on the chapter controls.
async function readPage(page, title, number) {
  if (number !== undefined && (!Number.isInteger(number) || number < 1))
    throw Error('每次只能指定一个正整数页码。');
  const start = performance.now();
  let state = await locate(page, title);
  const target = number ?? state.current.number;
  const item = state.pages.find(p => p.number === target);
  if (!item) throw Error('未找到指定页码，未滚动。');
  if (number !== undefined && Math.abs(item.top) > 3) {
    const { x, y, width, height } = state.clip;
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.wheel(0, Math.round(item.top));
  }
  if (!item.ready || (number !== undefined && Math.abs(item.top) > 3)) {
    await state.f.waitForFunction(n => Array.from(document.images).some(img => {
      const r = img.getBoundingClientRect();
      return img.parentElement?.innerText.trim() === String(n) &&
        img.complete && img.naturalWidth > 0 && r.width >= 300 &&
        r.top < innerHeight / 3 && r.bottom > innerHeight / 2;
    }), target, {timeout:4500}).catch(() => {});
    state = await locate(page, title);
  }
  if (state.current.number !== target || !state.current.ready)
    throw Error('指定页还未正常显示，已停止，请手动核对页码。');
  const locatedMs = ms(start);
  const t = performance.now();
  const png = await page.screenshot({clip:state.clip, timeout:5000});
  const screenshotMs = ms(t);
  const after = await locate(page, title);
  if (after.f !== state.f || after.current.number !== target ||
      !after.current.ready || Math.abs(after.current.top - state.current.top) > 2 ||
      Object.keys(after.clip).some(k => after.clip[k] !== state.clip[k]))
    throw Error('预览区域发生变化，请确认画面稳定后重试。');
  return { png, info: { page:target, locatedMs, screenshotMs, totalMs:ms(start) } };
}

module.exports = { open, readPage };
