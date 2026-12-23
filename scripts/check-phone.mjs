// 在电脑上假装成一部手机, 检查版面和主要功能。先 npm run build, 再: node scripts/check-phone.mjs
// 截图存到 screenshots/ (不会上传到 GitHub)。天气用假的资料, 这样不用靠网络, 结果每次都一样。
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
const sgDate = (offsetDays = 0) => {
  const t = new Date(Date.now() + 8 * 3600 * 1000 + offsetDays * 86400 * 1000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};
const sgToday = sgDate();
const todayTitle = `${sgToday.y}年${sgToday.m}月${sgToday.d}日`;
const pad = (n) => String(n).padStart(2, '0');
const iso = (d, time = '00:00:00') => `${d.y}-${pad(d.m)}-${pad(d.d)}T${time}+08:00`;

// 假的天气资料, 格式和 data.gov.sg 的一样, 日期从今天算起
const fakeDay = {
  code: 0,
  data: { records: [{ date: iso(sgToday).slice(0, 10), updatedTimestamp: iso(sgToday, '06:30:00'), timestamp: iso(sgToday, '06:00:00'),
    general: { validPeriod: { start: iso(sgToday), end: iso(sgDate(1)) }, temperature: { high: 33, low: 25, unit: 'Degrees Celsius' }, forecast: { code: 'TL', text: 'Thundery Showers' } }, periods: [] }] },
  errorMsg: '',
};
const fakeOutlook = {
  code: 0,
  data: { records: [{ date: iso(sgToday).slice(0, 10), updatedTimestamp: iso(sgToday, '05:30:00'), timestamp: iso(sgToday, '05:00:00'),
    forecasts: [1, 2, 3, 4].map((n, i) => ({ day: 'x', timestamp: iso(sgDate(n)), temperature: { high: 32 + i, low: 24, unit: 'Degrees Celsius' },
      forecast: { code: 'x', summary: 'x', text: ['Partly Cloudy (Day)', 'Showers', 'Fair (Night)', 'Brand New Wording'][i] } })) }] },
  errorMsg: '',
};
const WEATHER_HOST = 'https://api-open.data.gov.sg/';

async function openPhone(width, height, timezoneId) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
    timezoneId,
  });
  await context.route(WEATHER_HOST + '**', (route) => {
    const body = route.request().url().includes('four-day-outlook') ? fakeOutlook : fakeDay;
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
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
const title = (page) => page.textContent('[data-el="title"]');
const gridVisible = (page) => page.locator('[data-el="grid"]').isVisible();
const flat = (s) => s.replace(/\s+/g, ' ');

/** 用选年月的窗口去某一年某一月, 再点某一天 */
async function goTo(page, year, month, day) {
  await page.tap('[data-act="pick"]');
  await page.waitForSelector('dialog.picker[open]');
  const shown = Number((await page.textContent('dialog.picker .year')).replace('年', ''));
  const steps = year - shown;
  for (let i = 0; i < Math.abs(steps); i++) await page.tap(`dialog.picker [data-year="${steps > 0 ? 1 : -1}"]`);
  await page.tap(`dialog.picker [data-month="${month}"]`);
  await page.tap(`.day[data-d="${day}"]`);
}

// ══ 1. 普通安卓手机大小, 手机时区故意设成美国 ══
{
  const { context, page, requests, errors } = await openPhone(360, 780, 'America/Los_Angeles');

  // ── 月历 ──
  check('手机时区设成美国, "今天" 还是新加坡的日期', Number(await page.textContent('.day.today .num')) === sgToday.d && (await title(page)) === todayTitle, await title(page));
  check('没有左右滚动 (360 宽)', await noSideScroll(page));
  const bigButtons = await page.locator('.big-buttons .big-btn').allInnerTexts();
  check('四个大按钮都在', bigButtons.join(',') === '更多,黄道吉日查询,用语解释,设定', bigButtons.join(','));
  const buttonsFit = await page.evaluate(() => [...document.querySelectorAll('.big-btn')].every((b) => b.scrollWidth <= b.clientWidth + 1));
  check('大按钮的字没有被切掉', buttonsFit);

  // ── 天气 (假资料) ──
  await page.waitForSelector('.w-now');
  const weatherText = flat(await page.innerText('[data-el="weather"]'));
  const d1 = sgDate(1);
  const d4 = sgDate(4);
  const weekName = (d) => '日一二三四五六'[new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay()];
  const weatherWant = ['新加坡天气', '今天 雷阵雨 25–33°C', `${d1.d}日（${weekName(d1)}） 局部多云 24–32°C`, '阵雨 24–33°C', '晴朗 24–34°C', `${d4.d}日（${weekName(d4)}） Brand New Wording 24–35°C`, '国家环境局'];
  check('天气: 每一行的日期没有被挤成一个字一行', await page.evaluate(() => [...document.querySelectorAll('.w-day')].every((r) => r.getBoundingClientRect().height < 80)));
  const weatherMissing = weatherWant.filter((t) => !weatherText.includes(t));
  check('天气: 今天和未来 4 天, 英文说法翻成中文, 不认识的照原文', weatherMissing.length === 0, weatherMissing.join(' | '));
  await page.screenshot({ path: 'screenshots/1-main-360.png', fullPage: true });

  await page.tap('[data-act="pick"]');
  await page.waitForSelector('dialog.picker[open]');
  await page.screenshot({ path: 'screenshots/2-picker-360.png' });
  await page.tap('dialog.picker [data-close]');

  // ── 2026 年 12 月 23 日 ──
  await goTo(page, 2026, 12, 23);
  check('选年月以后, 顶部显示选中那天的完整日期', (await title(page)) === '2026年12月23日');
  const detail = flat(await page.innerText('[data-el="detail"]'));
  const expected = ['农历十一月(大)十五', '丙午年', '属马', '庚子月', '辛未日', '无极老母娘圣诞', '安床 架马 祭祀', '作灶 安门 造桥 开市 安葬',
    '冲牛(乙丑,42岁)煞西', '路旁土', '危执位', '福神:西北', '喜神:西南', '财神:正东', '合:马 猪 兔', '冲:牛', '害:鼠'];
  const missing = expected.filter((t) => !detail.includes(t));
  check('2026-12-23 的内容全部显示正确', missing.length === 0, missing.join(' | '));
  const cellText = async (d) => (await page.innerText(`.day[data-d="${d}"] .sub`)).trim();
  const labels = [await cellText(7), await cellText(9), await cellText(22), await cellText(23), await cellText(24), await cellText(25)].join(',');
  check('格子: 7 大雪, 9 冬月, 22 冬至, 23 十五, 24 平安夜, 25 圣诞节', labels === '大雪,冬月,冬至,十五,平安夜,圣诞节', labels);
  const colors = await page.evaluate(() => {
    const color = (d) => getComputedStyle(document.querySelector(`.day[data-d="${d}"] .num`)).color;
    return { sun: color(6), sat: color(5), weekday: color(8), holiday: color(25) };
  });
  check('星期日红色, 星期六绿色, 公共假期 (25 号) 红色', colors.sun === 'rgb(163, 15, 23)' && colors.sat === 'rgb(11, 107, 43)' && colors.holiday === 'rgb(163, 15, 23)' && colors.weekday === 'rgb(28, 20, 16)', JSON.stringify(colors));
  const bottom = await page.evaluate(() => Math.round(document.querySelector('.row.zodiac').getBoundingClientRect().bottom + window.scrollY));
  check('2026-12-23 整天的内容一个画面看得完 (360x780, 宜有 20 项)', bottom <= 780, `到 ${bottom}px`);
  await page.screenshot({ path: 'screenshots/3-dec-2026-360.png', fullPage: true });
  await page.tap('.day[data-d="25"]');
  check('公共假期那天有写明: 公共假期 圣诞节', flat(await page.innerText('.lunar-line')).includes('公共假期 圣诞节'));
  await page.tap('.day[data-d="23"]');

  // ── 点一个词看解释 ──
  await page.tap('.row.yi [data-term="安床"]');
  await page.waitForSelector('dialog.term-dialog[open]');
  const termText = flat(await page.innerText('dialog.term-dialog'));
  check('点 "安床" 跳出解释', termText.includes('安床') && termText.includes('睡床'), termText.slice(0, 40));
  await page.screenshot({ path: 'screenshots/10-term-360.png' });
  await page.tap('dialog.term-dialog [data-close]');
  await page.tap('.row.chong [data-term]');
  const chongText = flat(await page.innerText('dialog.term-dialog'));
  check('点 "冲牛(乙丑,42岁)煞西" 跳出冲和煞的解释', chongText.includes('冲牛：这一天和属牛的人相冲') && chongText.includes('煞西：这一天煞在西方'));
  await page.tap('dialog.term-dialog [data-close]');
  const allExplained = await page.evaluate(() => {
    const bad = [];
    for (const b of document.querySelectorAll('[data-el="detail"] [data-term]')) {
      b.click();
      const text = document.querySelector('dialog.term-dialog').innerText;
      if (text.includes('暂时没有解释')) bad.push(b.dataset.term);
      document.querySelector('dialog.term-dialog').close();
    }
    return bad;
  });
  check('这一天画面上每一个可以点的词都有解释', allExplained.length === 0, allExplained.join(' | '));

  // ── 更多 ──
  await page.tap('[data-feature="more"]');
  await page.waitForSelector('[data-el="more"]:not([hidden]) .time-block');
  const moreText = flat(await page.innerText('[data-el="more"]'));
  const moreExpected = ['2026年12月23日', '早子时 00:00–00:59', '戊子时', '晚子时 23:00–23:59', '庚子时', '冲马(壬午)煞南',
    '勾陈（黑道日）凶', '壁水獝（北方玄武）吉', '辛不合酱主人不尝', '未不服药毒气入肠', '厨灶厕 外西南', '要安', '月煞 月虚 月害 四击 勾陈',
    '小寒', '2027年1月5日 星期二 22:10', '还有 13 天', '12月23日 十一月十五', '无极老母娘圣诞'];
  const moreMissing = moreExpected.filter((t) => !moreText.includes(t));
  check('更多: 2026-12-23 的内容全部显示正确', moreMissing.length === 0, moreMissing.join(' | '));
  check('更多: 13 个时辰', (await page.locator('.time-block').count()) === 13 && (await page.locator('.time-chip').count()) === 13);
  check('更多: 没有左右滚动', await noSideScroll(page));
  check('更多: 月历藏起来了', !(await gridVisible(page)));
  await page.tap('.info-label [data-term="彭祖百忌"]');
  check('更多: 点 "彭祖百忌" 跳出解释', flat(await page.innerText('dialog.term-dialog')).includes('彭祖留下的口诀'));
  await page.tap('dialog.term-dialog [data-close]');
  await page.screenshot({ path: 'screenshots/7-more-360.png', fullPage: true });
  await page.goBack(); // 手机的返回键
  check('更多: 按手机返回键回到月历, 还是同一天', (await gridVisible(page)) && (await title(page)) === '2026年12月23日');
  await page.tap('[data-feature="more"]');
  await page.tap('[data-el="more"] .back-btn');
  await page.waitForSelector('[data-el="grid"]');
  check('更多: 按 "返回" 回到月历', await gridVisible(page));
  // 看今天时标出现在的时辰
  await page.tap('[data-act="today"]');
  await page.tap('[data-feature="more"]');
  const sgHour = new Date(Date.now() + 8 * 3600 * 1000).getUTCHours();
  const nowIndex = sgHour === 23 ? 12 : Math.floor((sgHour + 1) / 2);
  const marked = await page.evaluate(() => [...document.querySelectorAll('.time-block')].map((b, i) => (b.classList.contains('now') ? i : -1)).filter((i) => i >= 0));
  check('更多: 看今天时标出现在的时辰 (手机时区是美国也照新加坡时间)', marked.length === 1 && marked[0] === nowIndex, `标了第 ${marked.join(',')} 个, 应该是第 ${nowIndex} 个`);
  await page.screenshot({ path: 'screenshots/8-more-today-360.png' });
  await page.goBack();

  // ── 黄道吉日查询 ──
  await page.tap('[data-feature="search"]');
  await page.waitForSelector('[data-el="search"]:not([hidden]) .search-form');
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
  const yearSteps = 2026 - sgToday.y;
  for (let i = 0; i < Math.abs(yearSteps); i++) await page.tap(`.year-step [data-year="${yearSteps > 0 ? 1 : -1}"]`);
  if (await page.locator('.past-btn[aria-pressed="false"]').count()) await page.tap('.past-btn[aria-pressed="false"]');
  const first3 = await page.evaluate(() => [...document.querySelectorAll('.result .r-date')].slice(0, 3).map((r) => r.textContent.trim()));
  check('查询: 宜嫁娶 2026 全年, 头三个和旧 app 一样', first3.join('|') === '2026年1月5日 星期一|2026年1月7日 星期三|2026年1月8日 星期四', first3.join('|'));
  check('查询: 查的事项有标出来', (await page.locator('.result').first().locator('mark').innerText()) === '嫁娶');
  await page.screenshot({ path: 'screenshots/9-search-results-360.png' });
  await page.tap('.activity-btn');
  await page.waitForSelector('dialog.activity-picker[open]');
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'screenshots/9-search-activities-360.png' });
  const pickerOk = await page.evaluate(() => {
    const d = document.querySelector('dialog.activity-picker').getBoundingClientRect();
    return [...document.querySelectorAll('.activity-grid button')].every((b) => {
      const r = b.getBoundingClientRect();
      return r.left >= d.left && r.right <= d.right && b.scrollWidth <= b.clientWidth + 1;
    });
  });
  check('查询: 选事项的窗口里按钮都放得下', pickerOk);
  await page.tap('dialog.activity-picker [data-activity="开市"]');
  await page.tap('.seg [data-kind="ji"]');
  await page.tap('.month-chips [data-month="12"]');
  const jiDays = await page.evaluate(() => [...document.querySelectorAll('.result')].map((r) => Number(r.dataset.d)));
  const countText = flat(await page.innerText('.result-count'));
  check('查询: 忌 开市 2026年12月 有 23 号', jiDays.includes(23) && countText.includes('忌「开市」') && countText.includes(`${jiDays.length}`), countText);
  await page.evaluate(() => document.querySelector('.result[data-d="23"]').scrollIntoView({ block: 'center' }));
  const scrollBefore = await page.evaluate(() => Math.round(window.scrollY));
  await page.tap('.result[data-d="23"]');
  await page.waitForSelector('[data-el="grid"]');
  check('查询: 点结果打开那一天', (await title(page)) === '2026年12月23日' && (await page.locator('.day.selected[data-d="23"]').count()) === 1);
  check('查询: 月历上有 "回到查询结果" 的按钮', await page.locator('.result-back').isVisible());
  await page.screenshot({ path: 'screenshots/9-search-day-360.png' });
  await page.tap('.result-back');
  await page.waitForSelector('[data-el="search"]:not([hidden]) .result');
  const scrollAfter = await page.evaluate(() => Math.round(window.scrollY));
  check('查询: 回到结果时, 条件和位置都还在', (await page.innerText('.result-count')).includes('开市') && Math.abs(scrollAfter - scrollBefore) <= 2, `${scrollBefore} / ${scrollAfter}`);
  await page.goBack();
  check('查询: 手机返回键回到月历, 没有 "回到查询结果" 的按钮', (await gridVisible(page)) && !(await page.locator('.result-back').isVisible()));

  // ── 用语解释 ──
  await page.tap('[data-feature="glossary"]');
  await page.waitForSelector('[data-el="glossary"]:not([hidden]) .gloss');
  const glossCount = await page.locator('.gloss').count();
  check('用语解释: 列出全部用语', glossCount > 170, `${glossCount} 条`);
  check('用语解释: 没有左右滚动', await noSideScroll(page));
  await page.screenshot({ path: 'screenshots/11-glossary-360.png' });
  await page.tap('.glossary-jump [data-jump="g-jieqi"]');
  const jumped = await page.evaluate(() => { const r = document.getElementById('g-jieqi').getBoundingClientRect(); return r.top >= 0 && r.top < 200; });
  check('用语解释: 点分类跳到那一段', jumped);
  await page.screenshot({ path: 'screenshots/11-glossary-jieqi-360.png' });
  await page.goBack();
  check('用语解释: 返回月历', await gridVisible(page));

  // ── 设定: 生肖和冲的提醒 ──
  await goTo(page, 2026, 12, 23);
  check('设定: 还没选生肖时没有提醒', (await page.locator('.clash-warning').count()) === 0 && (await page.locator('.clash-mark').count()) === 0);
  await page.tap('[data-feature="settings"]');
  await page.waitForSelector('[data-el="settings"]:not([hidden]) .zodiac-grid');
  await page.screenshot({ path: 'screenshots/12-settings-360.png', fullPage: true });
  await page.tap('.zodiac-grid [data-zodiac="牛"]');
  await page.goBack();
  const warning = (await page.locator('.clash-warning').count()) ? flat(await page.innerText('.clash-warning')) : '';
  check('设定: 选了属牛, 12月23日 (冲牛) 有清楚的提醒', warning === '注意：这一天冲牛，您属牛', warning);
  const clashDays = await page.evaluate(() => [...document.querySelectorAll('.day')].filter((b) => b.querySelector('.clash-mark')).map((b) => Number(b.dataset.d)));
  check('设定: 月历上冲牛的日子有 "冲" 字 (11、23 号)', clashDays.join(',') === '11,23', clashDays.join(','));
  check('设定: 生肖那一行多一句 "您属牛：冲"', flat(await page.innerText('.row.zodiac')).includes('您属牛：冲'));
  await page.screenshot({ path: 'screenshots/12-clash-360.png', fullPage: true });
  await page.tap('.day[data-d="22"]');
  check('设定: 不冲的日子没有提醒', (await page.locator('.clash-warning').count()) === 0);
  await page.tap('.day[data-d="23"]');

  // ── 设定: 字体大小 ──
  await page.tap('[data-feature="settings"]');
  await page.tap('.scale-row [data-scale="1.3"]');
  const rootSize = await page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
  check('设定: 选 "特大", 字马上变大', rootSize === '26px', rootSize);
  check('设定: 特大字, 设定画面没有左右滚动', await noSideScroll(page));
  await page.goBack();
  check('设定: 特大字, 月历没有左右滚动', await noSideScroll(page));
  const bigGrid = await page.evaluate(() => [...document.querySelectorAll('.day')].every((b) => b.scrollWidth <= b.clientWidth + 1));
  check('设定: 特大字, 月历格子里的字没有被切掉', bigGrid);
  await page.screenshot({ path: 'screenshots/12-xl-main-360.png', fullPage: true });
  await page.tap('[data-feature="more"]');
  check('设定: 特大字, "更多" 没有左右滚动', await noSideScroll(page));
  check('设定: "更多" 里冲牛的时辰有标出来', (await page.locator('.time-block .clash-tag').count()) >= 1);
  await page.screenshot({ path: 'screenshots/12-xl-more-360.png' });
  await page.goBack();
  await page.tap('[data-feature="search"]');
  check('设定: 特大字, 查询没有左右滚动', await noSideScroll(page));
  check('设定: 查询结果里冲牛的日子有标出来', (await page.locator('.result .clash-tag').count()) >= 1);
  await page.goBack();
  await page.tap('[data-feature="glossary"]');
  check('设定: 特大字, 用语解释没有左右滚动', await noSideScroll(page));
  await page.goBack();
  await page.reload();
  await page.waitForSelector('.day.today');
  const kept = await page.evaluate(() => ({ size: getComputedStyle(document.documentElement).fontSize, saved: localStorage.getItem('nml-settings') }));
  check('设定: 关掉再打开, 设定还在 (只存在手机里)', kept.size === '26px' && kept.saved === '{"scale":1.3,"zodiac":"牛","weather":true}', JSON.stringify(kept));
  await page.tap('[data-feature="settings"]');
  await page.tap('.scale-row [data-scale="1"]');
  await page.tap('.zodiac-none');
  await page.tap('[data-weather="off"]');
  await page.goBack();
  check('设定: 天气选 "不显示" 就没有天气', !(await page.locator('[data-el="weather"]').isVisible()));
  await page.tap('[data-feature="settings"]');
  await page.tap('[data-weather="on"]');
  await page.goBack();
  await page.waitForSelector('.w-now');

  // ── 箭头和滑动 ──
  await goTo(page, 2026, 12, 23);
  await page.tap('[data-act="next"]');
  check('按右箭头到 2027年1月', (await title(page)) === '2027年1月23日');
  await page.tap('[data-act="prev"]');
  await page.tap('[data-act="prev"]');
  check('按左箭头到 2026年11月', (await title(page)) === '2026年11月23日');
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
  check('往左滑到下个月', (await title(page)) === '2026年12月23日');
  await swipe(80, 300);
  check('往右滑到上个月', (await title(page)) === '2026年11月23日');

  // ── 农历新年那个月 ──
  await goTo(page, 2027, 2, 6);
  const cny = [await cellText(4), await cellText(5), await cellText(6), await cellText(7), await cellText(8)].join(',');
  check('2027年2月: 4 立春, 5 除夕, 6 春节, 7 新年, 8 补假', cny === '立春,除夕,春节,新年,补假', cny);
  check('没有左右滚动 (2027年2月)', await noSideScroll(page));
  await page.screenshot({ path: 'screenshots/4-feb-2027-360.png', fullPage: true });

  await page.tap('[data-act="today"]');
  check('按 "今天" 回到今天', (await title(page)) === todayTitle && (await page.locator('.day.today.selected').count()) === 1);

  // ── 不连去别的网站 (天气除外) ──
  const outside = requests.filter((r) => !r.startsWith(url) && !r.startsWith(WEATHER_HOST));
  check('除了天气 (data.gov.sg), 没有连去任何别的网站', outside.length === 0, outside.join(', '));
  check('浏览器没有报错', errors.length === 0, errors.join(' | '));

  // ── 离线 ──
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('.day.today');
  await page.tap('[data-act="next"]');
  const offlineDetail = await page.innerText('[data-el="detail"]');
  check('断网以后重新打开, 照样能用', offlineDetail.includes('农历') && offlineDetail.includes('宜'));
  const offlineWeather = flat(await page.innerText('[data-el="weather"]'));
  check('断网时天气有清楚的说明, 并显示之前存下来的预报', offlineWeather.includes('没有网络，天气无法更新') && offlineWeather.includes('雷阵雨'), offlineWeather.slice(0, 60));
  await page.evaluate(() => document.querySelector('[data-el="weather"]').scrollIntoView());
  await page.screenshot({ path: 'screenshots/13-weather-offline-360.png' });
  await context.setOffline(false);

  // ── 自动更新: 假装发布了新版本 ──
  const swPath = 'dist/sw.js';
  const original = readFileSync(swPath, 'utf8');
  try {
    await page.tap('.day[data-d="2"]'); // 选一个不是今天的日子, 更新后应该还停在这里
    const before = await title(page);
    await page.evaluate(() => (window.__notReloaded = true));
    writeFileSync(swPath, original.replace(/const VERSION = "[0-9a-f]+"/, 'const VERSION = "test-new-version"'));
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await page.waitForFunction(() => window.__notReloaded !== true, null, { timeout: 15000 });
    await page.waitForSelector('.day.selected');
    const caches = await page.evaluate(() => caches.keys());
    const after = await title(page);
    check('发布新版本后, 页面自己换成新版本', caches.length === 1 && caches[0] === 'nongminli-test-new-version', caches.join(', '));
    check('更新后还停在刚才看的那一天', before === after, `${before} / ${after}`);
  } catch (e) {
    check('发布新版本后, 页面自己换成新版本', false, String(e));
  } finally {
    writeFileSync(swPath, original);
  }
  await context.close();
}

