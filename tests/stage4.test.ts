import { Lunar, Solar } from 'lunar-typescript';
import { describe, expect, it } from 'vitest';
import day24 from './fixtures/weather-24h.json';
import outlook from './fixtures/weather-outlook.json';
import { getDayInfo, getMonthGrid } from '../src/almanac';
import { ALL_TERMS, GLOSSARY, explain } from '../src/glossary';
import { SG_HOLIDAYS, SG_HOLIDAY_YEARS, sgHoliday } from '../src/holidays';
import { getMoreInfo } from '../src/more';
import { ALL_ACTIVITIES } from '../src/search';
import { cleanSettings } from '../src/settings';
import { weekday } from '../src/sgtime';
import { parseWeather, stillUseful, translateForecast } from '../src/weather';

describe('新加坡公共假期 (人力部的日期)', () => {
  // 人力部网页上写的星期几 (0 = 星期日)。日期抄错的话, 星期几就会对不上。
  const MOM: Array<[string, string, number]> = [
    ['2025-01-01', '元旦', 3], ['2025-01-29', '农历新年', 3], ['2025-01-30', '农历新年', 4], ['2025-03-31', '开斋节', 1],
    ['2025-04-18', '耶稣受难日', 5], ['2025-05-01', '劳动节', 4], ['2025-05-03', '投票日', 6], ['2025-05-12', '卫塞节', 1],
    ['2025-06-07', '哈芝节', 6], ['2025-08-09', '国庆日', 6], ['2025-10-20', '屠妖节', 1], ['2025-12-25', '圣诞节', 4],
    ['2026-01-01', '元旦', 4], ['2026-02-17', '农历新年', 2], ['2026-02-18', '农历新年', 3], ['2026-03-21', '开斋节', 6],
    ['2026-04-03', '耶稣受难日', 5], ['2026-05-01', '劳动节', 5], ['2026-05-27', '哈芝节', 3], ['2026-05-31', '卫塞节', 0],
    ['2026-06-01', '卫塞节补假', 1], ['2026-08-09', '国庆日', 0], ['2026-08-10', '国庆日补假', 1], ['2026-11-08', '屠妖节', 0],
    ['2026-11-09', '屠妖节补假', 1], ['2026-12-25', '圣诞节', 5],
    ['2027-01-01', '元旦', 5], ['2027-02-06', '农历新年', 6], ['2027-02-07', '农历新年', 0], ['2027-02-08', '农历新年补假', 1],
    ['2027-03-10', '开斋节', 3], ['2027-03-26', '耶稣受难日', 5], ['2027-05-01', '劳动节', 6], ['2027-05-17', '哈芝节', 1],
    ['2027-05-20', '卫塞节', 4], ['2027-08-09', '国庆日', 1], ['2027-10-28', '屠妖节', 4], ['2027-12-25', '圣诞节', 6],
  ];

  it('2025 到 2027 年和人力部的表一模一样, 星期几也对 (以后加新的年份不用改这里)', () => {
    const checked = SG_HOLIDAYS.filter((h) => h.日期 >= '2025' && h.日期 < '2028');
    expect(checked.map((h) => [h.日期, h.名称])).toEqual(MOM.map(([date, name]) => [date, name]));
    for (const [date, , week] of MOM) {
      const [y, m, d] = date.split('-').map(Number);
      expect(weekday(y, m, d), date).toBe(week);
    }
    for (const year of [2025, 2026, 2027]) expect(SG_HOLIDAY_YEARS).toContain(year);
  });

  it('文件里每一项的格式都对, 没有重复的日期', () => {
    for (const h of SG_HOLIDAYS) {
      expect(h.日期, JSON.stringify(h)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const [y, m, d] = h.日期.split('-').map(Number);
      expect(new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10), `没有这一天: ${h.日期}`).toBe(h.日期);
      expect(h.名称.trim().length, JSON.stringify(h)).toBeGreaterThan(0);
    }
    expect(new Set(SG_HOLIDAYS.map((h) => h.日期)).size).toBe(SG_HOLIDAYS.length);
  });

  it('农历新年两天正好是正月初一、初二; 补假都是星期一, 前一天是星期日的假期', () => {
    for (const year of SG_HOLIDAY_YEARS) {
      const first = Lunar.fromYmd(year, 1, 1).getSolar();
      const second = Lunar.fromYmd(year, 1, 2).getSolar();
      expect(sgHoliday(first.getYear(), first.getMonth(), first.getDay())).toBe('农历新年');
      expect(sgHoliday(second.getYear(), second.getMonth(), second.getDay())).toBe('农历新年');
    }
    for (const h of SG_HOLIDAYS.filter((x) => x.名称.endsWith('补假'))) {
      const [y, m, d] = h.日期.split('-').map(Number);
      expect(weekday(y, m, d)).toBe(1);
      const sunday = Solar.fromYmd(y, m, d).next(-1);
      expect(sgHoliday(sunday.getYear(), sunday.getMonth(), sunday.getDay())).toBe(h.名称.replace('补假', ''));
    }
  });

  it('没有资料的年份不显示公共假期 (不乱猜)', () => {
    expect(getDayInfo(2024, 8, 9).publicHoliday).toBeNull();
    expect(getDayInfo(2024, 12, 25).publicHoliday).toBeNull();
    expect(getDayInfo(2024, 12, 25).cellLabel).toBe('圣诞'); // 节日名称还是有, 只是不标成公共假期
  });

  it('月历上的显示', () => {
    expect(getDayInfo(2026, 12, 25)).toMatchObject({ publicHoliday: '圣诞节', cellLabel: '圣诞节', cellKind: 'holiday', solarFestivals: [] });
    expect(getDayInfo(2026, 12, 24)).toMatchObject({ publicHoliday: null, cellLabel: '平安夜', solarFestivals: ['平安夜'] });
    expect(getDayInfo(2027, 2, 6)).toMatchObject({ publicHoliday: '农历新年', cellLabel: '春节', cellKind: 'festival' });
    expect(getDayInfo(2027, 2, 7)).toMatchObject({ publicHoliday: '农历新年', cellLabel: '新年', cellKind: 'holiday' });
    expect(getDayInfo(2027, 2, 8)).toMatchObject({ publicHoliday: '农历新年补假', cellLabel: '补假' });
    expect(getDayInfo(2027, 3, 26)).toMatchObject({ publicHoliday: '耶稣受难日', cellLabel: '受难日' });
    expect(getDayInfo(2026, 12, 22).cellLabel).toBe('冬至');
  });

  it('中国大陆的纪念日一个都不出现', () => {
    const banned = /建党|建军|国庆节|青年节|植树节|儿童节|教师节|消费者|全国|中国|纪念日|解放|回归|愚人节/;
    for (const year of [2026, 2027]) {
      for (let m = 1; m <= 12; m++) {
        for (const day of getMonthGrid(year, m).days) {
          for (const name of [day.cellLabel, ...day.solarFestivals, ...day.festivals, day.publicHoliday ?? '']) {
            expect(name, `${year}-${m}-${day.d}`).not.toMatch(banned);
          }
        }
      }
    }
    expect(getDayInfo(2026, 7, 1).solarFestivals).toEqual([]);
    expect(getDayInfo(2026, 8, 1).solarFestivals).toEqual([]);
    expect(getDayInfo(2026, 10, 1).solarFestivals).toEqual([]);
    expect(getDayInfo(2026, 2, 14).solarFestivals).toEqual(['情人节']);
  });
});

