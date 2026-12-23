import { Lunar } from 'lunar-typescript';
import { describe, expect, it } from 'vitest';
import { buildIcs, listDays } from '../ics/ics.mjs';
import { getDayInfo } from '../src/almanac';
import { currentTimeIndex, getMonthShenfo, getMoreInfo } from '../src/more';
import { CUSTOM_SHENFO, mergeShenfo } from '../src/shenfo';

/** 农历某月某日是公历哪一天 */
function lunarDay(year: number, month: number, day: number) {
  const s = Lunar.fromYmd(year, month, day).getSolar();
  return getDayInfo(s.getYear(), s.getMonth(), s.getDay());
}

describe('时辰吉凶 2026-12-23', () => {
  const more = getMoreInfo(2026, 12, 23);

  it('13 个时辰: 早子, 丑 … 亥, 晚子', () => {
    expect(more.times.map((t) => t.label)).toEqual([
      '早子时', '丑时', '寅时', '卯时', '辰时', '巳时', '午时', '未时', '申时', '酉时', '戌时', '亥时', '晚子时',
    ]);
    expect(more.times[0].range).toBe('00:00–00:59');
    expect(more.times[1].range).toBe('01:00–02:59');
    expect(more.times[11].range).toBe('21:00–22:59');
    expect(more.times[12].range).toBe('23:00–23:59');
  });

  it('早子时和晚子时不一样', () => {
    expect(more.times[0].ganzhi).toBe('戊子');
    expect(more.times[0].luck).toBe('凶');
    expect(more.times[0].chongAnimal).toBe('马');
    expect(more.times[0].chongGanzhi).toBe('壬午');
    expect(more.times[12].ganzhi).toBe('庚子');
    expect(more.times[12].luck).toBe('吉');
  });

  it('今天的晚子时 = 明天的早子时 (连续 40 天都对)', () => {
    for (let d = 1; d <= 30; d++) {
      const today = getMoreInfo(2027, 4, d).times[12];
      const tomorrow = (d < 30 ? getMoreInfo(2027, 4, d + 1) : getMoreInfo(2027, 5, 1)).times[0];
      expect({ ...today, label: '', range: '' }).toEqual({ ...tomorrow, label: '', range: '' });
    }
  });

  it('每个时辰都有吉凶、宜、忌、冲', () => {
    for (const t of more.times) {
      expect(['吉', '凶']).toContain(t.luck);
      expect(t.yi.length).toBeGreaterThan(0);
      expect(t.ji.length).toBeGreaterThan(0);
      expect(t.chongAnimal).toMatch(/^[鼠牛虎兔龙蛇马羊猴鸡狗猪]$/);
      expect(t.sha).toMatch(/^[东南西北]$/);
    }
  });

  it('现在是哪个时辰', () => {
    expect(currentTimeIndex(0)).toBe(0); // 00:xx 早子
    expect(currentTimeIndex(1)).toBe(1); // 丑
    expect(currentTimeIndex(2)).toBe(1);
    expect(currentTimeIndex(3)).toBe(2); // 寅
    expect(currentTimeIndex(12)).toBe(6); // 午
    expect(currentTimeIndex(22)).toBe(11); // 亥
    expect(currentTimeIndex(23)).toBe(12); // 晚子
  });
});

describe('当日 2026-12-23', () => {
  const more = getMoreInfo(2026, 12, 23);

  it('彭祖百忌, 胎神, 星宿, 黄道黑道, 吉神, 凶煞', () => {
    expect(more.pengzu).toEqual(['辛不合酱主人不尝', '未不服药毒气入肠']);
    expect(more.taishen).toBe('厨灶厕 外西南');
    expect(more.xiu).toBe('壁水獝');
    expect(more.xiuLuck).toBe('吉');
    expect(more.xiuGong).toBe('北方玄武');
    expect([more.tianshen, more.tianshenType, more.tianshenLuck]).toEqual(['勾陈', '黑道', '凶']);
    expect(more.jishen).toEqual(['要安']);
    expect(more.xiongsha).toEqual(['月煞', '月虚', '月害', '四击', '勾陈']);
  });

  it('下一个节气: 小寒 2027-01-05 22:10, 还有 13 天', () => {
    expect(more.jieqiToday).toBeNull();
    expect(more.nextJieqi).toEqual({ name: '小寒', y: 2027, m: 1, d: 5, week: 2, time: '22:10', daysLeft: 13 });
  });

  it('节气当天: 显示当天的节气, 下一个是再下一个', () => {
    const dongzhi = getMoreInfo(2026, 12, 22);
    expect(dongzhi.jieqiToday?.name).toBe('冬至');
    expect(dongzhi.jieqiToday?.time).toBe('04:50');
    expect(dongzhi.nextJieqi.name).toBe('小寒');
    expect(dongzhi.nextJieqi.daysLeft).toBe(14);
  });
});

