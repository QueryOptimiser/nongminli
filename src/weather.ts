// 新加坡天气预报。资料来自国家环境局 (NEA), 经 data.gov.sg 的公开 API, 手机直接去拿, 不经过别的服务器。
// 请求里不带任何个人资料, 也不用登录或钥匙。
import { sgNow } from './sgtime';

const API = 'https://api-open.data.gov.sg/v2/real-time/api/';
const CACHE_KEY = 'nml-weather';

export interface WeatherDay {
  y: number;
  m: number;
  d: number;
  /** 中文的天气; 不认识的说法就照原文 (英文) 显示 */
  text: string;
  low: number;
  high: number;
}

export interface Weather {
  /** 手机拿到资料的时间 (毫秒) */
  fetchedAt: number;
  /** 环境局更新预报的时间 */
  updatedAt: number;
  /** 24 小时预报 */
  now: { start: number; end: number; text: string; low: number; high: number } | null;
  /** 未来几天 */
  days: WeatherDay[];
}

/** 环境局固定用的那些说法 */
const FORECAST_TEXT: Record<string, string> = {
  fair: '晴朗',
  'fair and warm': '晴朗炎热',
  'fair & warm': '晴朗炎热',
  'partly cloudy': '局部多云',
  cloudy: '多云',
  hazy: '有烟霾',
  'slightly hazy': '轻微烟霾',
  windy: '有风',
  mist: '薄雾',
  fog: '有雾',
  drizzle: '毛毛雨',
  'light rain': '小雨',
  'moderate rain': '中雨',
  'heavy rain': '大雨',
  'passing showers': '短暂阵雨',
  'light showers': '小阵雨',
  showers: '阵雨',
  'heavy showers': '大阵雨',
  'thundery showers': '雷阵雨',
  'heavy thundery showers': '大雷雨',
  'heavy thundery showers with gusty winds': '大雷雨并有阵风',
};

export function translateForecast(text: string): string {
  const key = text
    .replace(/\((day|night)\)/i, '')
    .trim()
    .toLowerCase();
  return FORECAST_TEXT[key] ?? text;
}

function num(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('天气资料的格式不对');
  return value;
}

function time(value: unknown): number {
  const t = typeof value === 'string' ? Date.parse(value) : NaN;
  if (!Number.isFinite(t)) throw new Error('天气资料的格式不对');
  return t;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function parseWeather(dayJson: any, outlookJson: any, fetchedAt: number): Weather {
  const record = dayJson?.data?.records?.[0];
  const general = record?.general;
  const outlook = outlookJson?.data?.records?.[0];
  if (!general || !outlook || !Array.isArray(outlook.forecasts)) throw new Error('天气资料的格式不对');

  const days: WeatherDay[] = outlook.forecasts.map((f: any) => {
    const t = sgNow(time(f.timestamp));
    return { y: t.y, m: t.m, d: t.d, text: translateForecast(String(f.forecast?.text ?? '')), low: num(f.temperature?.low), high: num(f.temperature?.high) };
  });

  return {
    fetchedAt,
    updatedAt: time(record.updatedTimestamp ?? record.timestamp),
    now: {
      start: time(general.validPeriod?.start),
      end: time(general.validPeriod?.end),
      text: translateForecast(String(general.forecast?.text ?? '')),
      low: num(general.temperature?.low),
      high: num(general.temperature?.high),
    },
    days,
  };
}

async function getJson(name: string): Promise<unknown> {
  const response = await fetch(API + name, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
  if (!response.ok) throw new Error(`data.gov.sg 回答 ${response.status}`);
  return response.json();
}

export async function fetchWeather(): Promise<Weather> {
  const [day, outlook] = await Promise.all([getJson('twenty-four-hr-forecast'), getJson('four-day-outlook')]);
  const weather = parseWeather(day, outlook, Date.now());
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(weather));
  } catch {
    /* 存不了没关系 */
  }
  return weather;
}

export function loadCachedWeather(): Weather | null {
  try {
    const w = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as Weather | null;
    return w && typeof w.fetchedAt === 'number' && Array.isArray(w.days) ? w : null;
  } catch {
    return null;
  }
}

/** 把已经过去的部分去掉; 全部过时了就回 null */
export function stillUseful(weather: Weather, nowMs: number): Weather | null {
  const today = sgNow(nowMs);
  const todayKey = today.y * 10000 + today.m * 100 + today.d;
  const now = weather.now && weather.now.end > nowMs ? weather.now : null;
  const days = weather.days.filter((day) => day.y * 10000 + day.m * 100 + day.d >= todayKey);
  return now || days.length ? { ...weather, now, days } : null;
}