describe('用语解释', () => {
  it('每一条都有解释, 没有重复的用语', () => {
    const seen = new Set<string>();
    for (const category of GLOSSARY) {
      for (const term of category.terms) {
        expect(term.text.length, term.term).toBeGreaterThan(1);
        expect(seen.has(term.term), `重复: ${term.term}`).toBe(false);
        seen.add(term.term);
      }
    }
    expect(ALL_TERMS.length).toBeGreaterThan(170);
  });

  it('黄道吉日查询里可以选的每一个事项都查得到解释', () => {
    for (const activity of ALL_ACTIVITIES) expect(explain(activity), activity).not.toBeNull();
  });

  it('一整年里, 画面上点得到的每一个字都查得到解释', () => {
    const missing = new Set<string>();
    const need = (text: string) => {
      if (!explain(text)) missing.add(text);
    };
    let s = Solar.fromYmd(2027, 1, 1);
    for (let i = 0; i < 365; i++) {
      const y = s.getYear();
      const m = s.getMonth();
      const d = s.getDay();
      const day = getDayInfo(y, m, d);
      [...day.yi, ...day.ji].forEach(need);
      need(`冲${day.chongAnimal}(${day.chongGanzhi},${day.chongAges.map((a) => `${a}岁`).join('、')})煞${day.sha}`);
      need(day.nayin);
      need(`${day.zhixing}执位`);
      need(`福神:${day.fu}`);
      need(`${day.ganzhiDay}日`);
      if (day.jieqi) need(day.jieqi);
      const more = getMoreInfo(y, m, d);
      need(more.tianshen);
      for (const time of more.times) {
        [...time.yi, ...time.ji].forEach(need);
        need(time.tianshen);
        need(time.tianshenType);
        need(`冲${time.chongAnimal}(${time.chongGanzhi})煞${time.sha}`);
      }
      s = s.next(1);
    }
    expect([...missing]).toEqual([]);
  });

  it('几个例子', () => {
    expect(explain('安床')?.text[0]).toContain('床');
    expect(explain('危执位')?.text[0]).toContain('危日');
    expect(explain('路旁土')?.text[0]).toBe('路旁土属土。');
    expect(explain('冲牛(乙丑,42岁)煞西')?.text[0]).toBe('冲牛：这一天和属牛的人相冲。');
    expect(explain('福神:西北')?.text[0]).toBe('这一天在西北方。');
    expect(explain('合:马 猪 兔')?.title).toBe('生肖 · 合');
    expect(explain('乱写的字')).toBeNull();
  });
});

