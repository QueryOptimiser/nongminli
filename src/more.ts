// "更多" 画面要用的内容。全部来自 lunar-typescript。
import { Solar } from 'lunar-typescript';
import { getDayInfo } from './almanac';
import { daysInMonth, weekday } from './sgtime';

export interface TimeInfo {
  /** 早子时, 丑时 … 晚子时 */
  label: string;
  /** 例: 23:00–23:59 */
  range: string;
  ganzhi: string;
  /** 吉 或 凶 */
  luck: string;
  /** 值时的天神, 例: 青龙 */
  tianshen: string;
  /** 黄道 或 黑道 */
  tianshenType: string;
  yi: string[];
  ji: string[];
  chongAnimal: string;
  chongGanzhi: string;
  sha: string;
}

export interface JieqiInfo {
  name: string;
  y: number;
  m: number;
  d: number;
  week: number;
  /** 交节时间, 新加坡时间 (和北京时间一样), 例: 22:10 */
  time: string;
  /** 离选中那一天还有几天 */
  daysLeft: number;
}

export interface MoreInfo {
  /** 13 个: 早子, 丑, 寅 … 亥, 晚子 */
  times: TimeInfo[];
  pengzu: string[];
  taishen: string;
  /** 二十八宿, 例: 壁水獝 */
  xiu: string;
  xiuLuck: string;
  /** 例: 北方玄武 */
  xiuGong: string;
  xiuSong: string;
  /** 值日的天神, 例: 勾陈 */
  tianshen: string;
  tianshenType: string;
  tianshenLuck: string;
  jishen: string[];
  xiongsha: string[];
  /** 选中那一天如果正好是节气 */
  jieqiToday: JieqiInfo | null;
  nextJieqi: JieqiInfo;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 现在是第几个时辰 (0 = 早子 00:00–00:59, 12 = 晚子 23:00–23:59) */
export function currentTimeIndex(hour: number): number {
  return hour === 23 ? 12 : Math.floor((hour + 1) / 2);
}

function timeRange(index: number): string {
  if (index === 0) return '00:00–00:59';
  if (index === 12) return '23:00–23:59';
  return `${pad(index * 2 - 1)}:00–${pad(index * 2)}:59`;
}

function daysBetween(a: { y: number; m: number; d: number }, b: { y: number; m: number; d: number }): number {
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86_400_000);
}

function jieqiInfo(name: string, solar: Solar, from: { y: number; m: number; d: number }): JieqiInfo {
  const y = solar.getYear();
  const m = solar.getMonth();
  const d = solar.getDay();
  let hour = solar.getHour();
  let minute = solar.getMinute();
  // 四舍五入到分钟 (22:09:58 → 22:10); 只有会跨过午夜时不进位
  if (solar.getSecond() >= 30 && !(hour === 23 && minute === 59)) {
    minute += 1;
    if (minute === 60) {
      minute = 0;
      hour += 1;
    }
  }
  return { name, y, m, d, week: weekday(y, m, d), time: `${pad(hour)}:${pad(minute)}`, daysLeft: daysBetween(from, { y, m, d }) };
}

export function getMoreInfo(y: number, m: number, d: number): MoreInfo {
  const lunar = Solar.fromYmd(y, m, d).getLunar();
  const from = { y, m, d };

  const times: TimeInfo[] = lunar.getTimes().map((t, index) => ({
    label: index === 0 ? '早子时' : index === 12 ? '晚子时' : `${t.getZhi()}时`,
    range: timeRange(index),
    ganzhi: t.getGanZhi(),
    luck: t.getTianShenLuck(),
    tianshen: t.getTianShen(),
    tianshenType: t.getTianShenType(),
    yi: t.getYi(),
    ji: t.getJi(),
    chongAnimal: t.getChongShengXiao(),
    chongGanzhi: t.getChongGan() + t.getChong(),
    sha: t.getSha(),
  }));

  const current = lunar.getCurrentJieQi();
  const next = lunar.getNextJieQi(true);

  return {
    times,
    pengzu: [lunar.getPengZuGan(), lunar.getPengZuZhi()],
    taishen: lunar.getDayPositionTai(),
    xiu: lunar.getXiu() + lunar.getZheng() + lunar.getAnimal(),
    xiuLuck: lunar.getXiuLuck(),
    xiuGong: `${lunar.getGong()}方${lunar.getShou()}`,
    xiuSong: lunar.getXiuSong(),
    tianshen: lunar.getDayTianShen(),
    tianshenType: lunar.getDayTianShenType(),
    tianshenLuck: lunar.getDayTianShenLuck(),
    jishen: lunar.getDayJiShen(),
    xiongsha: lunar.getDayXiongSha(),
    jieqiToday: current ? jieqiInfo(current.getName(), current.getSolar(), from) : null,
    nextJieqi: jieqiInfo(next.getName(), next.getSolar(), from),
  };
}

export interface MonthShenfoItem {
  d: number;
  /** 例: 十一月十五 */
  lunar: string;
  names: string[];
}

/** 这个月 (公历) 里所有有神佛圣诞或民俗节日的日子 */
export function getMonthShenfo(y: number, m: number): MonthShenfoItem[] {
  const out: MonthShenfoItem[] = [];
  for (let d = 1; d <= daysInMonth(y, m); d++) {
    const day = getDayInfo(y, m, d);
    if (day.shenfo.length > 0) out.push({ d, lunar: day.lunarMonthText + day.lunarDayText, names: day.shenfo });
  }
  return out;
}
