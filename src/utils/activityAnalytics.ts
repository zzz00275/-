import type {
  DualFusedData,
  MacAppItem,
  MacBrowserTitleItem,
  MacFusedData,
  RouteSampleData,
  RouteStayPoint,
  RouteTrackPoint,
  WeeklyDayRecord,
  WeeklyOverviewData,
} from '../types/activity';

/**
 * Formats nullable numeric metrics without ever coercing missing values into 0.
 */
export function formatNullableMetric(
  value: number | null | undefined,
  options?: { decimals?: number; suffix?: string; emptyLabel?: string }
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return options?.emptyLabel ?? '缺失';
  }
  const decimals = options?.decimals ?? 0;
  const formatted =
    decimals > 0
      ? value.toLocaleString('zh-CN', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })
      : Math.round(value).toLocaleString('zh-CN');
  return options?.suffix ? `${formatted}${options.suffix}` : formatted;
}

export function formatMinutesAsHoursMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) {
    return '缺失';
  }
  const totalMin = Math.round(minutes);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}

export interface WeeklySummaryMetrics {
  dayCount: number;
  avgSleepHours: number | null;
  avgSteps: number | null;
  totalSteps: number;
  avgActiveKcal: number | null;
  avgHeartRate: number | null;
  avgIphoneMinutes: number | null;
  avgAndroidMinutes: number | null;
  avgMacMinutes: number | null;
  completeness: {
    health: number;
    iphone: number;
    android: number;
    mac: number;
    gps_route: number;
  };
}

function meanOfValid(values: Array<number | null | undefined>): number | null {
  const valid = values.filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
  if (valid.length === 0) return null;
  return valid.reduce((sum, v) => sum + v, 0) / valid.length;
}

/**
 * Computes multi-day averages strictly excluding missing (`null`) records
 * so missing data is never silently treated as zero.
 */
export function computeWeeklySummary(days: WeeklyDayRecord[]): WeeklySummaryMetrics {
  const dayCount = days.length;
  const validSteps = days
    .map((d) => d.activity.steps)
    .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));

  return {
    dayCount,
    avgSleepHours: meanOfValid(days.map((d) => d.sleep.total_hours)),
    avgSteps: meanOfValid(days.map((d) => d.activity.steps)),
    totalSteps: validSteps.reduce((acc, v) => acc + v, 0),
    avgActiveKcal: meanOfValid(days.map((d) => d.activity.active_kcal)),
    avgHeartRate: meanOfValid(days.map((d) => d.activity.heart_rate_avg)),
    avgIphoneMinutes: meanOfValid(days.map((d) => d.screen_minutes.iphone)),
    avgAndroidMinutes: meanOfValid(days.map((d) => d.screen_minutes.android)),
    avgMacMinutes: meanOfValid(days.map((d) => d.screen_minutes.mac)),
    completeness: {
      health: days.filter((d) => d.data_status.health === 'ok').length,
      iphone: days.filter((d) => d.data_status.iphone === 'ok').length,
      android: days.filter((d) => d.data_status.android === 'ok').length,
      mac: days.filter((d) => d.data_status.mac === 'ok').length,
      gps_route: days.filter((d) => d.data_status.gps_route === 'ok').length,
    },
  };
}

export interface MacTitleFilterOptions {
  search: string;
  browser: string;
  profile: string;
  subscene: string;
}

export interface MacTitleFilterResult {
  items: MacBrowserTitleItem[];
  totalMinutes: number;
}

export function normalizeProfileLabel(profile: string | null | undefined): string {
  const trimmed = (profile ?? '').trim();
  return trimmed.length > 0 ? trimmed : '未识别账号';
}

export function filterMacBrowserTitles(
  titles: MacBrowserTitleItem[],
  filters: MacTitleFilterOptions
): MacTitleFilterResult {
  const q = filters.search.trim().toLowerCase();

  const items = titles.filter((item) => {
    if (filters.browser !== 'ALL' && item.app !== filters.browser) {
      return false;
    }
    const normalizedProfile = normalizeProfileLabel(item.profile);
    if (filters.profile !== 'ALL' && normalizedProfile !== filters.profile) {
      return false;
    }
    if (filters.subscene !== 'ALL' && item.subscene !== filters.subscene) {
      return false;
    }
    if (q.length > 0) {
      const haystack = `${item.title ?? ''} ${item.domain ?? ''} ${item.subscene ?? ''} ${item.app ?? ''} ${normalizedProfile}`.toLowerCase();
      if (!haystack.includes(q)) {
        return false;
      }
    }
    return true;
  });

  const totalMinutes = Number(items.reduce((sum, r) => sum + r.minutes, 0).toFixed(1));
  return { items, totalMinutes };
}

