import { MAX_YEAR, MIN_YEAR, WEEK_NAMES, getDayInfo, getMonthGrid, type DayInfo } from './almanac';
import { addMonths, daysInMonth, sgNow } from './sgtime';

/** 还没做好的功能先不显示按钮。做好一个就把它改成 true。 */
const FEATURES = {
  more: false, // 更多
  search: false, // 黄道吉日查询
  glossary: false, // 用语解释
  settings: false, // 设定
};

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

const RESTORE_KEY = 'nml-restore';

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

export function startApp(root: HTMLElement): { saveForReload: () => void } {
  const today = todayYmd();
  const state: State = { viewY: today.y, viewM: today.m, sel: today, today };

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
    <header class="topbar">
      <button class="nav-btn" data-act="prev" aria-label="上个月">${ICON_LEFT}</button>
      <button class="title-btn" data-act="pick" aria-label="选年份和月份"><span data-el="title"></span>${ICON_DOWN}</button>
      <button class="nav-btn" data-act="next" aria-label="下个月">${ICON_RIGHT}</button>
      <button class="today-btn" data-act="today">今天</button>
    </header>
    <main>
      <div class="weekdays" aria-hidden="true">
        ${WEEK_NAMES.map((w, i) => `<span class="${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</span>`).join('')}
      </div>
      <div class="grid" data-el="grid"></div>
      <section class="detail" data-el="detail"></section>
      <nav class="big-buttons" data-el="buttons"></nav>
      <p class="foot">日期和时间一律用新加坡时间</p>
    </main>
    <dialog class="picker" data-el="picker"></dialog>
  `;

  const el = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-el="${name}"]`)!;
  const titleEl = el('title');
  const gridEl = el('grid');
  const detailEl = el('detail');
  const buttonsEl = el('buttons');
  const pickerEl = el<HTMLDialogElement>('picker');
  const prevBtn = root.querySelector<HTMLButtonElement>('[data-act="prev"]')!;
  const nextBtn = root.querySelector<HTMLButtonElement>('[data-act="next"]')!;

  // ── 画月历 ──
  function renderGrid(slide?: 'left' | 'right'): void {
    const grid = getMonthGrid(state.viewY, state.viewM);
    titleEl.textContent = `${state.viewY}年${state.viewM}月`;
    prevBtn.disabled = !inRange(addMonths(state.viewY, state.viewM, -1).y);
    nextBtn.disabled = !inRange(addMonths(state.viewY, state.viewM, 1).y);

    const blanks = '<span></span>'.repeat(grid.leadingBlanks);
    const cells = grid.days
      .map((day) => {
        const cls = ['day'];
        if (day.week === 0) cls.push('sun');
        if (day.week === 6) cls.push('sat');
        if (sameDay(day, state.today)) cls.push('today');
        if (sameDay(day, state.sel)) cls.push('selected');
        const sub = ['sub', `k-${day.cellKind}`];
        if (day.cellLabel.length >= 3) sub.push('long');
        const label = `${day.m}月${day.d}日 星期${WEEK_NAMES[day.week]} ${day.lunarText}`;
        return `<button class="${cls.join(' ')}" data-d="${day.d}" aria-label="${esc(label)}"${
          sameDay(day, state.sel) ? ' aria-current="date"' : ''
        }><span class="num">${day.d}</span><span class="${sub.join(' ')}">${esc(day.cellLabel)}</span></button>`;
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
    const words = (list: string[]) => `<div class="words">${list.map((w) => `<span>${esc(w)}</span>`).join('')}</div>`;
    const tags = [
      ...day.festivals.map((f) => `<span class="tag festival">${esc(f)}</span>`),
      ...(day.jieqi ? [`<span class="tag">${esc(day.jieqi)}</span>`] : []),
    ].join('');
    const ages = day.chongAges.map((a) => `${a}岁`).join('、');

    detailEl.innerHTML = `
      <div class="detail-head">
        <div class="solar-line">${day.y}年${day.m}月${day.d}日 星期${WEEK_NAMES[day.week]}${
          sameDay(day, state.today) ? '<span class="is-today">今天</span>' : ''
        }</div>
        <div class="lunar-line">${esc(day.lunarText)}<small>${day.lunarMonthBig ? '月大' : '月小'}</small></div>
        ${tags ? `<div class="tags">${tags}</div>` : ''}
        <div class="ganzhi-line">
          <span>${esc(day.ganzhiYear)}年</span><span>属${esc(day.shengxiao)}</span><span>${esc(day.ganzhiMonth)}月</span><span>${esc(day.ganzhiDay)}日</span>
        </div>
      </div>
      <div class="rows">
        <div class="row yi"><div class="label">宜</div><div class="content">${words(day.yi)}</div></div>
        <div class="row ji"><div class="label">忌</div><div class="content">${words(day.ji)}</div></div>
        <div class="row chong"><div class="label">冲</div><div class="content"><div class="words"><span>冲<strong>${esc(day.chongAnimal)}</strong>（${esc(
          day.chongGanzhi,
        )}，${ages}）</span><span>煞${esc(day.sha)}</span></div></div></div>
        <div class="row wuxing"><div class="label">五行</div><div class="content"><div class="words"><span>${esc(
          day.nayin,
        )}</span><span>${esc(day.zhixing)}执位</span></div></div></div>
        <div class="row shen"><div class="label">方位</div><div class="content"><div class="shen-list">
          <div><span>福神</span><b>${esc(day.fu)}</b></div>
          <div><span>喜神</span><b>${esc(day.xi)}</b></div>
          <div><span>财神</span><b>${esc(day.cai)}</b></div>
        </div></div></div>
      </div>
    `;
  }

  function renderButtons(): void {
    const list: Array<[keyof typeof FEATURES, string]> = [
      ['more', '更多'],
      ['search', '黄道吉日查询'],
      ['glossary', '用语解释'],
      ['settings', '设定'],
    ];
    const html = list
      .filter(([key]) => FEATURES[key])
      .map(([key, text]) => `<button class="big-btn" data-feature="${key}">${text}</button>`)
      .join('');
    buttonsEl.innerHTML = html;
    buttonsEl.hidden = html === '';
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

  // ── 按钮 ──
  root.querySelector('.topbar')!.addEventListener('click', (e) => {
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

  // ── 过了午夜, 或者隔天再打开: 自动跳到新的 "今天" ──
  function checkNewDay(): void {
    const now = todayYmd();
    if (!sameDay(now, state.today)) goToday();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkNewDay();
  });
  window.addEventListener('pageshow', checkNewDay);
  setInterval(checkNewDay, 30_000);

  renderButtons();
  renderAll();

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
