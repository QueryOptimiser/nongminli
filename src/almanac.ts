// 所有黄历内容都来自 lunar-typescript, 这里只做整理, 不自己编内容。
import { LunarMonth, Solar } from 'lunar-typescript';
import { daysInMonth, weekday } from './sgtime';

const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const LUNAR_MONTH_NUM = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
export const WEEK_NAMES = ['日', '一', '二', '三', '四', '五', '六'];

export const MIN_YEAR = 1901;
export const MAX_YEAR = 2100;

export type LabelKind = 'festival' | 'jieqi' | 'month' | 'day';

export interface DayInfo {
  y: number;
  m: number;
  d: number;
  /** 0 = 星期日 */
  week: number;
  /** 例: 农历十一月十五 */
  lunarText: string;
  /** 农历月大 (30 天) 还是月小 (29 天) */
  lunarMonthBig: boolean;
  ganzhiYear: string;
  ganzhiMonth: string;
  ganzhiDay: string;
  /** 年的生肖 (以春节为界) */
  shengxiao: string;
  jieqi: string;
  festivals: string[];
  yi: string[];
  ji: string[];
  /** 冲的生肖, 例: 牛 */
  chongAnimal: string;
  /** 冲的干支, 例: 乙丑 */
  chongGanzhi: string;
  /** 冲的人的虚岁, 例: [42] 或 [15, 75] */
  chongAges: number[];
  /** 煞的方位, 例: 西 */
  sha: string;
  nayin: string;
  /** 建除十二值星, 例: 危 */
  zhixing: string;
  fu: string;
  xi: string;
  cai: string;
  /** 月历格子里日期下面的那一行字 */
  cellLabel: string;
  cellKind: LabelKind;
}

function ganzhiIndex(gz: string): number {
  for (let i = 0; i < 60; i++) {
    if (GAN[i % 10] + ZHI[i % 12] === gz) return i;
  }
  throw new Error('不认识的干支: ' + gz);
}

/**
 * 被冲的人今年几岁 (虚岁)。
 * 出生那年算 1 岁, 每过一个春节加 1 岁。同一个干支每 60 年一轮, 所以 100 岁以内最多有两个岁数。
 */
export function chongAges(yearGanzhi: string, chongGanzhi: string): number[] {
  const base = ((ganzhiIndex(yearGanzhi) - ganzhiIndex(chongGanzhi) + 60) % 60) + 1;
  return base + 60 <= 100 ? [base, base + 60] : [base];
}

/** 格子太窄, 三个字的节日去掉 "节" 字: 中秋节 → 中秋 */
function shortFestival(name: string): string {
  return name.length > 2 && name.endsWith('节') ? name.slice(0, -1) : name;
}

export function getDayInfo(y: number, m: number, d: number): DayInfo {
  const solar = Solar.fromYmd(y, m, d);
  const lunar = solar.getLunar();

  const lunarMonth = lunar.getMonth(); // 闰月是负数
  const monthName = (lunarMonth < 0 ? '闰' : '') + LUNAR_MONTH_NUM[Math.abs(lunarMonth) - 1] + '月';
  const dayName = lunar.getDayInChinese();

  const ganzhiYear = lunar.getYearInGanZhi();
  const chongGanzhi = lunar.getDayChongGan() + lunar.getDayChong();
  const festivals = lunar.getFestivals();
  const jieqi = lunar.getJieQi();

  let cellLabel = dayName;
  let cellKind: LabelKind = 'day';
  if (festivals.length > 0) {
    cellLabel = shortFestival(festivals[0]);
    cellKind = 'festival';
  } else if (jieqi) {
    cellLabel = jieqi;
    cellKind = 'jieqi';
  } else if (lunar.getDay() === 1) {
    cellLabel = lunar.getMonthInChinese() + '月';
    cellKind = 'month';
  }

  return {
    y,
    m,
    d,
    week: weekday(y, m, d),
    lunarText: '农历' + monthName + dayName,
    lunarMonthBig: LunarMonth.fromYm(lunar.getYear(), lunarMonth)!.getDayCount() === 30,
    ganzhiYear,
    ganzhiMonth: lunar.getMonthInGanZhi(),
    ganzhiDay: lunar.getDayInGanZhi(),
    shengxiao: lunar.getYearShengXiao(),
    jieqi,
    festivals,
    yi: lunar.getDayYi(1),
    ji: lunar.getDayJi(1),
    chongAnimal: lunar.getDayChongShengXiao(),
    chongGanzhi,
    chongAges: chongAges(ganzhiYear, chongGanzhi),
    sha: lunar.getDaySha(),
    nayin: lunar.getDayNaYin(),
    zhixing: lunar.getZhiXing(),
    fu: lunar.getDayPositionFuDesc(2),
    xi: lunar.getDayPositionXiDesc(),
    cai: lunar.getDayPositionCaiDesc(),
    cellLabel,
    cellKind,
  };
}

export interface MonthGrid {
  y: number;
  m: number;
  /** 1 号前面要空几格 (星期日排第一) */
  leadingBlanks: number;
  days: DayInfo[];
}

export function getMonthGrid(y: number, m: number): MonthGrid {
  const days: DayInfo[] = [];
  const n = daysInMonth(y, m);
  for (let d = 1; d <= n; d++) days.push(getDayInfo(y, m, d));
  return { y, m, leadingBlanks: weekday(y, m, 1), days };
}
