// 在电脑上假装成一部手机, 检查版面和主要功能。先 npm run build, 再: node scripts/check-phone.mjs
// 截图存到 screenshots/ (不会上传到 GitHub)。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const results = [];
function check(name, ok, extra = '') {
  results.push(ok);
  console.log(`${ok ? '通过' : '失败'}  ${name}${extra ? '  → ' + extra : ''}`);
}

mkdirSync('screenshots', { recursive: true });
const server = await preview({ preview: { port: 4173, host: '127.0.0.1' }, logLevel: 'silent' });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'msedge' });

// 新加坡现在的日期 (用来对照 app 显示的 "今天")
const sg = new Date(Date.now() + 8 * 3600 * 1000);
const sgToday = { y: sg.getUTCFullYear(), m: sg.getUTCMonth() + 1, d: sg.getUTCDate() };

async function openPhone(width, height, timezoneId) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
    timezoneId,
  });
  const page = await context.newPage();
  const requests = [];
  const errors = [];
  page.on('request', (r) => requests.push(r.url()));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url);
  await page.waitForSelector('.day.today');
  return { context, page, requests, errors };
}

const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

// ── 1. 普通安卓手机大小, 手机时区故意设成美国 ──
{
  const { context, page, requests, errors } = await openPhone(360, 780, 'America/Los_Angeles');

  const todayNum = await page.textContent('.day.today .num');
  const title = await page.textContent('[data-el="title"]');
  const todayTitle = `${sgToday.y}年${sgToday.m}月${sgToday.d}日`;
  check(
    '手机时区设成美国, "今天" 还是新加坡的日期',
    Number(todayNum) === sgToday.d && title === todayTitle,
    title,
  );
  check('没有左右滚动 (360 宽)', await noSideScroll(page));
  check('功能还没做好的大按钮都藏起来', (await page.locator('.big-btn').count()) === 0);
  await page.screenshot({ path: 'screenshots/1-main-360.png', fullPage: true });
  await page.screenshot({ path: 'screenshots/1-main-360-first-screen.png' });

  // 选年月: 去 2026 年 12 月, 点 23 号
  await page.tap('[data-act="pick"]');
  await page.waitForSelector('dialog.picker[open]');
  await page.screenshot({ path: 'screenshots/2-picker-360.png' });
  const steps = 2026 - sgToday.y;
  for (let i = 0; i < Math.abs(steps); i++) await page.tap(`dialog.picker [data-year="${steps > 0 ? 1 : -1}"]`);
  await page.tap('dialog.picker [data-month="12"]');
  check('选年月以后跳到 2026年12月', (await page.textContent('[data-el="title"]')).startsWith('2026年12月'));
  await page.tap('.day[data-d="23"]');
  check('顶部显示选中那天的完整日期', (await page.textContent('[data-el="title"]')) === '2026年12月23日');
  const detail = (await page.innerText('[data-el="detail"]')).replace(/\s+/g, ' ');
  const expected = [
    '农历十一月(大)十五',
    '丙午年',
    '属马',
    '庚子月',
    '辛未日',
    '安床 架马 祭祀',
    '作灶 安门 造桥 开市 安葬',
    '冲牛(乙丑,42岁)煞西',
    '路旁土',
    '危执位',
    '福神:西北',
    '喜神:西南',
    '财神:正东',
    '合:马 猪 兔',
    '冲:牛',
    '害:鼠',
  ];
  const missing = expected.filter((t) => !detail.includes(t));
  check('2026-12-23 的内容全部显示正确', missing.length === 0, missing.join(' | '));
  const cellText = async (d) => (await page.innerText(`.day[data-d="${d}"] .sub`)).trim();
  check(
    '格子: 7 大雪, 9 冬月, 22 冬至, 23 十五',
    (await cellText(7)) === '大雪' && (await cellText(9)) === '冬月' && (await cellText(22)) === '冬至' && (await cellText(23)) === '十五',
  );
  const colors = await page.evaluate(() => {
    const color = (d) => getComputedStyle(document.querySelector(`.day[data-d="${d}"] .num`)).color;
    return { sun: color(6), sat: color(5), weekday: color(8) };
  });
  check('星期日红色, 星期六绿色', colors.sun === 'rgb(163, 15, 23)' && colors.sat === 'rgb(11, 107, 43)', JSON.stringify(colors));
  const bottom = await page.evaluate(() => Math.round(document.querySelector('.row.zodiac').getBoundingClientRect().bottom + window.scrollY));
  check('2026-12-23 整天的内容一个画面看得完 (360x780, 宜有 20 项)', bottom <= 780, `到 ${bottom}px`);
  await page.screenshot({ path: 'screenshots/3-dec-2026-360.png', fullPage: true });

  // 箭头
  await page.tap('[data-act="next"]');
  check('按右箭头到 2027年1月', (await page.textContent('[data-el="title"]')) === '2027年1月23日');
  await page.tap('[data-act="prev"]');
  await page.tap('[data-act="prev"]');
  check('按左箭头到 2026年11月', (await page.textContent('[data-el="title"]')) === '2026年11月23日');

  // 滑动
  const swipe = (fromX, toX) =>
    page.evaluate(
      ([x1, x2]) => {
        const grid = document.querySelector('[data-el="grid"]');
        const touch = (x) => new Touch({ identifier: 1, target: grid, clientX: x, clientY: 200 });
        grid.dispatchEvent(new TouchEvent('touchstart', { touches: [touch(x1)], changedTouches: [touch(x1)], bubbles: true }));
        grid.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [touch(x2)], bubbles: true }));
      },
      [fromX, toX],
    );
  await swipe(300, 80);
  check('往左滑到下个月', (await page.textContent('[data-el="title"]')) === '2026年12月23日');
  await swipe(80, 300);
  check('往右滑到上个月', (await page.textContent('[data-el="title"]')) === '2026年11月23日');

  // 春节那个月 (有除夕、春节、立春)
  await page.tap('[data-act="pick"]');
  await page.tap('dialog.picker [data-year="1"]');
  await page.tap('dialog.picker [data-month="2"]');
  await page.tap('.day[data-d="6"]');
  check('没有左右滚动 (2027年2月)', await noSideScroll(page));
  await page.screenshot({ path: 'screenshots/4-feb-2027-360.png', fullPage: true });

  // 今天按钮
  await page.tap('[data-act="today"]');
  check(
    '按 "今天" 回到今天',
    (await page.textContent('[data-el="title"]')) === todayTitle &&
      (await page.locator('.day.today.selected').count()) === 1,
  );

  // 不连去别的网站
  const outside = requests.filter((r) => !r.startsWith(url));
  check('没有连去任何别的网站', outside.length === 0, outside.join(', '));
  check('浏览器没有报错', errors.length === 0, errors.join(' | '));

  // 离线
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('.day.today');
  await page.tap('[data-act="next"]');
  const offlineDetail = await page.innerText('[data-el="detail"]');
  check('断网以后重新打开, 照样能用', offlineDetail.includes('农历') && offlineDetail.includes('宜'));
  await context.setOffline(false);

  // 自动更新: 假装发布了新版本
  const swPath = 'dist/sw.js';
  const original = readFileSync(swPath, 'utf8');
  try {
    await page.tap('.day[data-d="2"]'); // 选一个不是今天的日子, 更新后应该还停在这里
    const before = await page.innerText('[data-el="title"]');
    await page.evaluate(() => (window.__notReloaded = true));
    writeFileSync(swPath, original.replace(/const VERSION = "[0-9a-f]+"/, 'const VERSION = "test-new-version"'));
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await page.waitForFunction(() => window.__notReloaded !== true, null, { timeout: 15000 });
    await page.waitForSelector('.day.selected');
    const caches = await page.evaluate(() => caches.keys());
    const after = await page.innerText('[data-el="title"]');
    check('发布新版本后, 页面自己换成新版本', caches.length === 1 && caches[0] === 'nongminli-test-new-version', caches.join(', '));
    check('更新后还停在刚才看的那一天', before === after, `${before} / ${after}`);
  } catch (e) {
    check('发布新版本后, 页面自己换成新版本', false, String(e));
  } finally {
    writeFileSync(swPath, original);
  }
  await context.close();
}

