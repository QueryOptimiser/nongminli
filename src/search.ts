// 黄道吉日查询: 找出 "宜" 或 "忌" 某件事的日子。宜忌内容全部来自 lunar-typescript。
import { LunarUtil, Solar } from 'lunar-typescript';
import { getDayInfo, type DayInfo } from './almanac';
import { daysInMonth } from './sgtime';

export type SearchKind = 'yi' | 'ji';

export interface SearchQuery {
  kind: SearchKind;
  activity: string;
  year: number;
  /** 1 到 12; 0 = 全年 */
  month: number;
}

/** 常用的排在最前面 */
export const COMMON_ACTIVITIES = [
  '嫁娶', '入宅', '移徙', '开市', '出行', '祭祀',
  '祈福', '安床', '动土', '修造', '交易', '纳财',
  '开光', '订盟', '纳采', '会亲友', '安葬', '理发',
];

/** 不是真正的 "事项" */
const NOT_ACTIVITIES = ['无', '馀事勿取'];

/** 这些名称在库的总表里有, 但每日宜忌里从来不出现 (只用在时辰宜忌等地方), 查了也一定是空的 */
const NEVER_IN_DAY_LISTS = [
  '齐醮', '祀灶', '焚香', '订婚', '挽面', '开容', '开井开池', '作陂放水', '伐木做梁', '穿屏扇架',
  '盖屋合脊', '作厕', '造屋', '求财', '买车', '酝酿', '作染', '鼓铸', '见贵', '渡水',
  '剃头', '起基动土', '破屋坏垣', '造仓库', '立券交易', '安机', '会友', '求医疗病',
];

/** 可以查的全部事项, 照库里原来的顺序 (祭祀、婚嫁、丧葬、建造、生意、农牧 …) */
export const ALL_ACTIVITIES: string[] = LunarUtil.YI_JI.filter(
  (a) => !NOT_ACTIVITIES.includes(a) && !NEVER_IN_DAY_LISTS.includes(a),
);

export const OTHER_ACTIVITIES: string[] = ALL_ACTIVITIES.filter((a) => !COMMON_ACTIVITIES.includes(a));

export function searchDays(query: SearchQuery): DayInfo[] {
  const months = query.month === 0 ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [query.month];
  const out: DayInfo[] = [];
  for (const m of months) {
    for (let d = 1; d <= daysInMonth(query.year, m); d++) {
      const lunar = Solar.fromYmd(query.year, m, d).getLunar();
      const list = query.kind === 'yi' ? lunar.getDayYi(1) : lunar.getDayJi(1);
      if (list.includes(query.activity)) out.push(getDayInfo(query.year, m, d));
    }
  }
  return out;
}
