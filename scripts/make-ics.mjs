// 做出 reminders/chuyi-shiwu.ics: 从今天 (新加坡时间) 起 3 年的初一、十五。
// 用法: node scripts/make-ics.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildIcs, listDays } from '../ics/ics.mjs';

const sg = new Date(Date.now() + 8 * 3600 * 1000);
const from = { y: sg.getUTCFullYear(), m: sg.getUTCMonth() + 1, d: sg.getUTCDate() };
const days = listDays(from, 3);
mkdirSync('reminders', { recursive: true });
writeFileSync('reminders/chuyi-shiwu.ics', buildIcs(from, 3));
console.log(`写好了 reminders/chuyi-shiwu.ics: ${days.length} 个日子, 从 ${days[0].date} 到 ${days[days.length - 1].date}`);
