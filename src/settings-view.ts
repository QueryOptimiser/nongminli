// "设定" 画面
import { SCALES, ZODIAC_ANIMALS, type Settings } from './settings';

const BACK_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 3.5 7 12l8.5 8.5" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function renderSettingsView(settings: Settings): string {
  return `
    <header class="topbar more-bar">
      <button class="back-btn" data-act="back" aria-label="返回月历">${BACK_ICON}返回</button>
      <div class="more-title">设定</div>
    </header>

    <section class="card">
      <h2>字体大小</h2>
      <div class="set-body">
        <div class="scale-row">
          ${SCALES.map(
            (s, i) =>
              `<button data-scale="${s.value}" class="scale-btn size-${i}${settings.scale === s.value ? ' on' : ''}" aria-pressed="${settings.scale === s.value}">${s.label}</button>`,
          ).join('')}
        </div>
        <p class="set-sample">宜 嫁娶 祭祀 祈福</p>
      </div>
    </section>

    <section class="card">
      <h2>我的生肖</h2>
      <div class="set-body">
        <p class="set-note">选了以后，碰到冲这个生肖的日子，月历上会有 “冲” 字，下面也会有提醒。</p>
        <div class="zodiac-grid">
          ${ZODIAC_ANIMALS.map(
            (a) => `<button data-zodiac="${a}" class="${settings.zodiac === a ? 'on' : ''}" aria-pressed="${settings.zodiac === a}">${a}</button>`,
          ).join('')}
        </div>
        <button data-zodiac="" class="zodiac-none${settings.zodiac === '' ? ' on' : ''}" aria-pressed="${settings.zodiac === ''}">不设定</button>
      </div>
    </section>

    <section class="card">
      <h2>天气</h2>
      <div class="set-body">
        <div class="scale-row two">
          <button data-weather="on" class="${settings.weather ? 'on' : ''}" aria-pressed="${settings.weather}">显示</button>
          <button data-weather="off" class="${settings.weather ? '' : 'on'}" aria-pressed="${!settings.weather}">不显示</button>
        </div>
        <p class="set-note">天气预报来自新加坡国家环境局（经 data.gov.sg），需要网络。选 “不显示” 的话，这个 app 完全不会连去别的网站。</p>
      </div>
    </section>

    <section class="card">
      <h2>关于</h2>
      <div class="set-body">
        <p class="set-note">没有广告，不用登录，不会收集任何资料。</p>
        <p class="set-note">这里的设定只存在这部手机里。</p>
        <p class="set-note">黄历内容来自开源的 lunar-typescript。公共假期的日期来自新加坡人力部。日期和时间一律用新加坡时间。</p>
      </div>
    </section>

    <button class="big-btn back-bottom" data-act="back">返回月历</button>
  `;
}
