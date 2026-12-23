// 神佛圣诞和民俗节日: 把几个来源合在一起, 去掉重复。
//   1. data/shenfo.json  自己加的
//   2. lunar-typescript 佛历的纪念日 (getFoto().getOtherFestivals())
//   3. lunar-typescript 道历的节日 (getTao().getFestivals())
//   4. lunar-typescript 佛历的 "因果犯忌" 表 (getFoto().getFestivals())
//   5. lunar-typescript 的其他传统节日 (getOtherFestivals())
// 第 3、4 项里有很多不是圣诞的日子 (月朔、杨公忌、斗降 …), 只留名称里有 诞/成道/出家/涅槃/飞升 的。
// 第 4 项附带的 "犯者…" 警告文字一律不用。
import type { Lunar } from 'lunar-typescript';
import customFile from '../data/shenfo.json';

export interface CustomShenfo {
  月: number;
  日: number;
  名称: string;
}

export const CUSTOM_SHENFO: CustomShenfo[] = customFile.神佛;

const HOLY_DAY = /诞|飞升|成道|得道|出家|涅槃|成佛/;

/** 用来比较两个名称是不是同一个: "玉皇上帝诞" 和 "玉皇上帝圣诞" 算同一个 */
export function shenfoKey(name: string): string {
  return name
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/圣诞|诞辰/g, '诞')
    .replace(/观音大士|观音菩萨/g, '观世音菩萨')
    .replace(/[\s，,、。]/g, '');
}

export function mergeShenfo(...lists: string[][]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of lists.flat()) {
    const clean = name.trim();
    if (!clean) continue;
    const key = shenfoKey(clean);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

export function getShenfo(lunar: Lunar): string[] {
  const month = lunar.getMonth(); // 闰月是负数
  const day = lunar.getDay();
  const custom = CUSTOM_SHENFO.filter((c) => c.月 === month && c.日 === day).map((c) => String(c.名称));
  const foto = lunar.getFoto();
  return mergeShenfo(
    custom,
    foto.getOtherFestivals(),
    lunar
      .getTao()
      .getFestivals()
      .map((f) => f.getName())
      .filter((n) => HOLY_DAY.test(n)),
    foto
      .getFestivals()
      .map((f) => f.getName())
      .filter((n) => HOLY_DAY.test(n)),
    lunar.getOtherFestivals(),
  );
}
