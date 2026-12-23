import { describe, expect, it } from 'vitest';
import { chongAges, getDayInfo, getMonthGrid, zodiacRelations } from '../src/almanac';
import { addMonths, daysInMonth, sgNow, weekday } from '../src/sgtime';

describe('2026-12-23', () => {
  const day = getDayInfo(2026, 12, 23);

  it('农历日期', () => {
    expect(day.lunarText).toBe('农历十一月十五');
    expect(day.lunarMonthBig).toBe(true);
  });

  it('干支和生肖', () => {
    expect(day.ganzhiYear).toBe('丙午');
    expect(day.ganzhiMonth).toBe('庚子');
    expect(day.ganzhiDay).toBe('辛未');
    expect(day.shengxiao).toBe('马');
  });

  it('宜 以 安床 架马 祭祀 开头', () => {
    expect(day.yi.slice(0, 3)).toEqual(['安床', '架马', '祭祀']);
  });

  it('忌', () => {
    expect(day.ji).toEqual(['作灶', '安门', '造桥', '开市', '安葬']);
  });

  it('冲牛 煞西, 乙丑 42 岁', () => {
    expect(day.chongAnimal).toBe('牛');
    expect(day.sha).toBe('西');
    expect(day.chongGanzhi).toBe('乙丑');
    expect(day.chongAges).toEqual([42]);
  });

  it('五行: 路旁土, 值星 危', () => {
    expect(day.nayin).toBe('路旁土');
    expect(day.zhixing).toBe('危');
  });

  it('福神西北 喜神西南 财神正东', () => {
    expect(day.fu).toBe('西北');
    expect(day.xi).toBe('西南');
    expect(day.cai).toBe('正东');
  });

  it('星期三', () => {
    expect(day.week).toBe(3);
  });
});

describe('2026-01-05', () => {
  const day = getDayInfo(2026, 1, 5);

  it('宜 包括 开市 和 嫁娶', () => {
    expect(day.yi).toContain('开市');
    expect(day.yi).toContain('嫁娶');
  });

  it('春节前还是乙巳年', () => {
    expect(day.ganzhiYear).toBe('乙巳');
    expect(day.ganzhiMonth).toBe('己丑');
    expect(day.ganzhiDay).toBe('己卯');
    expect(day.lunarText).toBe('农历十一月十七');
  });
});

describe('2026 年 12 月的月历', () => {
  const grid = getMonthGrid(2026, 12);
  const label = (d: number) => grid.days[d - 1].cellLabel;

  it('31 天, 1 号是星期二, 星期日排第一', () => {
    expect(grid.days.length).toBe(31);
    expect(grid.leadingBlanks).toBe(2);
  });

  it('普通日子显示农历日', () => {
    expect(label(1)).toBe('廿三');
    expect(label(23)).toBe('十五');
    expect(grid.days[22].cellKind).toBe('day');
  });

  it('节气代替农历日', () => {
    expect(label(7)).toBe('大雪');
    expect(label(22)).toBe('冬至');
    expect(grid.days[21].cellKind).toBe('jieqi');
  });

  it('初一显示农历月名', () => {
    expect(label(9)).toBe('冬月');
    expect(grid.days[8].cellKind).toBe('month');
  });
});

describe('节日', () => {
  it('除夕和春节', () => {
    expect(getDayInfo(2027, 2, 5).cellLabel).toBe('除夕');
    const cny = getDayInfo(2027, 2, 6);
    expect(cny.cellLabel).toBe('春节');
    expect(cny.cellKind).toBe('festival');
    expect(cny.lunarText).toBe('农历正月初一');
    expect(cny.ganzhiYear).toBe('丁未');
    expect(cny.shengxiao).toBe('羊');
  });

  it('三个字的节日在格子里去掉 "节" 字', () => {
    const midAutumn = getDayInfo(2026, 9, 25);
    expect(midAutumn.festivals).toContain('中秋节');
    expect(midAutumn.cellLabel).toBe('中秋');
  });

  it('闰月', () => {
    const day = getDayInfo(2025, 7, 25);
    expect(day.lunarText).toBe('农历闰六月初一');
    expect(day.cellLabel).toBe('闰六月');
    expect(day.lunarMonthBig).toBe(false);
  });
});