describe('设定', () => {
  it('坏掉或被乱改的设定会变回默认', () => {
    expect(cleanSettings(null)).toEqual({ scale: 1, zodiac: '', weather: true });
    expect(cleanSettings({ scale: 99, zodiac: '猫', weather: 'yes' })).toEqual({ scale: 1, zodiac: '', weather: true });
    expect(cleanSettings({ scale: 1.3, zodiac: '牛', weather: false })).toEqual({ scale: 1.3, zodiac: '牛', weather: false });
  });
});

describe('天气', () => {
  it('环境局的说法翻成中文; 不认识的照原文', () => {
    expect(translateForecast('Thundery Showers')).toBe('雷阵雨');
    expect(translateForecast('Partly Cloudy (Day)')).toBe('局部多云');
    expect(translateForecast('Fair (Night)')).toBe('晴朗');
    expect(translateForecast('Heavy Thundery Showers with Gusty Winds')).toBe('大雷雨并有阵风');
    expect(translateForecast('Something New')).toBe('Something New');
  });

  it('读懂 data.gov.sg 的回答 (用 2026-12-24 真的回答存下来的样本)', () => {
    const w = parseWeather(day24, outlook, 1000);
    expect(w.now).toMatchObject({ text: '雷阵雨', low: 24, high: 34 });
    expect(w.days.map((d) => `${d.m}-${d.d} ${d.text} ${d.low}-${d.high}`)).toEqual([
      '12-24 雷阵雨 24-34', '12-25 雷阵雨 24-34', '12-26 雷阵雨 24-32', '12-27 阵雨 23-31',
    ]);
  });

  it('格式不对就报错, 不显示乱七八糟的东西', () => {
    expect(() => parseWeather({}, outlook, 0)).toThrow();
    expect(() => parseWeather(day24, { data: { records: [{}] } }, 0)).toThrow();
  });

  it('过时的预报不再显示', () => {
    const w = parseWeather(day24, outlook, 0);
    const dec26noon = Date.UTC(2026, 11, 26, 4);
    const later = stillUseful(w, dec26noon)!;
    expect(later.now).toBeNull();
    expect(later.days.map((d) => d.d)).toEqual([26, 27]);
    expect(stillUseful(w, Date.UTC(2027, 0, 5))).toBeNull();
  });
});
