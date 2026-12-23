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
  const bigButtons = await page.locator('[data-el="buttons"] .big-btn').allInnerTexts();
  check('只有做好的大按钮出现 (现在是: 更多, 黄道吉日查询)', bigButtons.join(',') === '更多,黄道吉日查询', bigButtons.join(','));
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
    '无极老母娘圣诞',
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

  // ── 更多 ──
  await page.tap('[data-feature="more"]');
  await page.waitForSelector('.more-view:not([hidden]) .time-block');
  const moreText = (await page.innerText('[data-el="more"]')).replace(/\s+/g, ' ');
  const moreExpected = [
    '2026年12月23日', '早子时 00:00–00:59', '戊子时', '晚子时 23:00–23:59', '庚子时', '冲马(壬午)煞南',
    '勾陈（黑道日）凶', '壁水獝（北方玄武）吉', '辛不合酱主人不尝', '未不服药毒气入肠', '厨灶厕 外西南', '要安', '月煞 月虚 月害 四击 勾陈',
    '小寒', '2027年1月5日 星期二 22:10', '还有 13 天', '12月23日 十一月十五', '无极老母娘圣诞',
  ];
  const moreMissing = moreExpected.filter((t) => !moreText.includes(t));
  check('更多: 2026-12-23 的内容全部显示正确', moreMissing.length === 0, moreMissing.join(' | '));
  check('更多: 13 个时辰', (await page.locator('.time-block').count()) === 13 && (await page.locator('.time-chip').count()) === 13);
  check('更多: 没有左右滚动', await noSideScroll(page));
  check('更多: 月历藏起来了', !(await page.locator('[data-el="grid"]').isVisible()));
  await page.screenshot({ path: 'screenshots/7-more-360.png', fullPage: true });
  await page.evaluate(() => document.querySelector('.card:nth-of-type(2)').scrollIntoView());
  await page.screenshot({ path: 'screenshots/7-more-day-360.png' });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.goBack(); // 手机的返回键
  check('更多: 按手机返回键回到月历, 还是同一天', (await page.locator('[data-el="grid"]').isVisible()) && (await page.textContent('[data-el="title"]')) === '2026年12月23日');
  await page.tap('[data-feature="more"]');
  await page.tap('.back-btn');
  await page.waitForSelector('[data-el="grid"]');
  check('更多: 按 "返回" 回到月历', await page.locator('[data-el="grid"]').isVisible());
  // 看今天时标出现在的时辰
  await page.tap('[data-act="today"]');
  await page.tap('[data-feature="more"]');
  const sgHour = new Date(Date.now() + 8 * 3600 * 1000).getUTCHours();
  const nowIndex = sgHour === 23 ? 12 : Math.floor((sgHour + 1) / 2);
  const marked = await page.evaluate(() => [...document.querySelectorAll('.time-block')].map((b, i) => (b.classList.contains('now') ? i : -1)).filter((i) => i >= 0));
  check('更多: 看今天时标出现在的时辰 (手机时区是美国也照新加坡时间)', marked.length === 1 && marked[0] === nowIndex, `标了第 ${marked.join(',')} 个, 应该是第 ${nowIndex} 个`);
  await page.screenshot({ path: 'screenshots/8-more-today-360.png' });
  await page.goBack();
  await page.tap('[data-act="pick"]');
  for (let i = 0; i < Math.abs(steps); i++) await page.tap(`dialog.picker [data-year="${steps > 0 ? 1 : -1}"]`);
  await page.tap('dialog.picker [data-month="12"]');
  await page.tap('.day[data-d="23"]');

  // ── 黄道吉日查询 ──
  await page.tap('[data-feature="search"]');
  await page.waitForSelector('.search-view:not([hidden]) .search-form');
  const defaults = await page.evaluate(() => ({
    kind: document.querySelector('.seg .on')?.textContent,
    activity: document.querySelector('.activity-btn')?.textContent.trim(),
    year: document.querySelector('.year-step span')?.textContent,
    month: document.querySelector('.month-chips .on')?.textContent,
    dates: [...document.querySelectorAll('.result')].map((r) => Number(r.dataset.y) * 10000 + Number(r.dataset.m) * 100 + Number(r.dataset.d)),
  }));
  const todayNumber = sgToday.y * 10000 + sgToday.m * 100 + sgToday.d;
  check('查询: 一打开是 宜 / 嫁娶 / 今年 / 全年', defaults.kind === '宜' && defaults.activity === '嫁娶' && defaults.year === `${sgToday.y}年` && defaults.month === '全年', JSON.stringify({ ...defaults, dates: undefined }));
  check('查询: 默认只显示今天和以后的日子', defaults.dates.every((d) => d >= todayNumber), `${defaults.dates.length} 天`);
  check('查询: 没有左右滚动', await noSideScroll(page));
  await page.screenshot({ path: 'screenshots/9-search-360.png' });
  // 换到 2026 年, 也显示过去的日子: 头三个应该和旧 app 一样
  for (let i = 0; i < Math.abs(steps); i++) await page.tap(`.year-step [data-year="${steps > 0 ? 1 : -1}"]`);
  if (await page.locator('.past-btn[aria-pressed="false"]').count()) await page.tap('.past-btn');
  const first3 = await page.evaluate(() => [...document.querySelectorAll('.result .r-date')].slice(0, 3).map((r) => r.textContent.trim()));
  check('查询: 宜嫁娶 2026 全年, 头三个和旧 app 一样', first3.join('|') === '2026年1月5日 星期一|2026年1月7日 星期三|2026年1月8日 星期四', first3.join('|'));
  check('查询: 查的事项有标出来', (await page.locator('.result').first().locator('mark').innerText()) === '嫁娶');
  await page.screenshot({ path: 'screenshots/9-search-results-360.png' });
  // 换事项、类别、月份
  await page.tap('.activity-btn');
  await page.waitForSelector('dialog.activity-picker[open]');
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'screenshots/9-search-activities-360.png' });
  const pickerOk = await page.evaluate(() => { const d = document.querySelector('dialog.activity-picker').getBoundingClientRect(); return [...document.querySelectorAll('.activity-grid button')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= d.left && r.right <= d.right && b.scrollWidth <= b.clientWidth + 1; }); });
  check('查询: 选事项的窗口里按钮都放得下', pickerOk);
  await page.tap('dialog.activity-picker [data-activity="开市"]');
  await page.tap('.seg [data-kind="ji"]');
  await page.tap('.month-chips [data-month="12"]');
  const jiDays = await page.evaluate(() => [...document.querySelectorAll('.result')].map((r) => Number(r.dataset.d)));
  const countText = (await page.innerText('.result-count')).replace(/\s+/g, ' ');
  check('查询: 忌 开市 2026年12月 有 23 号', jiDays.includes(23) && countText.includes('忌「开市」') && countText.includes(`${jiDays.length}`), countText);
  // 点结果 → 那一天 → 回到结果
  await page.evaluate(() => document.querySelector('.result[data-d="23"]').scrollIntoView({ block: 'center' }));
  const scrollBefore = await page.evaluate(() => Math.round(window.scrollY));
  await page.tap('.result[data-d="23"]');
  await page.waitForSelector('[data-el="grid"]');
  check('查询: 点结果打开那一天', (await page.textContent('[data-el="title"]')) === '2026年12月23日' && (await page.locator('.day.selected[data-d="23"]').count()) === 1);
  check('查询: 月历上有 "回到查询结果" 的按钮', await page.locator('.result-back').isVisible());
  await page.screenshot({ path: 'screenshots/9-search-day-360.png' });
  await page.tap('.result-back');
  await page.waitForSelector('.search-view:not([hidden]) .result');
  const scrollAfter = await page.evaluate(() => Math.round(window.scrollY));
  check('查询: 回到结果时, 条件和位置都还在', (await page.innerText('.result-count')).includes('开市') && Math.abs(scrollAfter - scrollBefore) <= 2, `${scrollBefore} / ${scrollAfter}`);
  await page.goBack(); // 手机返回键 → 月历
  check('查询: 手机返回键回到月历, 没有 "回到查询结果" 的按钮', (await page.locator('[data-el="grid"]').isVisible()) && !(await page.locator('.result-back').isVisible()));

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
