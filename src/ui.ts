import { MAX_YEAR, MIN_YEAR, WEEK_NAMES, getDayInfo, getMonthGrid, type DayInfo } from './almanac';
import { renderGlossaryView, renderTermDialog } from './glossary-view';
import { currentTimeIndex } from './more';
import { renderMoreView } from './more-view';
import { createSearchView } from './search-view';
import { applyScale, cleanSettings, loadSettings, saveSettings, type Settings } from './settings';
import { renderSettingsView } from './settings-view';
import { addMonths, daysInMonth, sgNow } from './sgtime';
import { fetchWeather, loadCachedWeather, stillUseful, type Weather } from './weather';

interface Ymd {
  y: number;
  m: number;
  d: number;
}

interface State {
  viewY: number;
  viewM: number;
  sel: Ymd;
  today: Ymd;
}

type SubView = 'more' | 'search' | 'glossary' | 'settings';
type View = 'main' | SubView;
const SUB_VIEWS: SubView[] = ['more', 'search', 'glossary', 'settings'];

const RESTORE_KEY = 'nml-restore';
const WEATHER_EVERY_MS = 30 * 60 * 1000;

const ICON_LEFT =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 3.5 7 12l8.5 8.5" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_RIGHT =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 3.5 17 12l-8.5 8.5" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_DOWN =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 8 12 16.5 20.5 8" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function sameDay(a: Ymd, b: Ymd): boolean {
  return a.y === b.y && a.m === b.m && a.d === b.d;
}

function todayYmd(): Ymd {
  const { y, m, d } = sgNow();
  return { y, m, d };
}

function inRange(y: number): boolean {
  return y >= MIN_YEAR && y <= MAX_YEAR;
}

const pad = (n: number) => String(n).padStart(2, '0');

