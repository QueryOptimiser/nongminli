// "黄道吉日查询" 画面
import { MAX_YEAR, MIN_YEAR, WEEK_NAMES, type DayInfo } from './almanac';
import { COMMON_ACTIVITIES, OTHER_ACTIVITIES, searchDays, type SearchKind } from './search';
import { sgNow } from './sgtime';

interface Ymd {
  y: number;
  m: number;
  d: number;
}

export interface SearchView {
  /** 画出来 (保留上次选的条件) */
  show(): void;
  /** 记住现在滚到哪里, 从某一天回来时可以回到原位 */
  saveScroll(): void;
  savedScroll(): number;
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

const dayKey = (d: Ymd) => d.y * 10000 + d.m * 100 + d.d;

export function createSearchView(root: HTMLElement, opts: { openDay(day: Ymd): void; zodiac(): string }): SearchView {
  const query = {
    kind: 'yi' as SearchKind,
    activity: COMMON_ACTIVITIES[0],
    year: sgNow().y,
    month: 0,
    includePast: false,
  };
  let scroll = 0;

  const kindText = () => (query.kind === 'yi' ? '宜' : '忌');

  function resultHtml(day: DayInfo, isToday: boolean): string {
    const list = (items: string[]) =>
      items.map((w) => (w === query.activity ? `<mark>${esc(w)}</mark>` : `<span>${esc(w)}</span>`)).join('');
    return `
      <button class="result" data-y="${day.y}" data-m="${day.m}" data-d="${day.d}">
        <span class="r-date">${day.y}年${day.m}月${day.d}日 星期${WEEK_NAMES[day.week]}${isToday ? '<span class="now-tag">今天</span>' : ''}</span>
        <span class="r-lunar">${esc(day.lunarText)}　${esc(day.ganzhiYear)}年 ${esc(day.ganzhiMonth)}月 ${esc(day.ganzhiDay)}日　冲${esc(day.chongAnimal)}${day.chongAnimal === opts.zodiac() ? '<span class="clash-tag">冲您的生肖</span>' : ''}</span>
        <span class="r-list r-yi"><b>宜</b><span class="words">${list(day.yi)}</span></span>
        <span class="r-list r-ji"><b>忌</b><span class="words">${list(day.ji)}</span></span>
      </button>`;
  }

  function render(): void {
    const now = sgNow();
    const todayKey = dayKey(now);
    const all = searchDays(query);
    const shown = query.includePast ? all : all.filter((d) => dayKey(d) >= todayKey);
    const hidden = all.length - shown.length;

    let results = '';
    let lastMonth = 0;
    for (const day of shown) {
      if (query.month === 0 && day.m !== lastMonth) {
        lastMonth = day.m;
        results += `<h3 class="month-head">${day.y}年${day.m}月</h3>`;
      }
      results += resultHtml(day, dayKey(day) === todayKey);
    }

    const range = `${query.year}年${query.month === 0 ? '全年' : `${query.month}月`}`;
    const countLine = query.includePast
      ? `${range} ${kindText()}「${esc(query.activity)}」共 <b>${shown.length}</b> 天`
      : `${range} ${kindText()}「${esc(query.activity)}」从今天起有 <b>${shown.length}</b> 天`;

    const activityButtons = (list: string[]) =>
      list.map((a) => `<button data-activity="${esc(a)}" class="${a === query.activity ? 'current' : ''}">${esc(a)}</button>`).join('');

    root.innerHTML = `
      <header class="topbar more-bar">
        <button class="back-btn" data-act="back" aria-label="返回月历">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 3.5 7 12l8.5 8.5" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>返回
        </button>
        <div class="more-title">黄道吉日查询</div>
      </header>

      <section class="card search-form">
        <div class="form-row">
          <span class="form-label">类别</span>
          <div class="seg">
            <button data-kind="yi" class="${query.kind === 'yi' ? 'on yi' : ''}" aria-pressed="${query.kind === 'yi'}">宜</button>
            <button data-kind="ji" class="${query.kind === 'ji' ? 'on ji' : ''}" aria-pressed="${query.kind === 'ji'}">忌</button>
          </div>
        </div>
        <div class="form-row">
          <span class="form-label">事项</span>
          <button class="activity-btn" data-act="activity">${esc(query.activity)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 8 12 16.5 20.5 8" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        </div>
        <div class="form-row">
          <span class="form-label">年份</span>
          <div class="year-step">
            <button data-year="-1" aria-label="上一年"${query.year <= MIN_YEAR ? ' disabled' : ''}>−</button>
            <span>${query.year}年</span>
            <button data-year="1" aria-label="下一年"${query.year >= MAX_YEAR ? ' disabled' : ''}>+</button>
          </div>
        </div>
        <div class="form-row top">
          <span class="form-label">月份</span>
          <div class="month-chips">
            <button data-month="0" class="all${query.month === 0 ? ' on' : ''}">全年</button>
            ${Array.from({ length: 12 }, (_, i) => i + 1)
              .map((m) => `<button data-month="${m}" class="${query.month === m ? 'on' : ''}">${m}月</button>`)
              .join('')}
          </div>
        </div>
      </section>

      <p class="result-count">${countLine}</p>
      ${
        hidden > 0 || query.includePast
          ? `<button class="past-btn" data-act="past" aria-pressed="${query.includePast}">${
              query.includePast ? '只看今天以后的日子' : `也显示已经过去的 ${hidden} 天`
            }</button>`
          : ''
      }
      ${shown.length ? '<p class="result-hint">点一下日子，可以看那一天的详细内容</p>' : '<p class="result-empty">没有找到合适的日子</p>'}
      <div class="results">${results}</div>
      ${query.year < MAX_YEAR ? `<button class="past-btn next-year" data-year="1">看下一年（${query.year + 1}年）</button>` : ''}
      ${shown.length > 6 ? '<button class="big-btn back-bottom" data-act="top">回到最上面</button>' : ''}

      <dialog class="picker activity-picker">
        <h2>选事项</h2>
        <div class="picker-body">
          <h3>常用</h3>
          <div class="activity-grid">${activityButtons(COMMON_ACTIVITIES)}</div>
          <h3>全部</h3>
          <div class="activity-grid">${activityButtons(OTHER_ACTIVITIES)}</div>
          <button class="picker-cancel" data-close>关闭</button>
        </div>
      </dialog>
    `;
  }

  root.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const dialog = root.querySelector<HTMLDialogElement>('dialog.activity-picker');
    if (dialog && target === dialog) {
      dialog.close();
      return;
    }
    const btn = target.closest<HTMLButtonElement>('button');
    if (!btn) return;
    const data = btn.dataset;

    if (data.y) {
      opts.openDay({ y: Number(data.y), m: Number(data.m), d: Number(data.d) });
      return;
    }
    if (data.act === 'activity') {
      dialog?.showModal();
      dialog?.querySelector('.current')?.scrollIntoView({ block: 'center' });
      return;
    }
    if (data.act === 'top') {
      window.scrollTo({ top: 0 });
      return;
    }
    if ('close' in data) {
      dialog?.close();
      return;
    }

    if (data.kind) query.kind = data.kind as SearchKind;
    else if (data.activity) query.activity = data.activity;
    else if (data.year) query.year = Math.min(MAX_YEAR, Math.max(MIN_YEAR, query.year + Number(data.year)));
    else if (data.month) query.month = Number(data.month);
    else if (data.act === 'past') query.includePast = !query.includePast;
    else return; // 返回键由 ui.ts 处理

    const keep = window.scrollY;
    render();
    window.scrollTo({ top: keep });
  });

  return {
    show: render,
    saveScroll() {
      scroll = window.scrollY;
    },
    savedScroll: () => scroll,
  };
}
