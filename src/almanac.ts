// 所有黄历内容都来自 lunar-typescript, 这里只做整理, 不自己编内容。
import { LunarMonth, LunarUtil, Solar } from 'lunar-typescript';
import { daysInMonth, weekday } from './sgtime';
import { getShenfo } from './shenfo';
import { sgHoliday, shortHoliday, solarFestivals } from './holidays';

const GAN = '甲乙丙丁戊己庚辛壬癸';
const ZHI = '子丑寅卯辰巳午未申酉戌亥';
const LUNAR_MONTH_NUM = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
export const WEEK_NAMES = ['日', '一', '二', '三', '四', '五', '六'];

const ANIMALS = '鼠牛虎兔龙蛇马羊猴鸡狗猪';

export const MIN_YEAR = 1901;
export const MAX_YEAR = 2100;

export type LabelKind = 'festival' | 'holiday' | 'jieqi' | 'month' | 'day';

export interface DayInfo {
  y: number;
  m: number;
  d: number;
  /** 0 = 星期日 */
  week: number;
  /** 例: 农历十一月十五 */
  lunarText: string;
  /** 例: 十一月, 闰六月 */
  lunarMonthText: string;
  /** 例: 十五 */
  lunarDayText: string;
  /** 农历月大 (30 天) 还是月小 (29 天) */
  lunarMonthBig: boolean;
  ganzhiYear: string;
  ganzhiMonth: string;
  ganzhiDay: string;
  /** 年的生肖 (以春节为界) */
  shengxiao: string;
  jieqi: string;
  festivals: string[];
  /** 新加坡公共假期的名称 (人力部公布的), 不是假期就是 null */
  publicHoliday: string | null;
  /** 公历的节日 (情人节、平安夜 …), 已去掉中国大陆的纪念日 */
  solarFestivals: string[];
  /** 神佛圣诞和民俗节日 (已去掉重复) */
  shenfo: string[];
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
  /** 当天的地支和十二生肖的关系 */
  zodiac: ZodiacRelations;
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

export interface ZodiacRelations {
  /** 当天地支的生肖, 例: 未日 → 羊 */
  dayAnimal: string;
  /** 六合的生肖 (1 个) */
  liuhe: string;
  /** 三合的生肖 (2 个) */
  sanhe: string[];
  /** 相冲的生肖 */
  chong: string;
  /** 相害的生肖 */
  hai: string;
}

/**
 * 当天的地支和十二生肖的关系。只是照固定的规则查表, 没有任何 "运势" 文字。
 * 六合、相冲: 用 lunar-typescript 里的表 (HE_ZHI_6, CHONG)。
 * 三合: 申子辰、亥卯未、寅午戌、巳酉丑。 相害: 子未、丑午、寅巳、卯辰、申亥、酉戌。
 */
export function zodiacRelations(dayZhi: string): ZodiacRelations {
  const i = ZHI.indexOf(dayZhi);
  if (i < 0) throw new Error('不认识的地支: ' + dayZhi);
  const animalOf = (zhi: string) => ANIMALS[ZHI.indexOf(zhi)];
  return {
    dayAnimal: ANIMALS[i],
    liuhe: animalOf(LunarUtil.HE_ZHI_6[i]),
    sanhe: [ANIMALS[(i + 4) % 12], ANIMALS[(i + 8) % 12]],
    chong: animalOf(LunarUtil.CHONG[i]),
    hai: ANIMALS[(19 - i) % 12],
  };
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
  const publicHoliday = sgHoliday(y, m, d);
  // 假期名称已经有的 (元旦、劳动节、圣诞节) 就不再重复
  const solarFests = solarFestivals(solar).filter((name) => name !== publicHoliday);

  let cellLabel = dayName;
  let cellKind: LabelKind = 'day';
  if (festivals.length > 0) {
    cellLabel = shortFestival(festivals[0]);
    cellKind = 'festival';
  } else if (publicHoliday) {
    cellLabel = shortHoliday(publicHoliday);
    cellKind = 'holiday';
  } else if (jieqi) {
    cellLabel = jieqi;
    cellKind = 'jieqi';
  } else if (solarFests.length > 0) {
    cellLabel = shortFestival(solarFests[0]);
    cellKind = 'festival';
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
    lunarMonthText: monthName,
    lunarDayText: dayName,
    lunarMonthBig: LunarMonth.fromYm(lunar.getYear(), lunarMonth)!.getDayCount() === 30,
    ganzhiYear,
    ganzhiMonth: lunar.getMonthInGanZhi(),
    ganzhiDay: lunar.getDayInGanZhi(),
    shengxiao: lunar.getYearShengXiao(),
    jieqi,
    festivals,
    publicHoliday,
    solarFestivals: solarFests,
    shenfo: getShenfo(lunar),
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
    zodiac: zodiacRelations(lunar.getDayZhi()),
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