describe('神佛', () => {
  it('自己加的: 农历十一月十五 无极老母娘圣诞', () => {
    expect(getDayInfo(2026, 12, 23).shenfo).toEqual(['无极老母娘圣诞']);
  });

  it('data/shenfo.json 每一项都写对了', () => {
    expect(CUSTOM_SHENFO.length).toBeGreaterThan(0);
    for (const c of CUSTOM_SHENFO) {
      expect(Number.isInteger(c.月) && c.月 >= 1 && c.月 <= 12, `月 要是 1 到 12: ${JSON.stringify(c)}`).toBe(true);
      expect(Number.isInteger(c.日) && c.日 >= 1 && c.日 <= 30, `日 要是 1 到 30: ${JSON.stringify(c)}`).toBe(true);
      expect(typeof c.名称 === 'string' && c.名称.trim().length > 0, `名称 不能空: ${JSON.stringify(c)}`).toBe(true);
    }
  });

  it('佛、道两边都有的只显示一次', () => {
    expect(lunarDay(2027, 1, 9).shenfo.filter((n) => n.includes('玉皇'))).toEqual(['玉皇上帝圣诞']);
    expect(lunarDay(2027, 4, 8).shenfo.filter((n) => n.includes('释迦牟尼佛'))).toEqual(['释迦牟尼佛圣诞']);
    const guanyin = lunarDay(2027, 2, 19).shenfo;
    expect(guanyin).toContain('观世音菩萨圣诞');
    expect(guanyin.filter((n) => n.includes('观音'))).toEqual([]);
    expect(mergeShenfo(['玉皇上帝圣诞'], ['玉皇上帝诞', '观音大士诞'], ['观世音菩萨圣诞'])).toEqual(['玉皇上帝圣诞', '观音大士诞']);
  });

  it('整年都没有 "犯者…" 的警告文字, 也没有不是圣诞的忌日', () => {
    const all = new Set<string>();
    for (let m = 1; m <= 12; m++) for (const s of getMonthShenfo(2027, m)) s.names.forEach((n) => all.add(n));
    expect(all.size).toBeGreaterThan(100);
    for (const name of all) {
      expect(name).not.toMatch(/犯|死|夺纪|减寿|杨公忌|^月朔$|^月望$|^月晦$|斗降|四天王巡行|九毒日|人神在阴/);
    }
    expect(all).toContain('天后妈祖圣诞');
    expect(all).toContain('阿弥陀佛圣诞');
    expect(all).toContain('尾牙');
  });

  it('本月神佛: 2026 年 12 月有 23 号', () => {
    const dec = getMonthShenfo(2026, 12);
    expect(dec.find((s) => s.d === 23)).toEqual({ d: 23, lunar: '十一月十五', names: ['无极老母娘圣诞'] });
  });
});

describe('初一十五提醒文件', () => {
  const from = { y: 2026, m: 12, d: 24 };
  const days = listDays(from, 3);
  const ics = buildIcs(from, 3);

  it('3 年里每个初一、十五都有, 而且日期真的是初一、十五', () => {
    expect(days.length).toBeGreaterThanOrEqual(73);
    expect(days.length).toBeLessThanOrEqual(76);
    for (const day of days) {
      const y = Number(day.date.slice(0, 4));
      const m = Number(day.date.slice(4, 6));
      const d = Number(day.date.slice(6, 8));
      const info = getDayInfo(y, m, d);
      expect(info.lunarText).toBe(day.summary);
      expect(day.summary).toMatch(/(初一|十五)$/);
      expect(day.date >= '20261224' && day.date <= '20291224').toBe(true);
    }
    expect(days[0]).toMatchObject({ date: '20270108', summary: '农历十二月初一' });
  });

  it('初一和十五轮流出现, 相隔 13 到 16 天', () => {
    for (let i = 1; i < days.length; i++) {
      expect(days[i].kind).not.toBe(days[i - 1].kind);
      const gap = (Date.parse(iso(days[i].date)) - Date.parse(iso(days[i - 1].date))) / 86_400_000;
      expect(gap).toBeGreaterThanOrEqual(13);
      expect(gap).toBeLessThanOrEqual(16);
    }
  });

  it('文件格式: 每个活动是全天, 前一天早上 8 点提醒', () => {
    const lines = ics.split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines[lines.length - 2]).toBe('END:VCALENDAR');
    const count = (text: string) => lines.filter((l) => l === text).length;
    expect(count('BEGIN:VEVENT')).toBe(days.length);
    expect(count('END:VEVENT')).toBe(days.length);
    expect(count('BEGIN:VALARM')).toBe(days.length);
    expect(count('TRIGGER:-PT16H')).toBe(days.length); // 当天 0 点往前 16 小时 = 前一天早上 8 点
    expect(count('ACTION:DISPLAY')).toBe(days.length);
    expect(lines.filter((l) => l.startsWith('DTSTART;VALUE=DATE:')).length).toBe(days.length);
    expect(new Set(lines.filter((l) => l.startsWith('UID:'))).size).toBe(days.length);
    for (const line of lines) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});

function iso(date: string): string {
  return `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}T00:00:00Z`;
}