describe('冲的虚岁', () => {
  it('同一年出生是 1 岁和 61 岁', () => {
    expect(chongAges('丙午', '丙午')).toEqual([1, 61]);
  });
  it('超过 100 岁的不显示', () => {
    expect(chongAges('丙午', '乙丑')).toEqual([42]);
    expect(chongAges('丙午', '乙巳')).toEqual([2, 62]);
    expect(chongAges('丙午', '丙寅')).toEqual([41]);
    expect(chongAges('丙午', '丁卯')).toEqual([40, 100]);
  });
});

describe('生肖和当天地支的关系', () => {
  it('2026-12-23 未日: 合 马 兔 猪, 冲 牛, 害 鼠', () => {
    const z = getDayInfo(2026, 12, 23).zodiac;
    expect(z).toEqual({ dayAnimal: '羊', liuhe: '马', sanhe: ['猪', '兔'], chong: '牛', hai: '鼠' });
  });

  it('连续 60 天, 相冲的生肖都和黄历的 "冲" 一样', () => {
    for (let d = 1; d <= 60; d++) {
      const m = d <= 31 ? 1 : 2;
      const day = getDayInfo(2027, m, d <= 31 ? d : d - 31 > 28 ? 28 : d - 31);
      expect(day.zodiac.chong).toBe(day.chongAnimal);
    }
  });

  it('十二地支的整张表', () => {
    const row = (zhi: string) => {
      const z = zodiacRelations(zhi);
      return [z.dayAnimal, z.liuhe, [...z.sanhe].sort().join(''), z.chong, z.hai].join(' ');
    };
    const sorted = (s: string) => [...s].sort().join('');
    // 生肖 六合 三合 冲 害
    expect(row('子')).toBe(`鼠 牛 ${sorted('龙猴')} 马 羊`);
    expect(row('丑')).toBe(`牛 鼠 ${sorted('蛇鸡')} 羊 马`);
    expect(row('寅')).toBe(`虎 猪 ${sorted('马狗')} 猴 蛇`);
    expect(row('卯')).toBe(`兔 狗 ${sorted('羊猪')} 鸡 龙`);
    expect(row('辰')).toBe(`龙 鸡 ${sorted('猴鼠')} 狗 兔`);
    expect(row('巳')).toBe(`蛇 猴 ${sorted('鸡牛')} 猪 虎`);
    expect(row('午')).toBe(`马 羊 ${sorted('虎狗')} 鼠 牛`);
    expect(row('未')).toBe(`羊 马 ${sorted('猪兔')} 牛 鼠`);
    expect(row('申')).toBe(`猴 蛇 ${sorted('鼠龙')} 虎 猪`);
    expect(row('酉')).toBe(`鸡 龙 ${sorted('蛇牛')} 兔 狗`);
    expect(row('戌')).toBe(`狗 兔 ${sorted('虎马')} 龙 鸡`);
    expect(row('亥')).toBe(`猪 虎 ${sorted('兔羊')} 蛇 猴`);
  });
});

describe('新加坡时间', () => {
  it('UTC 下午 4 点是新加坡隔天午夜', () => {
    expect(sgNow(Date.UTC(2026, 11, 22, 15, 59))).toEqual({ y: 2026, m: 12, d: 22, hour: 23, minute: 59 });
    expect(sgNow(Date.UTC(2026, 11, 22, 16, 0))).toEqual({ y: 2026, m: 12, d: 23, hour: 0, minute: 0 });
  });
  it('跨年', () => {
    expect(sgNow(Date.UTC(2026, 11, 31, 16, 0))).toEqual({ y: 2027, m: 1, d: 1, hour: 0, minute: 0 });
  });
  it('月份计算', () => {
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2027, 2)).toBe(28);
    expect(weekday(2026, 12, 23)).toBe(3);
    expect(addMonths(2026, 12, 1)).toEqual({ y: 2027, m: 1 });
    expect(addMonths(2026, 1, -1)).toEqual({ y: 2025, m: 12 });
  });
});