// ══ 2. 很窄的手机 ══
{
  const { context, page } = await openPhone(320, 640, 'Asia/Singapore');
  check('没有左右滚动 (320 宽)', await noSideScroll(page));
  await page.tap('[data-act="pick"]');
  const pickerFits = await page.evaluate(() => {
    const d = document.querySelector('dialog.picker').getBoundingClientRect();
    return (
      [...document.querySelectorAll('dialog.picker button')].every((b) => {
        const r = b.getBoundingClientRect();
        return r.left >= d.left && r.right <= d.right;
      }) && document.querySelector('dialog.picker .year').getBoundingClientRect().width >= 70
    );
  });
  await page.screenshot({ path: 'screenshots/5-picker-320.png' });
  await page.tap('dialog.picker [data-close]');
  check('选年月的窗口里按钮都放得下 (320 宽)', pickerFits);
  const fits = await page.evaluate(() => {
    const bar = document.querySelector('.topbar').getBoundingClientRect();
    return [...document.querySelectorAll('.topbar button')].every((b) => {
      const r = b.getBoundingClientRect();
      return r.left >= bar.left && r.right <= bar.right && b.scrollWidth <= b.clientWidth + 1;
    });
  });
  check('顶部四个按钮都放得下 (320 宽)', fits);
  check('大按钮的字没有被切掉 (320 宽)', await page.evaluate(() => [...document.querySelectorAll('.big-btn')].every((b) => b.scrollWidth <= b.clientWidth + 1)));
  await page.screenshot({ path: 'screenshots/5-main-320.png', fullPage: true });
  for (const feature of ['settings', 'glossary', 'search', 'more']) {
    await page.tap(`[data-feature="${feature}"]`);
    check(`没有左右滚动 (320 宽, ${feature})`, await noSideScroll(page));
    await page.goBack();
  }
  await context.close();
}

// ══ 3. 大手机 ══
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