export type MacAppSortKey = 'fused_minutes' | 'kc_minutes' | 'aw_fill_minutes' | 'switches' | 'share_pct';

export function sortMacApps(
  apps: MacAppItem[],
  sortKey: MacAppSortKey,
  direction: 'asc' | 'desc'
): MacAppItem[] {
  const factor = direction === 'asc' ? 1 : -1;
  return [...apps].sort((a, b) => {
    const diff = a[sortKey] - b[sortKey];
    if (diff !== 0) return diff * factor;
    return a.app.localeCompare(b.app, 'zh-CN');
  });
}

export interface ProjectedRoutePoint {
  index: number;
  x: number;
  y: number;
  lat: number;
  lon: number;
  alt: number;
  speed: number;
  t: string;
  timeLabel: string;
  cumulativeKm: number;
}

export interface ProjectedStayPoint {
  name: string;
  arrival: string;
  departure: string | null;
  x: number;
  y: number;
  lat: number;
  lon: number;
}

export interface RouteProjection {
  points: ProjectedRoutePoint[];
  stays: ProjectedStayPoint[];
  minSpeed: number;
  maxSpeed: number;
  minAlt: number;
  maxAlt: number;
  totalComputedKm: number;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function extractTimeLabel(isoTimestamp: string): string {
  const match = isoTimestamp.match(/T(\d{2}:\d{2})/);
  return match ? match[1] : isoTimestamp;
}

/**
 * Projects GPS coordinates into a responsive SVG coordinate frame while preserving aspect ratio
 * and computing per-point cumulative distance and telemetry min/max bounds.
 */
export function buildRouteProjection(
  points: RouteTrackPoint[],
  stays: RouteStayPoint[],
  width = 860,
  height = 400,
  pad = 48
): RouteProjection {
  if (points.length === 0) {
    return {
      points: [],
      stays: [],
      minSpeed: 0,
      maxSpeed: 0,
      minAlt: 0,
      maxAlt: 0,
      totalComputedKm: 0,
    };
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minSpeed = Infinity;
  let maxSpeed = -Infinity;
  let minAlt = Infinity;
  let maxAlt = -Infinity;

  for (const p of points) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lon < minLon) minLon = p.lon;
    if (p.lon > maxLon) maxLon = p.lon;
    if (p.speed < minSpeed) minSpeed = p.speed;
    if (p.speed > maxSpeed) maxSpeed = p.speed;
    if (p.alt < minAlt) minAlt = p.alt;
    if (p.alt > maxAlt) maxAlt = p.alt;
  }

  const lonSpan = Math.max(maxLon - minLon, 0.0001);
  const latSpan = Math.max(maxLat - minLat, 0.0001);
  const usableW = width - pad * 2;
  const usableH = height - pad * 2;

  const project = (lat: number, lon: number) => ({
    x: Number((pad + ((lon - minLon) / lonSpan) * usableW).toFixed(2)),
    y: Number((pad + ((maxLat - lat) / latSpan) * usableH).toFixed(2)),
  });

  let cumulativeKm = 0;
  const projectedPoints: ProjectedRoutePoint[] = points.map((p, idx) => {
    if (idx > 0) {
      const prev = points[idx - 1];
      cumulativeKm += haversineKm(prev.lat, prev.lon, p.lat, p.lon);
    }
    const { x, y } = project(p.lat, p.lon);
    return {
      index: idx,
      x,
      y,
      lat: p.lat,
      lon: p.lon,
      alt: p.alt,
      speed: p.speed,
      t: p.t,
      timeLabel: extractTimeLabel(p.t),
      cumulativeKm: Number(cumulativeKm.toFixed(2)),
    };
  });

  const projectedStays: ProjectedStayPoint[] = stays.map((s) => {
    const { x, y } = project(s.lat, s.lon);
    return {
      ...s,
      x,
      y,
    };
  });

  return {
    points: projectedPoints,
    stays: projectedStays,
    minSpeed,
    maxSpeed,
    minAlt,
    maxAlt,
    totalComputedKm: Number(cumulativeKm.toFixed(2)),
  };
}

