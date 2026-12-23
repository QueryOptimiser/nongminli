// 做 "初一、十五" 提醒用的日历文件 (.ics)。和 app 分开, 不会被打包进 app。
import { Solar } from 'lunar-typescript';

const MONTHS = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
const pad = (n, len = 2) => String(n).padStart(len, '0');
const ymd = (s) => `${pad(s.getYear(), 4)}${pad(s.getMonth())}${pad(s.getDay())}`;

/**
 * 从 from 那天起 (包括那天), 到 years 年后的同一天为止, 找出每个初一和十五。
 * @param {{y: number, m: number, d: number}} from
 * @param {number} years
 */
export function listDays(from, years = 3) {
  const endKey = (from.y + years) * 10000 + from.m * 100 + from.d;
  const out = [];
  for (let s = Solar.fromYmd(from.y, from.m, from.d); s.getYear() * 10000 + s.getMonth() * 100 + s.getDay() <= endKey; s = s.next(1)) {
    const lunar = s.getLunar();
    const day = lunar.getDay();
    if (day !== 1 && day !== 15) continue;
    const month = lunar.getMonth();
    out.push({
      date: ymd(s),
      nextDate: ymd(s.next(1)),
      kind: day === 1 ? 'chuyi' : 'shiwu',
      summary: `农历${month < 0 ? '闰' : ''}${MONTHS[Math.abs(month) - 1]}月${day === 1 ? '初一' : '十五'}`,
    });
  }
  return out;
}

/**
 * 每个初一、十五是一个 "全天" 活动, 提醒在前一天早上 8 点 (全天活动从 0 点算起, 往前 16 小时)。
 * @param {{y: number, m: number, d: number}} from
 * @param {number} years
 */
export function buildIcs(from, years = 3) {
  const stamp = `${pad(from.y, 4)}${pad(from.m)}${pad(from.d)}T000000Z`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//nongminli//chuyi-shiwu//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:初一十五',
    'X-WR-TIMEZONE:Asia/Singapore',
  ];
  for (const e of listDays(from, years)) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.date}-${e.kind}@nongminli`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${e.date}`,
      `DTEND;VALUE=DATE:${e.nextDate}`,
      `SUMMARY:${e.summary}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:明天是${e.summary}`,
      'TRIGGER:-PT16H',
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
