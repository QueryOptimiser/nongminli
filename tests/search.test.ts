import { Solar } from 'lunar-typescript';
import { describe, expect, it } from 'vitest';
import { ALL_ACTIVITIES, COMMON_ACTIVITIES, OTHER_ACTIVITIES, searchDays } from '../src/search';

describe('黄道吉日查询', () => {
  it('宜 嫁娶 2026 全年: 头三个是 1月5日、7日、8日 (和旧 app 的画面一样)', () => {
    const days = searchDays({ kind: 'yi', activity: '嫁娶', year: 2026, month: 0 });
    expect(days.slice(0, 3).map((d) => `${d.m}-${d.d}`)).toEqual(['1-5', '1-7', '1-8']);
    for (const d of days) expect(d.yi).toContain('嫁娶');

    const jan7 = days[1];
    expect([jan7.ganzhiYear, jan7.ganzhiMonth, jan7.ganzhiDay, jan7.chongAnimal]).toEqual(['乙巳', '己丑', '辛巳', '猪']);
    // 旧 app 的画面上这一天的宜是 11 项; 库里多一项 "牧养" (排在 纳畜 后面)。照库的内容显示, 不自己删改。
    const oldApp = ['嫁娶', '祭祀', '祈福', '求嗣', '动土', '会亲友', '起基', '造仓', '纳畜', '开厕', '进人口'];
    expect(jan7.yi.filter((a) => a !== '牧养')).toEqual(oldApp);
    expect(jan7.yi).toContain('牧养');
    expect(jan7.ji).toEqual(['掘井', '安葬', '栽种', '出行', '作灶', '开市', '入宅', '安门']);

    const jan8 = days[2];
    expect([jan8.ganzhiDay, jan8.chongAnimal]).toEqual(['壬午', '鼠']);
    // 旧 app 画面上看得到的是 嫁娶 祭祀 祈福 求嗣 开光 移徙 …; 库里 开光 后面多一项 "入宅"
    expect(jan8.yi.slice(0, 7)).toEqual(['嫁娶', '祭祀', '祈福', '求嗣', '开光', '入宅', '移徙']);
  });

  it('宜 开市 2026年1月 有 5 号', () => {
    const days = searchDays({ kind: 'yi', activity: '开市', year: 2026, month: 1 });
    expect(days.map((d) => d.d)).toContain(5);
    for (const d of days) {
      expect(d.m).toBe(1);
      expect(d.yi).toContain('开市');
    }
  });

  it('忌 开市 2026年12月 有 23 号, 而且查 "宜" 时没有这一天', () => {
    const ji = searchDays({ kind: 'ji', activity: '开市', year: 2026, month: 12 });
    expect(ji.map((d) => d.d)).toContain(23);
    for (const d of ji) expect(d.ji).toContain('开市');
    const yi = searchDays({ kind: 'yi', activity: '开市', year: 2026, month: 12 });
    expect(yi.map((d) => d.d)).not.toContain(23);
  });

  it('全年 = 12 个月加起来, 日期从小到大', () => {
    const year = searchDays({ kind: 'yi', activity: '入宅', year: 2027, month: 0 });
    let total = 0;
    for (let m = 1; m <= 12; m++) total += searchDays({ kind: 'yi', activity: '入宅', year: 2027, month: m }).length;
    expect(year.length).toBe(total);
    expect(year.length).toBeGreaterThan(20);
    const keys = year.map((d) => d.m * 100 + d.d);
    expect(keys).toEqual([...keys].sort((a, b) => a - b));
  });

  it('常用事项排最前, 而且都查得到', () => {
    expect(COMMON_ACTIVITIES.slice(0, 5)).toEqual(['嫁娶', '入宅', '移徙', '开市', '出行']);
    for (const a of COMMON_ACTIVITIES) {
      expect(ALL_ACTIVITIES).toContain(a);
      expect(OTHER_ACTIVITIES).not.toContain(a);
    }
    expect(new Set(ALL_ACTIVITIES).size).toBe(ALL_ACTIVITIES.length);
  });

  it('可以选的事项 = 12 年里每日宜忌真的出现过的事项, 不多不少', () => {
    const seen = new Set<string>();
    let s = Solar.fromYmd(2020, 1, 1);
    for (let i = 0; i < 365 * 12; i++) {
      const lunar = s.getLunar();
      for (const a of lunar.getDayYi(1)) seen.add(a);
      for (const a of lunar.getDayJi(1)) seen.add(a);
      s = s.next(1);
    }
    seen.delete('无');
    seen.delete('馀事勿取');
    expect([...seen].sort()).toEqual([...ALL_ACTIVITIES].sort());
  });
});
