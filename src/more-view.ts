// 画 "更多" 画面 (只负责排版, 内容来自 more.ts)
import { WEEK_NAMES } from './almanac';
import { currentTimeIndex, getMonthShenfo, getMoreInfo, type JieqiInfo } from './more';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

const words = (list: string[]) => `<span class="words">${list.map((w) => `<span>${esc(w)}</span>`).join('')}</span>`;

function jieqiLine(j: JieqiInfo): string {
  return `${j.y}年${j.m}月${j.d}日 星期${WEEK_NAMES[j.week]} ${j.time}`;
}

/** nowHour: 选中的是今天时传现在几点 (新加坡时间), 不是今天传 null */
export function renderMoreView(sel: { y: number; m: number; d: number }, nowHour: number | null): string {
  const info = getMoreInfo(sel.y, sel.m, sel.d);
  const current = nowHour === null ? -1 : currentTimeIndex(nowHour);
  const luckClass = (luck: string) => (luck === '吉' ? 'ji-luck' : 'xiong-luck');

  const chips = info.times
    .map(
      (t, i) =>
        `<span class="time-chip ${luckClass(t.luck)}${i === current ? ' now' : ''}"><b>${esc(t.label.replace('时', ''))}</b>${esc(t.luck)}</span>`,
    )
    .join('');

  const blocks = info.times
    .map(
      (t, i) => `
      <div class="time-block${i === current ? ' now' : ''}">
        <div class="time-head">
          <span class="luck ${luckClass(t.luck)}">${esc(t.luck)}</span>
          <span class="time-name">${esc(t.label)}</span>
          <span class="time-range">${t.range}</span>
          ${i === current ? '<span class="now-tag">现在</span>' : ''}
        </div>
        <div class="time-sub">${esc(t.ganzhi)}时　${esc(t.tianshen)}(${esc(t.tianshenType)})</div>
        <div class="time-row yi"><span class="label">宜</span>${words(t.yi)}</div>
        <div class="time-row ji"><span class="label">忌</span>${words(t.ji)}</div>
        <div class="time-row chong"><span class="label">冲</span><span>冲${esc(t.chongAnimal)}(${esc(t.chongGanzhi)})煞${esc(t.sha)}</span></div>
      </div>`,
    )
    .join('');

  const item = (label: string, body: string) => `<div class="info-row"><div class="info-label">${label}</div><div class="info-body">${body}</div></div>`;

  const next = info.nextJieqi;
  const monthShenfo = getMonthShenfo(sel.y, sel.m);

  return `
    <header class="topbar more-bar">
      <button class="back-btn" data-act="back" aria-label="返回月历">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 3.5 7 12l8.5 8.5" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>返回
      </button>
      <div class="more-title">${sel.y}年${sel.m}月${sel.d}日</div>
    </header>

    <section class="card">
      <h2>时辰吉凶</h2>
      ${
        current >= 0
          ? `<p class="now-line">现在是 <b>${esc(info.times[current].label)}</b>（${info.times[current].range}），<b class="${luckClass(
              info.times[current].luck,
            )}-text">${esc(info.times[current].luck)}</b></p>`
          : ''
      }
      <div class="time-chips">${chips}</div>
      ${blocks}
    </section>

    <section class="card">
      <h2>当日</h2>
      ${item('黄道黑道', `${esc(info.tianshen)}（${esc(info.tianshenType)}日）<b class="${luckClass(info.tianshenLuck)}-text">${esc(info.tianshenLuck)}</b>`)}
      ${item('二十八宿', `${esc(info.xiu)}（${esc(info.xiuGong)}）<b class="${luckClass(info.xiuLuck)}-text">${esc(info.xiuLuck)}</b><div class="song">${esc(info.xiuSong)}</div>`)}
      ${item('彭祖百忌', info.pengzu.map((p) => `<div>${esc(p)}</div>`).join(''))}
      ${item('胎神', esc(info.taishen))}
      ${item('吉神', words(info.jishen))}
      ${item('凶煞', words(info.xiongsha))}
    </section>

    <section class="card">
      <h2>节气</h2>
      ${info.jieqiToday ? item('这一天', `<b>${esc(info.jieqiToday.name)}</b><div>${info.jieqiToday.time} 交节</div>`) : ''}
      ${item(
        '下一个',
        `<b>${esc(next.name)}</b><div>${jieqiLine(next)}</div><div>${next.daysLeft === 1 ? '就是明天' : `还有 ${next.daysLeft} 天`}</div>`,
      )}
      <p class="note">节气时间是新加坡时间</p>
    </section>

    <section class="card">
      <h2>${sel.m}月神佛</h2>
      ${
        monthShenfo.length
          ? monthShenfo
              .map(
                (s) =>
                  `<div class="shenfo-item${s.d === sel.d ? ' sel' : ''}"><div class="shenfo-date">${sel.m}月${s.d}日　${esc(
                    s.lunar,
                  )}</div><div class="shenfo-names">${s.names.map(esc).join('、')}</div></div>`,
              )
              .join('')
          : '<p class="note">这个月没有</p>'
      }
    </section>

    <button class="big-btn back-bottom" data-act="back">返回月历</button>
  `;
}