// ── 2. 很窄的手机 ──
{
  const { context, page } = await openPhone(320, 640, 'Asia/Singapore');
  check('没有左右滚动 (320 宽)', await noSideScroll(page));
  const pickerFits = await (async () => { await page.tap('[data-act="pick"]'); const ok = await page.evaluate(() => { const d = document.querySelector("dialog.picker").getBoundingClientRect(); return [...document.querySelectorAll("dialog.picker button")].every((b) => { const r = b.getBoundingClientRect(); return r.left >= d.left && r.right <= d.right; }) && document.querySelector("dialog.picker .year").getBoundingClientRect().width >= 70; }); await page.screenshot({ path: "screenshots/5-picker-320.png" }); await page.tap("dialog.picker [data-close]"); return ok; })();
  check("选年月的窗口里按钮都放得下 (320 宽)", pickerFits);
  const fits = await page.evaluate(() => {
    const bar = document.querySelector('.topbar').getBoundingClientRect();
    return [...document.querySelectorAll('.topbar button')].every((b) => {
      const r = b.getBoundingClientRect();
      return r.left >= bar.left && r.right <= bar.right && b.scrollWidth <= b.clientWidth + 1;
    });
  });
  check('顶部四个按钮都放得下 (320 宽)', fits);
  await page.screenshot({ path: 'screenshots/5-main-320.png' });
  await context.close();
}

// ── 3. 大手机 ──
{
  const { context, page } = await openPhone(412, 915, 'Asia/Singapore');
  check('没有左右滚动 (412 宽)', await noSideScroll(page));
  await page.screenshot({ path: 'screenshots/6-main-412.png' });
  await context.close();
}

await browser.close();
await server.close();

const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed} 项通过, ${failed} 项失败`);
process.exit(failed ? 1 : 0);
