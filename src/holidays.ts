// 节日和假期。
// 1. 新加坡公共假期: data/sg-holidays.json, 日期照抄人力部网站, 没有资料的年份就不显示。
// 2. 公历的节日: lunar-typescript 的表里大多是中国大陆的纪念日 (建党节、建军节、国庆节 …),
//    所以只挑下面这几个显示, 其他一律不显示。
import type { Solar } from 'lunar-typescript';
import file from '../data/sg-holidays.json';

export interface SgHoliday {
  日期: string;
  名称: string;
}

export const SG_HOLIDAYS: SgHoliday[] = file.假期;

const byDate = new Map<string, string>(SG_HOLIDAYS.map((h) => [h.日期, h.名称]));
const pad = (n: number) => String(n).padStart(2, '0');

/** 人力部有公布日期的年份 */
export const SG_HOLIDAY_YEARS: number[] = [...new Set(SG_HOLIDAYS.map((h) => Number(h.日期.slice(0, 4))))].sort();

export function sgHoliday(y: number, m: number, d: number): string | null {
  return byDate.get(`${y}-${pad(m)}-${pad(d)}`) ?? null;
}

/** 月历格子很窄, 用短的名称 */
const SHORT: Record<string, string> = { 耶稣受难日: '受难日', 农历新年: '新年' };

export function shortHoliday(name: string): string {
  if (name.endsWith('补假')) return '补假';
  return SHORT[name] ?? name;
}

/** 库里的名称 → 要显示的名称。不在这里的 (大陆的纪念日等) 都不显示。 */
const SOLAR_ALLOWED: Record<string, string> = {
  元旦节: '元旦',
  情人节: '情人节',
  妇女节: '妇女节',
  劳动节: '劳动节',
  母亲节: '母亲节',
  父亲节: '父亲节',
  平安夜: '平安夜',
  圣诞节: '圣诞节',
};

export function solarFestivals(solar: Solar): string[] {
  return solar
    .getFestivals()
    .filter((name) => name in SOLAR_ALLOWED)
    .map((name) => SOLAR_ALLOWED[name]);
}
