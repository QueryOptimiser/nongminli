// 设定只存在这部手机的浏览器里 (localStorage), 不会传到任何地方。

export interface Settings {
  /** 字体大小的倍数 */
  scale: number;
  /** 他的生肖, 没设定是空的 */
  zodiac: string;
  /** 要不要显示天气 */
  weather: boolean;
}

export const SCALES = [
  { value: 1, label: '标准' },
  { value: 1.15, label: '大' },
  { value: 1.3, label: '特大' },
];

export const ZODIAC_ANIMALS = [...'鼠牛虎兔龙蛇马羊猴鸡狗猪'];

const KEY = 'nml-settings';
const DEFAULTS: Settings = { scale: 1, zodiac: '', weather: true };

/** 存的内容如果坏了或者被改过, 就用默认的 */
export function cleanSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>;
  return {
    scale: SCALES.some((s) => s.value === r.scale) ? (r.scale as number) : DEFAULTS.scale,
    zodiac: typeof r.zodiac === 'string' && ZODIAC_ANIMALS.includes(r.zodiac) ? r.zodiac : '',
    weather: typeof r.weather === 'boolean' ? r.weather : DEFAULTS.weather,
  };
}

export function loadSettings(): Settings {
  try {
    return cleanSettings(JSON.parse(localStorage.getItem(KEY) ?? 'null'));
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* 存不了就只在这次打开时有效 */
  }
}

export function applyScale(scale: number): void {
  document.documentElement.style.setProperty('--text-scale', String(scale));
}