export function startApp(root: HTMLElement): { saveForReload: () => void } {
  const today = todayYmd();
  const state: State = { viewY: today.y, viewM: today.m, sel: today, today };
  let settings: Settings = loadSettings();
  applyScale(settings.scale);

  // 自动更新后重新打开时, 回到刚才看的那一天
  try {
    const saved = sessionStorage.getItem(RESTORE_KEY);
    if (saved) {
      sessionStorage.removeItem(RESTORE_KEY);
      const s = JSON.parse(saved) as Ymd;
      if (inRange(s.y) && s.m >= 1 && s.m <= 12 && s.d >= 1 && s.d <= daysInMonth(s.y, s.m)) {
        state.sel = { y: s.y, m: s.m, d: s.d };
        state.viewY = s.y;
        state.viewM = s.m;
      }
    }
  } catch {
    /* 存不了就算了 */
  }

  root.innerHTML = `
    <header class="topbar" data-el="mainbar">
      <button class="nav-btn" data-act="prev" aria-label="上个月">${ICON_LEFT}</button>
      <button class="title-btn" data-act="pick" aria-label="选年份和月份"><span data-el="title"></span>${ICON_DOWN}</button>
      <button class="nav-btn" data-act="next" aria-label="下个月">${ICON_RIGHT}</button>
      <button class="today-btn" data-act="today">今天</button>
    </header>
    <main data-el="main">
      <button class="result-back" data-el="resultback" hidden>${ICON_LEFT}回到查询结果</button>
      <div class="weekdays" aria-hidden="true">
        ${WEEK_NAMES.map((w, i) => `<span class="${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</span>`).join('')}
      </div>
      <div class="grid" data-el="grid"></div>
      <section class="detail" data-el="detail"></section>
      <nav class="big-buttons">
        <button class="big-btn" data-feature="more">更多</button>
        <button class="big-btn" data-feature="search">黄道吉日查询</button>
        <button class="big-btn" data-feature="glossary">用语解释</button>
        <button class="big-btn" data-feature="settings">设定</button>
      </nav>
      <section class="weather" data-el="weather" hidden></section>
      <p class="foot">日期和时间一律用新加坡时间</p>
    </main>
    <div class="sub-view" data-el="more" hidden></div>
    <div class="sub-view" data-el="search" hidden></div>
    <div class="sub-view" data-el="glossary" hidden></div>
    <div class="sub-view" data-el="settings" hidden></div>
    <dialog class="picker" data-el="picker"></dialog>
    <dialog class="picker term-dialog" data-el="term"></dialog>
  `;

  const el = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-el="${name}"]`)!;
  const titleEl = el('title');
  const gridEl = el('grid');
  const detailEl = el('detail');
  const weatherEl = el('weather');
  const pickerEl = el<HTMLDialogElement>('picker');
  const termEl = el<HTMLDialogElement>('term');
  const mainBarEl = el('mainbar');
  const mainEl = el('main');
  const resultBackEl = el('resultback');
  const viewEls: Record<SubView, HTMLElement> = {
    more: el('more'),
    search: el('search'),
    glossary: el('glossary'),
    settings: el('settings'),
  };
  const prevBtn = root.querySelector<HTMLButtonElement>('[data-act="prev"]')!;
  const nextBtn = root.querySelector<HTMLButtonElement>('[data-act="next"]')!;

  /** 可以点来看解释的字 */
  const term = (text: string, termName = text) => `<button class="term" data-term="${esc(termName)}">${esc(text)}</button>`;

  // ── 画月历 ──
  function renderGrid(slide?: 'left' | 'right'): void {
    const grid = getMonthGrid(state.viewY, state.viewM);
    // 顶部显示选中那一天的完整日期
    titleEl.textContent = `${state.sel.y}年${state.sel.m}月${state.sel.d}日`;
    prevBtn.disabled = !inRange(addMonths(state.viewY, state.viewM, -1).y);
    nextBtn.disabled = !inRange(addMonths(state.viewY, state.viewM, 1).y);

    const blanks = '<span></span>'.repeat(grid.leadingBlanks);
    const cells = grid.days
      .map((day) => {
        const clash = settings.zodiac !== '' && day.chongAnimal === settings.zodiac;
        const cls = ['day'];
        if (day.week === 0) cls.push('sun');
        if (day.week === 6) cls.push('sat');
        if (day.publicHoliday) cls.push('ph');
        if (sameDay(day, state.today)) cls.push('today');
        if (sameDay(day, state.sel)) cls.push('selected');
        const sub = ['sub', `k-${day.cellKind}`];
        if (day.cellLabel.length >= 3) sub.push('long');
        const label =
          `${day.m}月${day.d}日 星期${WEEK_NAMES[day.week]} ${day.lunarText}` +
          (day.publicHoliday ? ` 公共假期 ${day.publicHoliday}` : '') +
          (clash ? ` 冲${day.chongAnimal}` : '');
        return `<button class="${cls.join(' ')}" data-d="${day.d}" aria-label="${esc(label)}"${
          sameDay(day, state.sel) ? ' aria-current="date"' : ''
        }>${clash ? '<span class="clash-mark">冲</span>' : ''}<span class="num">${day.d}</span><span class="${sub.join(' ')}">${esc(
          day.cellLabel,
        )}</span></button>`;
      })
      .join('');
    gridEl.innerHTML = blanks + cells;

    gridEl.classList.remove('slide-left', 'slide-right');
    if (slide) {
      void gridEl.offsetWidth; // 让动画可以重新播放
      gridEl.classList.add(`slide-${slide}`);
    }
  }

  // ── 画选中那一天的内容 ──
  function renderDetail(): void {
    const day: DayInfo = getDayInfo(state.sel.y, state.sel.m, state.sel.d);
    const words = (list: string[]) => `<div class="words">${list.map((w) => term(w)).join('')}</div>`;
    const row = (cls: string, label: string, list: string[], extra = '') =>
      `<div class="row ${cls}"><span class="label">${label}</span><div class="row-body">${words(list)}${extra}</div></div>`;
    const tags = [
      ...(day.publicHoliday ? [`<button class="tag holiday" data-term="公共假期">公共假期 ${esc(day.publicHoliday)}</button>`] : []),
      ...day.festivals.map((f) => `<span class="tag festival">${esc(f)}</span>`),
      ...day.solarFestivals.map((f) => `<span class="tag festival">${esc(f)}</span>`),
      ...(day.jieqi ? [`<button class="tag" data-term="${esc(day.jieqi)}">${esc(day.jieqi)}</button>`] : []),
    ].join('');
    const ages = day.chongAges.map((a) => `${a}岁`).join('、');
    const z = day.zodiac;
    const mine = settings.zodiac;
    const clash = mine !== '' && day.chongAnimal === mine;

    // 设定了生肖的话, 多说一句这一天和他的生肖是什么关系
    let mineNote = '';
    if (mine) {
      const relation = z.liuhe === mine ? '六合' : z.sanhe.includes(mine) ? '三合' : z.chong === mine ? '冲' : z.hai === mine ? '害' : '';
      if (relation) mineNote = `<div class="mine ${relation === '冲' || relation === '害' ? 'bad' : 'good'}">您属${esc(mine)}：${relation}</div>`;
    }

    detailEl.innerHTML = `
      ${clash ? `<button class="clash-warning" data-term="冲">注意：这一天冲${esc(mine)}，您属${esc(mine)}</button>` : ''}
      <div class="lunar-line">${term(`农历${day.lunarMonthText}(${day.lunarMonthBig ? '大' : '小'})${day.lunarDayText}`)}${tags}</div>
      <div class="ganzhi-line">
        ${term(`${day.ganzhiYear}年`)}${term(`属${day.shengxiao}`)}${term(`${day.ganzhiMonth}月`)}${term(`${day.ganzhiDay}日`)}
      </div>
      ${day.shenfo.length ? `<div class="shenfo-line">${day.shenfo.map((name) => term(name, '神佛')).join('　')}</div>` : ''}
      ${row('yi', '宜', day.yi)}
      ${row('ji', '忌', day.ji)}
      ${row('chong', '冲', [`冲${day.chongAnimal}(${day.chongGanzhi},${ages})煞${day.sha}`])}
      ${row('wuxing', '五行', [day.nayin, `${day.zhixing}执位`])}
      ${row('shen', '诸神', [`福神:${day.fu}`, `喜神:${day.xi}`, `财神:${day.cai}`])}
      ${row('zodiac', '生肖', [`合:${[z.liuhe, ...z.sanhe].join(' ')}`, `冲:${z.chong}`, `害:${z.hai}`], mineNote)}
      <p class="tap-hint">点一下任何一个词，可以看解释</p>
    `;
  }

  function renderAll(slide?: 'left' | 'right'): void {
    renderGrid(slide);
    renderDetail();
  }

  // ── 换月份 ──
  function showMonth(y: number, m: number, slide?: 'left' | 'right'): void {
    if (!inRange(y)) return;
    state.viewY = y;
    state.viewM = m;
    // 换月以后选同一个 "几号"; 那个月没有这一天就选月底
    state.sel = { y, m, d: Math.min(state.sel.d, daysInMonth(y, m)) };
    renderAll(slide);
  }

  function shiftMonth(delta: number): void {
    const next = addMonths(state.viewY, state.viewM, delta);
    showMonth(next.y, next.m, delta > 0 ? 'left' : 'right');
  }

  function goToday(): void {
    state.today = todayYmd();
    state.viewY = state.today.y;
    state.viewM = state.today.m;
    state.sel = state.today;
    renderAll();
    window.scrollTo({ top: 0 });
  }

  // ── 选年份和月份的窗口 ──
  let pickerYear = state.viewY;

  function renderPicker(): void {
    pickerEl.innerHTML = `
      <h2>选年份和月份</h2>
      <div class="picker-body">
        <div class="year-row">
          <button data-year="-10" aria-label="往前十年"${pickerYear - 10 < MIN_YEAR ? ' disabled' : ''}>-10</button>
          <button data-year="-1" aria-label="上一年"${pickerYear - 1 < MIN_YEAR ? ' disabled' : ''}>-1</button>
          <div class="year" aria-live="polite">${pickerYear}年</div>
          <button data-year="1" aria-label="下一年"${pickerYear + 1 > MAX_YEAR ? ' disabled' : ''}>+1</button>
          <button data-year="10" aria-label="往后十年"${pickerYear + 10 > MAX_YEAR ? ' disabled' : ''}>+10</button>
        </div>
        <div class="month-grid">
          ${Array.from({ length: 12 }, (_, i) => i + 1)
            .map(
              (m) =>
                `<button data-month="${m}" class="${
                  pickerYear === state.viewY && m === state.viewM ? 'current' : ''
                }">${m}月</button>`,
            )
            .join('')}
        </div>
        <button class="picker-cancel" data-close>关闭</button>
      </div>
    `;
  }

  pickerEl.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (target === pickerEl) {
      pickerEl.close(); // 点窗口外面的暗处也可以关
      return;
    }
    const btn = target.closest<HTMLButtonElement>('button');
    if (!btn) return;
    if (btn.dataset.year) {
      pickerYear = Math.min(MAX_YEAR, Math.max(MIN_YEAR, pickerYear + Number(btn.dataset.year)));
      renderPicker();
    } else if (btn.dataset.month) {
      pickerEl.close();
      showMonth(pickerYear, Number(btn.dataset.month));
    } else if ('close' in btn.dataset) {
      pickerEl.close();
    }
  });

  // ── 点一个词看解释 ──
  termEl.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (target === termEl || target.closest('[data-close]')) termEl.close();
  });
  root.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-term]');
    if (!target || termEl.contains(target)) return;
    termEl.innerHTML = renderTermDialog(target.dataset.term ?? '');
    termEl.showModal();
  });

  // ── 顶部的按钮 ──
  mainBarEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
    if (!btn) return;
    switch (btn.dataset.act) {
      case 'prev':
        shiftMonth(-1);
        break;
      case 'next':
        shiftMonth(1);
        break;
      case 'today':
        goToday();
        break;
      case 'pick':
        pickerYear = state.viewY;
        renderPicker();
        pickerEl.showModal();
        break;
    }
  });

  gridEl.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-d]');
    if (!btn) return;
    state.sel = { y: state.viewY, m: state.viewM, d: Number(btn.dataset.d) };
    renderAll();
  });

  // ── 左右滑动换月份 ──
  let touchStart: { x: number; y: number } | null = null;
  gridEl.addEventListener(
    'touchstart',
    (e) => {
      touchStart = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    },
    { passive: true },
  );
  gridEl.addEventListener(
    'touchend',
    (e) => {
      if (!touchStart) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStart.x;
      const dy = t.clientY - touchStart.y;
      touchStart = null;
      if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.5) shiftMonth(dx < 0 ? 1 : -1);
    },
    { passive: true },
  );
  gridEl.addEventListener('touchcancel', () => (touchStart = null), { passive: true });

  // ── 天气 ──
  let weather: Weather | null = null;
  let weatherProblem: '' | 'loading' | 'offline' | 'error' = '';
  let weatherTriedAt = 0;

  function renderWeather(): void {
    weatherEl.hidden = !settings.weather;
    if (!settings.weather) return;

    const nowMs = Date.now();
    const usable = weather ? stillUseful(weather, nowMs) : null;
    const todayKey = state.today.y * 10000 + state.today.m * 100 + state.today.d;

    let message = '';
    if (weatherProblem === 'offline') message = `没有网络，天气无法更新。${usable ? '下面是之前存下来的预报。' : ''}`;
    else if (weatherProblem === 'error') message = `暂时拿不到天气资料，晚一点会再试。${usable ? '下面是之前存下来的预报。' : ''}`;
    else if (weatherProblem === 'loading' && !usable) message = '正在读取天气…';

    let body = '';
    let updated = '';
    if (usable) {
      const u = sgNow(usable.updatedAt);
      updated = `${u.m}月${u.d}日 ${pad(u.hour)}:${pad(u.minute)} 更新`;
      let nowDateKey = 0;
      if (usable.now) {
        const start = sgNow(usable.now.start);
        const startKey = start.y * 10000 + start.m * 100 + start.d;
        nowDateKey = Math.max(startKey, todayKey);
        const label = startKey <= todayKey ? '今天' : `${start.m}月${start.d}日`;
        body += `<div class="w-now"><b>${label}</b><span class="w-text">${esc(usable.now.text)}</span><span class="w-temp">${usable.now.low}–${usable.now.high}°C</span></div>`;
      }
      body += usable.days
        .filter((day) => day.y * 10000 + day.m * 100 + day.d !== nowDateKey)
        .map((day) => {
          const week = new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay();
          return `<div class="w-day"><span>${day.d}日（${WEEK_NAMES[week]}）</span><span class="w-text">${esc(day.text)}</span><span class="w-temp">${day.low}–${day.high}°C</span></div>`;
        })
        .join('');
    }

    weatherEl.innerHTML = `
      <h2>新加坡天气${updated ? `<small>${updated}</small>` : ''}</h2>
      ${message ? `<p class="w-msg${weatherProblem === 'loading' ? '' : ' warn'}">${message}</p>` : ''}
      ${body}
      <p class="note">资料来源：新加坡国家环境局（data.gov.sg）</p>
    `;
  }

  async function refreshWeather(force = false): Promise<void> {
    if (!settings.weather) {
      renderWeather();
      return;
    }
    if (!weather) weather = loadCachedWeather();
    const fresh = weather !== null && Date.now() - weather.fetchedAt < WEATHER_EVERY_MS;
    if (fresh && !force) {
      weatherProblem = navigator.onLine ? '' : 'offline';
      renderWeather();
      return;
    }
    if (!navigator.onLine) {
      weatherProblem = 'offline';
      renderWeather();
      return;
    }
    if (!force && Date.now() - weatherTriedAt < 60_000) return; // 刚试过就不要一直试
    weatherTriedAt = Date.now();
    weatherProblem = 'loading';
    renderWeather();
    try {
      weather = await fetchWeather();
      weatherProblem = '';
    } catch {
      weatherProblem = navigator.onLine ? 'error' : 'offline';
    }
    renderWeather();
  }

  window.addEventListener('online', () => void refreshWeather());
  window.addEventListener('offline', () => {
    weatherProblem = 'offline';
    renderWeather();
  });

  // ── 换画面: 月历 / 更多 / 黄道吉日查询 / 用语解释 / 设定 ──
  // 用浏览器的 "上一页" 记录, 这样手机的返回键是回到上一个画面, 不是关掉 app。
  // 记录里的 nml: 没有 = 月历; more / search / glossary / settings = 那个画面; day = 从查询结果点进来的月历
  let currentView: View = 'main';
  let moreKey = '';
  const navState = (): string | undefined => (history.state as { nml?: string } | null)?.nml;
  const viewOfState = (): View => {
    const name = navState();
    return SUB_VIEWS.includes(name as SubView) ? (name as SubView) : 'main';
  };

  function renderMore(): void {
    const now = sgNow();
    const isToday = sameDay(state.sel, now);
    // 日期、时辰、生肖都没变就不用重画
    const key = `${state.sel.y}-${state.sel.m}-${state.sel.d}-${isToday ? currentTimeIndex(now.hour) : 'x'}-${settings.zodiac}`;
    if (key === moreKey) return;
    moreKey = key;
    viewEls.more.innerHTML = renderMoreView(state.sel, isToday ? now.hour : null, settings.zodiac);
  }

  const searchView = createSearchView(viewEls.search, {
    zodiac: () => settings.zodiac,
    openDay(day) {
      searchView.saveScroll();
      history.pushState({ nml: 'day' }, '');
      state.viewY = day.y;
      state.viewM = day.m;
      state.sel = day;
      renderAll();
      showView('main');
    },
  });

  function showView(view: View, restoreScroll = false): void {
    currentView = view;
    mainBarEl.hidden = view !== 'main';
    mainEl.hidden = view !== 'main';
    for (const name of SUB_VIEWS) viewEls[name].hidden = view !== name;
    resultBackEl.hidden = navState() !== 'day';
    if (view === 'more') {
      moreKey = '';
      renderMore();
    } else if (view === 'search') {
      searchView.show();
    } else if (view === 'glossary') {
      if (!viewEls.glossary.firstChild) viewEls.glossary.innerHTML = renderGlossaryView();
    } else if (view === 'settings') {
      viewEls.settings.innerHTML = renderSettingsView(settings);
    }
    window.scrollTo({ top: view === 'search' && restoreScroll ? searchView.savedScroll() : 0 });
  }

  if (navState()) history.replaceState(null, '');
  window.addEventListener('popstate', () => showView(viewOfState(), true));

  mainEl.addEventListener('click', (e) => {
    const feature = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-feature]')?.dataset.feature;
    if (feature && SUB_VIEWS.includes(feature as SubView)) {
      history.pushState({ nml: feature }, '');
      showView(feature as SubView);
    }
  });
  resultBackEl.addEventListener('click', () => history.back());

  for (const name of SUB_VIEWS) {
    viewEls[name].addEventListener('click', (e) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-act="back"]')) history.back();
      else if (target.closest('[data-act="top"]')) window.scrollTo({ top: 0 });
    });
  }

  // 用语解释: 点分类跳到那一段
  viewEls.glossary.addEventListener('click', (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-jump]')?.dataset.jump;
    if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' });
  });

  // 设定: 一改就存, 马上生效
  viewEls.settings.addEventListener('click', (e) => {
    const data = (e.target as HTMLElement).closest<HTMLButtonElement>('button')?.dataset;
    if (!data) return;
    let next: Settings | null = null;
    if (data.scale !== undefined) next = { ...settings, scale: Number(data.scale) };
    else if (data.zodiac !== undefined) next = { ...settings, zodiac: data.zodiac };
    else if (data.weather !== undefined) next = { ...settings, weather: data.weather === 'on' };
    if (!next) return;
    settings = cleanSettings(next);
    saveSettings(settings);
    applyScale(settings.scale);
    const keep = window.scrollY;
    viewEls.settings.innerHTML = renderSettingsView(settings);
    window.scrollTo({ top: keep });
    renderAll();
    void refreshWeather();
  });

  // ── 过了午夜, 或者隔天再打开: 自动跳到新的 "今天" ──
  function checkNewDay(): void {
    const now = todayYmd();
    if (!sameDay(now, state.today)) goToday();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    checkNewDay();
    void refreshWeather();
  });
  window.addEventListener('pageshow', checkNewDay);
  setInterval(() => {
    checkNewDay();
    if (currentView === 'more') renderMore(); // 换时辰了就更新 "现在" 的标记
    if (document.visibilityState === 'visible') void refreshWeather();
  }, 30_000);

  renderAll();
  void refreshWeather();

  return {
    saveForReload() {
      try {
        // 正在看 "今天" 就不用记, 重新打开本来就是今天
        if (!sameDay(state.sel, state.today)) sessionStorage.setItem(RESTORE_KEY, JSON.stringify(state.sel));
      } catch {
        /* 存不了就算了 */
      }
    },
  };
}
