// "用语解释" 画面, 和点一个词跳出来的小窗口
import { GLOSSARY, explain } from './glossary';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

const BACK_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 3.5 7 12l8.5 8.5" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function renderGlossaryView(): string {
  return `
    <header class="topbar more-bar">
      <button class="back-btn" data-act="back" aria-label="返回月历">${BACK_ICON}返回</button>
      <div class="more-title">用语解释</div>
    </header>
    <p class="result-hint">在月历和 “更多” 里，点一下任何一个词，也可以看它的解释。</p>
    <div class="glossary-jump">
      ${GLOSSARY.map((cat) => `<button data-jump="g-${cat.id}">${esc(cat.title.replace(/ · /g, '·'))}</button>`).join('')}
    </div>
    ${GLOSSARY.map(
      (cat) => `
      <section class="card glossary-card" id="g-${cat.id}">
        <h2>${esc(cat.title)}</h2>
        ${cat.terms.map((term) => `<div class="gloss"><b>${esc(term.term)}</b><span>${esc(term.text)}</span></div>`).join('')}
      </section>`,
    ).join('')}
    <button class="big-btn back-bottom" data-act="top">回到最上面</button>
  `;
}

/** 小窗口里的内容。找不到解释时也老实说。 */
export function renderTermDialog(raw: string): string {
  const found = explain(raw);
  const title = found?.title ?? raw;
  const text = found?.text ?? ['这个用语暂时没有解释。'];
  return `
    <h2>${esc(title)}</h2>
    <div class="picker-body">
      ${text.map((p) => `<p>${esc(p)}</p>`).join('')}
      <button class="picker-cancel" data-close>关闭</button>
    </div>
  `;
}