/**
 * Interpolates a clean, accessible color scale for speed (blue -> teal -> amber)
 * or elevation (emerald -> cyan -> indigo).
 */
export function interpolateRouteColor(
  value: number,
  min: number,
  max: number,
  mode: 'speed' | 'elevation'
): string {
  const ratio = max <= min ? 0.5 : Math.max(0, Math.min(1, (value - min) / (max - min)));

  const stops: Array<[number, number, number]> =
    mode === 'speed'
      ? [
          [37, 99, 235], // cobalt #2563EB (slow)
          [13, 148, 136], // teal #0D9488 (medium)
          [217, 119, 6], // amber #D97706 (fast)
        ]
      : [
          [16, 185, 129], // emerald #10B981 (low)
          [14, 165, 233], // sky #0EA5E9 (mid)
          [79, 70, 229], // indigo #4F46E5 (high)
        ];

  const scaled = ratio * (stops.length - 1);
  const idx = Math.min(Math.floor(scaled), stops.length - 2);
  const localT = scaled - idx;
  const c0 = stops[idx];
  const c1 = stops[idx + 1];
  const r = Math.round(c0[0] + (c1[0] - c0[0]) * localT);
  const g = Math.round(c0[1] + (c1[1] - c0[1]) * localT);
  const b = Math.round(c0[2] + (c1[2] - c0[2]) * localT);
  return `rgb(${r}, ${g}, ${b})`;
}

export type ImportedJsonResult =
  | { kind: 'weekly'; data: WeeklyOverviewData }
  | { kind: 'dual'; data: DualFusedData }
  | { kind: 'mac'; data: MacFusedData }
  | { kind: 'route'; data: RouteSampleData }
  | { kind: 'unknown'; error: string };

/**
 * Auto-detects the repository's 4 JSON payload formats so users can drop in
 * local real JSON files without configuration.
 */
export function detectImportedJsonKind(payload: unknown): ImportedJsonResult {
  if (!payload || typeof payload !== 'object') {
    return { kind: 'unknown', error: 'JSON 内容必须为对象结构' };
  }
  const obj = payload as Record<string, unknown>;

  if (Array.isArray(obj.days) && obj.meta && typeof obj.meta === 'object') {
    return { kind: 'weekly', data: payload as WeeklyOverviewData };
  }
  if (
    typeof obj.date === 'string' &&
    obj.summary &&
    Array.isArray(obj.iphone_top_apps) &&
    obj.hourly_screen
  ) {
    return { kind: 'dual', data: payload as DualFusedData };
  }
  if (
    typeof obj.date === 'string' &&
    obj.summary &&
    Array.isArray(obj.apps) &&
    Array.isArray(obj.browser_titles)
  ) {
    return { kind: 'mac', data: payload as MacFusedData };
  }
  if (obj.meta && Array.isArray(obj.points) && Array.isArray(obj.stays)) {
    return { kind: 'route', data: payload as RouteSampleData };
  }

  return {
    kind: 'unknown',
    error: '无法识别的数据结构：请导入 weekly_overview / dual_fused / mac_fused / route_sample 格式的 JSON。',
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '缺失';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportWeeklyDaysToCsv(days: WeeklyDayRecord[]): string {
  const headers = [
    '日期',
    '睡眠时长(h)',
    '睡眠窗口',
    '深睡(m)',
    '核心睡眠(m)',
    'REM(m)',
    '步数',
    '活动能耗(kcal)',
    '锻炼(m)',
    '站立(h)',
    '平均心率(bpm)',
    '最高心率(bpm)',
    '饮水(ml)',
    '步行识别(m)',
    '骑行识别(m)',
    '乘车识别(m)',
    'iPhone(m)',
    '安卓(m)',
    'Mac(m)',
  ];

  const rows = days.map((d) => [
    d.date,
    d.sleep.total_hours,
    d.sleep.window,
    d.sleep.deep_minutes,
    d.sleep.core_minutes,
    d.sleep.rem_minutes,
    d.activity.steps,
    d.activity.active_kcal,
    d.activity.exercise_minutes,
    d.activity.stand_hours,
    d.activity.heart_rate_avg,
    d.activity.heart_rate_max,
    d.activity.water_ml,
    d.motion_minutes.walking,
    d.motion_minutes.cycling,
    d.motion_minutes.automotive,
    d.screen_minutes.iphone,
    d.screen_minutes.android,
    d.screen_minutes.mac,
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
