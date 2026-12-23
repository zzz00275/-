import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ComposedChart,
  Area,
  Line,
  Cell,
  LabelList,
} from 'recharts';
import { ArrowUpRight, Download, Check } from 'lucide-react';
import type {
  ActiveTabId,
  DualFusedData,
  MacFusedData,
  WeeklyDayRecord,
  WeeklyOverviewData,
} from '../types/activity';
import {
  computeWeeklySummary,
  formatMinutesAsHoursMinutes,
  formatNullableMetric,
} from '../utils/activityAnalytics';

const DAWN_PRISM_HERO_IMG = '/src/assets/images/dawn_prism_hero_1798009058741.jpg';

interface OverviewViewProps {
  weeklyData: WeeklyOverviewData;
  selectedDate: string;
  dualData: DualFusedData | null;
  macData: MacFusedData | null;
  onSelectDate: (date: string) => void;
  onNavigateTab: (tab: ActiveTabId) => void;
  onExportCsv: () => void;
}

const WEEKDAYS_FULL = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

const SOURCE_COLUMNS: {
  key: keyof WeeklyDayRecord['data_status'];
  label: string;
  targetTab: ActiveTabId;
  orbClass: string;
}[] = [
  { key: 'health', label: '健康', targetTab: 'dual', orbClass: 'bg-emerald-500 text-white shadow-emerald-500/25' },
  { key: 'iphone', label: 'iPhone', targetTab: 'dual', orbClass: 'bg-sky-500 text-white shadow-sky-500/25' },
  { key: 'android', label: '安卓', targetTab: 'dual', orbClass: 'bg-orange-400 text-white shadow-orange-400/25' },
  { key: 'mac', label: 'Mac', targetTab: 'mac', orbClass: 'bg-indigo-500 text-white shadow-indigo-500/25' },
  { key: 'gps_route', label: '轨迹', targetTab: 'route', orbClass: 'bg-rose-500 text-white shadow-rose-500/25' },
];

const SILK_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: 'rgba(255, 255, 255, 0.96)',
  backdropFilter: 'blur(12px)',
  border: '1px solid rgba(24, 24, 27, 0.08)',
  borderRadius: '14px',
  boxShadow: '0 14px 32px -10px rgba(24, 24, 27, 0.14)',
  color: '#18181B',
  fontSize: '12px',
  padding: '10px 14px',
};

function formatDateHeading(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return `${y}年${m}月${d}日 · ${WEEKDAYS_FULL[dt.getDay()] ?? ''}`;
}

function parseSleepWindow(windowStr: string | null): {
  startHour: number;
  endHour: number;
  startLabel: string;
  endLabel: string;
} | null {
  if (!windowStr) return null;
  const parts = windowStr
    .split(/[-–—~]/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length < 2) return null;
  const parseH = (t: string): number | null => {
    const [hh, mm] = t.split(':').map(Number);
    if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
    return hh + mm / 60;
  };
  const s = parseH(parts[0]);
  const e = parseH(parts[1]);
  if (s === null || e === null) return null;
  return { startHour: s, endHour: e, startLabel: parts[0], endLabel: parts[1] };
}

function buildDailyNarrative(day: WeeklyDayRecord): string {
  const macMin = day.screen_minutes.mac ?? 0;
  const phoneMin = (day.screen_minutes.iphone ?? 0) + (day.screen_minutes.android ?? 0);
  const steps = day.activity.steps ?? 0;
  const sleepH = day.sleep.total_hours;

  if (macMin >= 420) {
    return `深度桌面专注日：Mac 活跃 ${(macMin / 60).toFixed(1)} 小时，夜间睡眠 ${
      sleepH !== null ? `${sleepH.toFixed(2)} 小时` : '未采集'
    }`;
  }
  if (steps >= 8000) {
    return `活力步行外出日：累计步行 ${steps.toLocaleString('zh-CN')} 步，双机屏幕收敛至 ${formatMinutesAsHoursMinutes(
      phoneMin
    )}`;
  }
  if (phoneMin >= 600) {
    return `高强度移动双机日：手机累计 ${formatMinutesAsHoursMinutes(
      phoneMin
    )}，全天步行仅 ${steps.toLocaleString('zh-CN')} 步`;
  }
  return `平衡节律观测日：夜间睡眠 ${
    sleepH !== null ? `${sleepH.toFixed(2)} 小时` : '未采集'
  }，步行 ${steps.toLocaleString('zh-CN')} 步`;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  let sweep = endAngle - startAngle;
  if (sweep < 0) sweep += 360;
  if (sweep >= 359.5) sweep = 359.5;
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, startAngle + sweep);
  const largeArc = sweep > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(
    2
  )} ${end.y.toFixed(2)}`;
}

/**
 * Bespoke 24-Hour Solar Circadian Dial (Apple Watch Solar Dial × Gentler Streak × Oura Sculpture)
 * Renders the real sleep window arc + 24 hourly radial activity rays around a luminous center medallion.
 */
const SolarCircadianDial: React.FC<{
  sleepWindow: string | null;
  sleepHours: number | null;
  totalScreenHours: number;
  hourlyActivity: number[] | null;
}> = ({ sleepWindow, sleepHours, totalScreenHours, hourlyActivity }) => {
  const parsed = parseSleepWindow(sleepWindow);
  const cx = 128;
  const cy = 128;
  const sleepRadius = 96;
  const rayInner = 64;
  const rayMaxLen = 22;

  const sleepStartAngle = parsed ? (parsed.startHour / 24) * 360 : 0;
  const sleepEndAngle = parsed ? (parsed.endHour / 24) * 360 : 0;
  const maxHourly = hourlyActivity ? Math.max(...hourlyActivity, 1) : 60;

  return (
    <div className="relative flex items-center justify-center shrink-0">
      <svg
        width="256"
        height="256"
        viewBox="0 0 256 256"
        className="drop-shadow-[0_14px_30px_rgba(24,24,27,0.08)]"
        role="img"
        aria-label="24 小时昼夜节律太阳表盘"
      >
        <defs>
          <linearGradient id="solarSleepGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#059669" />
            <stop offset="55%" stopColor="#10B981" />
            <stop offset="100%" stopColor="#34D399" />
          </linearGradient>
          <linearGradient id="solarRayGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0EA5E9" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
          <radialGradient id="dialGlass" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.96)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.72)" />
          </radialGradient>
        </defs>

        {/* Outer frosted ceramic disc */}
        <circle
          cx={cx}
          cy={cy}
          r={118}
          fill="url(#dialGlass)"
          stroke="rgba(255,255,255,0.95)"
          strokeWidth="1.5"
        />

        {/* Subtle 24-hour perimeter track */}
        <circle
          cx={cx}
          cy={cy}
          r={sleepRadius}
          fill="none"
          stroke="rgba(24,24,27,0.06)"
          strokeWidth="12"
        />

        {/* Real Sleep Window Arc */}
        {parsed && (
          <path
            d={describeArc(cx, cy, sleepRadius, sleepStartAngle, sleepEndAngle)}
            fill="none"
            stroke="url(#solarSleepGrad)"
            strokeWidth="12"
            strokeLinecap="round"
          />
        )}

        {/* 24 Hourly Radial Activity Rays */}
        {Array.from({ length: 24 }, (_, h) => {
          const angle = (h / 24) * 360;
          const intensity = hourlyActivity
            ? Math.min(1, (hourlyActivity[h] ?? 0) / maxHourly)
            : h >= 8 && h <= 22
            ? Math.min(0.85, 0.25 + (totalScreenHours / 20) * 0.6 * Math.sin(((h - 7) / 16) * Math.PI))
            : 0.08;
          const len = Math.max(3.5, intensity * rayMaxLen);
          const p1 = polarToCartesian(cx, cy, rayInner, angle);
          const p2 = polarToCartesian(cx, cy, rayInner + len, angle);
          return (
            <line
              key={h}
              x1={p1.x.toFixed(1)}
              y1={p1.y.toFixed(1)}
              x2={p2.x.toFixed(1)}
              y2={p2.y.toFixed(1)}
              stroke={intensity > 0.25 ? 'url(#solarRayGrad)' : 'rgba(24,24,27,0.12)'}
              strokeWidth={intensity > 0.25 ? '3.4' : '2'}
              strokeLinecap="round"
            />
          );
        })}

        {/* Clock Cardinal Labels (00 / 06 / 12 / 18) */}
        {[
          { label: '00', angle: 0 },
          { label: '06', angle: 90 },
          { label: '12', angle: 180 },
          { label: '18', angle: 270 },
        ].map((mark) => {
          const pos = polarToCartesian(cx, cy, 110, mark.angle);
          return (
            <text
              key={mark.label}
              x={pos.x}
              y={pos.y + 3.5}
              textAnchor="middle"
              fill="#71717A"
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="500"
            >
              {mark.label}
            </text>
          );
        })}

        {/* Center Pure Ceramic Medallion */}
        <circle
          cx={cx}
          cy={cy}
          r={56}
          fill="#FFFFFF"
          stroke="rgba(24,24,27,0.05)"
          strokeWidth="1"
        />
        <text
          x={cx}
          y={cy - 6}
          textAnchor="middle"
          fill="#18181B"
          fontSize="24"
          fontWeight="600"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {sleepHours !== null ? `${sleepHours.toFixed(2)}h` : '—'}
        </text>
        <text x={cx} y={cy + 13} textAnchor="middle" fill="#059669" fontSize="10.5" fontWeight="500">
          {parsed ? `${parsed.startLabel}–${parsed.endLabel}` : '夜间睡眠'}
        </text>
        <text
          x={cx}
          y={cy + 29}
          textAnchor="middle"
          fill="#71717A"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          活跃 {totalScreenHours.toFixed(1)}h
        </text>
      </svg>
    </div>
  );
};

/** Luminous Smooth Heart Rate Pulse Sparkline */
const HeartRateWave: React.FC<{ days: WeeklyDayRecord[]; activeDate: string }> = ({
  days,
  activeDate,
}) => {
  const validValues = days
    .map((d) => d.activity.heart_rate_avg)
    .filter((v): v is number => v !== null);
  if (validValues.length < 2) return null;

  const min = Math.min(...validValues) - 8;
  const max = Math.max(...validValues) + 8;
  const width = 148;
  const height = 44;

  const pts = days.map((d, i) => {
    const x = 10 + (i / Math.max(days.length - 1, 1)) * (width - 20);
    const val = d.activity.heart_rate_avg;
    const y =
      val === null ? null : height - 8 - ((val - min) / Math.max(max - min, 1)) * (height - 16);
    return { x, y, date: d.date };
  });

  const validPts = pts.filter((p): p is { x: number; y: number; date: string } => p.y !== null);
  const pathD = validPts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaD =
    validPts.length >= 2
      ? `${pathD} L ${validPts[validPts.length - 1].x.toFixed(1)} ${height} L ${validPts[0].x.toFixed(
          1
        )} ${height} Z`
      : '';

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="roseWaveFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F43F5E" stopOpacity={0.22} />
          <stop offset="100%" stopColor="#F43F5E" stopOpacity={0} />
        </linearGradient>
      </defs>
      {areaD && <path d={areaD} fill="url(#roseWaveFill)" />}
      {pathD && (
        <path
          d={pathD}
          fill="none"
          stroke="#F43F5E"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {validPts.map((p) => (
        <circle
          key={p.date}
          cx={p.x}
          cy={p.y}
          r={p.date === activeDate ? 4.5 : 2.8}
          fill={p.date === activeDate ? '#F43F5E' : '#FFFFFF'}
          stroke="#F43F5E"
          strokeWidth={2}
        />
      ))}
    </svg>
  );
};

export const OverviewView: React.FC<OverviewViewProps> = ({
  weeklyData,
  selectedDate,
  dualData,
  macData,
  onSelectDate,
  onNavigateTab,
  onExportCsv,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const summary = useMemo(() => computeWeeklySummary(weeklyData.days), [weeklyData.days]);
  const completenessOk =
    summary.completeness.health +
    summary.completeness.iphone +
    summary.completeness.android +
    summary.completeness.mac +
    summary.completeness.gps_route;
  const completenessTotal = summary.dayCount * 5;

  const currentDay = useMemo(
    () =>
      weeklyData.days.find((d) => d.date === selectedDate) ??
      weeklyData.days[weeklyData.days.length - 1],
    [weeklyData.days, selectedDate]
  );

  // Build real 24h combined intensity when viewing a date that matches dual/mac hourly data
  const hourlyDialData = useMemo(() => {
    const hasDual = dualData && dualData.date === selectedDate;
    const hasMac = macData && macData.date === selectedDate;
    if (!hasDual && !hasMac) return null;
    return Array.from({ length: 24 }, (_, h) => {
      const p = hasDual
        ? (dualData.hourly_screen.iphone[h] ?? 0) + (dualData.hourly_screen.android[h] ?? 0)
        : 0;
      const m = hasMac ? macData.hourly.fused[h] ?? 0 : 0;
      return Math.min(60, Math.max(p, m) + Math.min(p, m) * 0.25);
    });
  }, [dualData, macData, selectedDate]);

  const screenChartData = useMemo(
    () =>
      weeklyData.days.map((d) => {
        const mac = d.screen_minutes.mac ?? 0;
        const iphone = d.screen_minutes.iphone ?? 0;
        const android = d.screen_minutes.android ?? 0;
        const total = Number((mac + iphone + android).toFixed(1));
        return {
          date: d.date,
          shortDate: d.date.slice(5),
          iPhone: d.screen_minutes.iphone,
          Android: d.screen_minutes.android,
          Mac: d.screen_minutes.mac,
          totalMinutes: total,
          totalLabel: total > 0 ? `${(total / 60).toFixed(1)}h` : '',
        };
      }),
    [weeklyData.days]
  );

  const sleepChartData = useMemo(
    () =>
      weeklyData.days.map((d) => ({
        date: d.date,
        shortDate: d.date.slice(5),
        deep: d.sleep.deep_minutes,
        core: d.sleep.core_minutes,
        rem: d.sleep.rem_minutes,
        totalLabel: d.sleep.total_hours !== null ? `${d.sleep.total_hours.toFixed(1)}h` : '',
      })),
    [weeklyData.days]
  );

  const activityChartData = useMemo(
    () =>
      weeklyData.days.map((d) => ({
        date: d.date,
        shortDate: d.date.slice(5),
        steps: d.activity.steps,
        hrAvg: d.activity.heart_rate_avg,
      })),
    [weeklyData.days]
  );

  const motionChartData = useMemo(
    () =>
      weeklyData.days.map((d) => ({
        date: d.date,
        shortDate: d.date.slice(5),
        walking: d.motion_minutes.walking ?? 0,
        cycling: d.motion_minutes.cycling ?? 0,
        automotive: d.motion_minutes.automotive ?? 0,
      })),
    [weeklyData.days]
  );

  if (!currentDay) return null;

  const iphoneMin = currentDay.screen_minutes.iphone ?? 0;
  const androidMin = currentDay.screen_minutes.android ?? 0;
  const macMin = currentDay.screen_minutes.mac ?? 0;
  const totalScreenMin = iphoneMin + androidMin + macMin;

  const deepMin = currentDay.sleep.deep_minutes ?? 0;
  const coreMin = currentDay.sleep.core_minutes ?? 0;
  const remMin = currentDay.sleep.rem_minutes ?? 0;
  const sleepStageTotal = Math.max(deepMin + coreMin + remMin, 1);

  const sleepDelta =
    currentDay.sleep.total_hours !== null && summary.avgSleepHours !== null
      ? currentDay.sleep.total_hours - summary.avgSleepHours
      : null;

  const maxSteps = Math.max(...weeklyData.days.map((d) => d.activity.steps ?? 0), 1);

  return (
    <div className="space-y-5">
      {/* HERO BENTO STAGE: 7-col Luminous Dawn-Prism Solar Dial + 5-col Jewel Ceramic Biometric Stack */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left 7 Cols: Radiant Dawn-Prism Art Stage with 24h Solar Circadian Dial */}
        <article className="xl:col-span-7 relative rounded-[30px] overflow-hidden border border-white/90 shadow-[0_20px_50px_-20px_rgba(24,24,27,0.12)] flex flex-col justify-between min-h-[380px]">
          {/* Generated Atmospheric Dawn Glass Backdrop */}
          {!heroImgFailed ? (
            <img
              src={DAWN_PRISM_HERO_IMG}
              alt="晨光琉璃氛围底图"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-sky-100 via-emerald-50 to-orange-100" />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-white/58 via-white/32 to-white/15" />

          <div className="relative z-10 p-7 sm:p-8 flex-1 flex flex-col justify-between gap-6">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 flex-1">
              {/* Left Narrative Column */}
              <div className="space-y-4 max-w-md">
                <div className="text-xs font-medium text-zinc-700 flex items-center gap-2">
                  <span className="font-mono">{formatDateHeading(currentDay.date)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{summary.dayCount} 日观测周期</span>
                </div>

                <h1 className="font-display text-[26px] sm:text-[31px] leading-[1.28] font-semibold text-zinc-900">
                  {buildDailyNarrative(currentDay)}
                </h1>

                <p className="text-[13px] text-zinc-700 leading-relaxed">
                  五日均睡{' '}
                  <strong className="font-mono font-semibold text-zinc-900">
                    {formatNullableMetric(summary.avgSleepHours, { decimals: 2, suffix: 'h' })}
                  </strong>
                  {' · '}
                  日均步数{' '}
                  <strong className="font-mono font-semibold text-zinc-900">
                    {formatNullableMetric(summary.avgSteps)}
                  </strong>
                  {' · '}
                  有效均心率{' '}
                  <strong className="font-mono font-semibold text-zinc-900">
                    {formatNullableMetric(summary.avgHeartRate, { decimals: 1, suffix: ' bpm' })}
                  </strong>
                </p>

                {/* Dial Legend Note */}
                <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-zinc-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
                    外环：夜间睡眠窗口
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" aria-hidden="true" />
                    内射线：24h 数字活跃度
                  </span>
                </div>
              </div>

              {/* Right Sculptural 24-Hour Solar Dial */}
              <SolarCircadianDial
                sleepWindow={currentDay.sleep.window}
                sleepHours={currentDay.sleep.total_hours}
                totalScreenHours={totalScreenMin / 60}
                hourlyActivity={hourlyDialData}
              />
            </div>

            {/* Bottom Frosted Glass Mini-Vital Strip */}
            <div className="grid grid-cols-3 gap-3">
              <div className="glass-well rounded-[18px] px-4 py-3">
                <div className="text-[11px] text-zinc-600">步行步数</div>
                <div className="mt-1 font-num text-xl font-semibold text-zinc-900">
                  {formatNullableMetric(currentDay.activity.steps)}
                </div>
              </div>
              <div className="glass-well rounded-[18px] px-4 py-3">
                <div className="text-[11px] text-zinc-600">活动能耗</div>
                <div className="mt-1 font-num text-xl font-semibold text-zinc-900">
                  {formatNullableMetric(currentDay.activity.active_kcal, { suffix: ' kcal' })}
                </div>
              </div>
              <div className="glass-well rounded-[18px] px-4 py-3">
                <div className="text-[11px] text-zinc-600">站立与步行</div>
                <div className="mt-1 font-num text-xl font-semibold text-zinc-900">
                  {currentDay.activity.stand_hours !== null
                    ? `${currentDay.activity.stand_hours}h`
                    : '未采集'}
                  <span className="text-xs font-normal text-zinc-500 ml-1.5">
                    / 步 {formatNullableMetric(currentDay.motion_minutes.walking, { suffix: 'm' })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </article>

        {/* Right 5 Cols: 3 Jewel-Like Tactile Ceramic Biometric Cards */}
        <div className="xl:col-span-5 flex flex-col gap-4 justify-between">
          {/* Card 1: Sleep Architecture */}
          <div className="ceramic-card rounded-[26px] p-5 sm:p-6 flex-1 flex flex-col justify-between gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-700">睡眠结构与节律</span>
              <span className="font-mono text-xs text-zinc-500">
                {currentDay.sleep.window ?? '窗口未采集'}
                {sleepDelta !== null && (
                  <span className="ml-2 text-zinc-400">
                    ({sleepDelta >= 0 ? '+' : ''}
                    {sleepDelta.toFixed(2)}h)
                  </span>
                )}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-3">
              <div className="font-num text-[34px] leading-none font-semibold text-zinc-900">
                {currentDay.sleep.total_hours !== null
                  ? currentDay.sleep.total_hours.toFixed(2)
                  : '—'}
                {currentDay.sleep.total_hours !== null && (
                  <span className="text-base font-medium text-zinc-400 ml-1">h</span>
                )}
              </div>
              <div className="text-xs font-mono text-zinc-500">
                深睡 {formatNullableMetric(currentDay.sleep.deep_minutes, { suffix: 'm' })} · 核心{' '}
                {formatNullableMetric(currentDay.sleep.core_minutes, { suffix: 'm' })} · REM{' '}
                {formatNullableMetric(currentDay.sleep.rem_minutes, { suffix: 'm' })}
              </div>
            </div>

            <div className="h-2.5 w-full rounded-full bg-zinc-100 p-[2px] flex gap-[2px]">
              <div
                style={{ width: `${(deepMin / sleepStageTotal) * 100}%` }}
                className="h-full rounded-full bg-emerald-600"
              />
              <div
                style={{ width: `${(coreMin / sleepStageTotal) * 100}%` }}
                className="h-full rounded-full bg-emerald-400"
              />
              <div
                style={{ width: `${(remMin / sleepStageTotal) * 100}%` }}
                className="h-full rounded-full bg-teal-200"
              />
            </div>
          </div>

          {/* Card 2: Heart Rate Pulse */}
          <div className="ceramic-card rounded-[26px] p-5 sm:p-6 flex-1 flex flex-col justify-between gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-rose-600">平均心率与体征</span>
              <span className="font-mono text-xs text-zinc-500">
                峰值{' '}
                {formatNullableMetric(currentDay.activity.heart_rate_max, {
                  suffix: ' bpm',
                  emptyLabel: '未采集',
                })}
              </span>
            </div>

            <div className="flex items-end justify-between gap-4">
              <div>
                <div
                  className={`font-num text-[34px] leading-none font-semibold ${
                    currentDay.activity.heart_rate_avg === null ? 'text-zinc-300' : 'text-zinc-900'
                  }`}
                >
                  {currentDay.activity.heart_rate_avg !== null
                    ? currentDay.activity.heart_rate_avg.toFixed(1)
                    : '—'}
                  {currentDay.activity.heart_rate_avg !== null && (
                    <span className="text-sm font-medium text-zinc-400 ml-1">bpm</span>
                  )}
                </div>
                <div className="mt-1.5 text-xs text-zinc-500">
                  {currentDay.activity.heart_rate_avg === null ? '当日心率未采集' : '日间静息与活动均值'}
                  {' · '}
                  饮水{' '}
                  <span className="text-zinc-400">
                    {currentDay.activity.water_ml !== null ? `${currentDay.activity.water_ml}ml` : '未采集'}
                  </span>
                </div>
              </div>
              <HeartRateWave days={weeklyData.days} activeDate={currentDay.date} />
            </div>
          </div>

          {/* Card 3: 3-Device Screen Allocation */}
          <div className="ceramic-card rounded-[26px] p-5 sm:p-6 flex-1 flex flex-col justify-between gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-indigo-600">三端数字屏幕时间</span>
              <div className="flex items-center gap-3 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => onNavigateTab('dual')}
                  className="inline-flex items-center gap-0.5 text-sky-600 hover:text-sky-800 cursor-pointer"
                >
                  <span>双机分析</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('mac')}
                  className="inline-flex items-center gap-0.5 text-indigo-600 hover:text-indigo-800 cursor-pointer"
                >
                  <span>Mac 报告</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex items-baseline justify-between gap-3">
              <div className="font-num text-[34px] leading-none font-semibold text-zinc-900">
                {formatMinutesAsHoursMinutes(totalScreenMin)}
              </div>
              <div className="flex items-center gap-2.5 text-[11.5px] font-mono text-zinc-600">
                <span>
                  Mac <strong className="text-indigo-600">{currentDay.screen_minutes.mac !== null ? `${currentDay.screen_minutes.mac.toFixed(0)}m` : '—'}</strong>
                </span>
                <span>
                  iPhone <strong className="text-sky-600">{currentDay.screen_minutes.iphone !== null ? `${currentDay.screen_minutes.iphone.toFixed(0)}m` : '—'}</strong>
                </span>
                <span>
                  安卓 <strong className="text-orange-500">{currentDay.screen_minutes.android !== null ? `${currentDay.screen_minutes.android.toFixed(0)}m` : '—'}</strong>
                </span>
              </div>
            </div>

            <div className="h-2.5 w-full rounded-full bg-zinc-100 p-[2px] flex gap-[2px]">
              {totalScreenMin > 0 && (
                <>
                  {macMin > 0 && (
                    <div
                      style={{ width: `${(macMin / totalScreenMin) * 100}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
                    />
                  )}
                  {iphoneMin > 0 && (
                    <div
                      style={{ width: `${(iphoneMin / totalScreenMin) * 100}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400"
                    />
                  )}
                  {androidMin > 0 && (
                    <div
                      style={{ width: `${(androidMin / totalScreenMin) * 100}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-orange-400 to-amber-400"
                    />
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ROW 2: Soft-Gradient 5-Day Screen Trend (7 cols) + Luminous Orb Coverage Matrix (5 cols) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7 ceramic-card rounded-[28px] p-6 sm:p-7 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-4 mb-5">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
                三端屏幕时长五日演进
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                点击任意柱条切换当日数据，缺失端严格留空不补零
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-zinc-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" aria-hidden="true" />
                Mac
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-500" aria-hidden="true" />
                iPhone
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-orange-400" aria-hidden="true" />
                安卓
              </span>
            </div>
          </div>

          <div className="flex-1 min-h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={screenChartData}
                margin={{ top: 26, right: 10, left: -10, bottom: 0 }}
                onClick={(state) => {
                  const idx =
                    typeof state?.activeTooltipIndex === 'number' ? state.activeTooltipIndex : -1;
                  const clicked = idx >= 0 ? screenChartData[idx]?.date : undefined;
                  if (clicked) onSelectDate(clicked);
                }}
              >
                <defs>
                  <linearGradient id="silkMacBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366F1" />
                    <stop offset="100%" stopColor="#818CF8" />
                  </linearGradient>
                  <linearGradient id="silkIphoneBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0EA5E9" />
                    <stop offset="100%" stopColor="#38BDF8" />
                  </linearGradient>
                  <linearGradient id="silkAndroidBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F97316" />
                    <stop offset="100%" stopColor="#FBBF24" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 4" stroke="#EBEAE4" vertical={false} />
                <XAxis
                  dataKey="shortDate"
                  tick={{ fontSize: 12, fill: '#52525B' }}
                  axisLine={{ stroke: '#E4E4E7' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#A1A1AA' }}
                  axisLine={false}
                  tickLine={false}
                  unit="m"
                />
                <Tooltip
                  cursor={{ fill: 'rgba(24, 24, 27, 0.03)', radius: 10 }}
                  contentStyle={SILK_TOOLTIP_STYLE}
                  formatter={(value: unknown, name: unknown) => [
                    value === null || value === undefined ? '未采集' : `${Number(value).toFixed(1)} 分钟`,
                    String(name),
                  ]}
                  labelFormatter={(label) => `2026-${label}`}
                />
                <Bar
                  isAnimationActive={false}
                  dataKey="iPhone"
                  name="iPhone"
                  stackId="screen"
                  fill="url(#silkIphoneBar)"
                  radius={[6, 6, 6, 6]}
                  barSize={42}
                />
                <Bar
                  isAnimationActive={false}
                  dataKey="Android"
                  name="安卓"
                  stackId="screen"
                  fill="url(#silkAndroidBar)"
                  radius={[6, 6, 6, 6]}
                  barSize={42}
                />
                <Bar
                  isAnimationActive={false}
                  dataKey="Mac"
                  name="Mac"
                  stackId="screen"
                  fill="url(#silkMacBar)"
                  radius={[10, 10, 6, 6]}
                  barSize={42}
                />
                {/* Invisible summit line strictly to place direct total labels cleanly above ALL 5 stacked bars */}
                <Line
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="totalMinutes"
                  stroke="transparent"
                  dot={false}
                  activeDot={false}
                  tooltipType="none"
                >
                  <LabelList
                    dataKey="totalLabel"
                    position="top"
                    offset={10}
                    style={{
                      fill: '#52525B',
                      fontSize: '11.5px',
                      fontFamily: 'JetBrains Mono, monospace',
                      fontWeight: 500,
                    }}
                  />
                </Line>
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right 5 Cols: Luminous Check-Orb 5×5 Source Completeness Matrix + Motion */}
        <div className="xl:col-span-5 ceramic-card rounded-[28px] p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-baseline justify-between gap-3 mb-4">
              <div>
                <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
                  五源采集完整度矩阵
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  实心圆标为完整，虚线空环为未采集，点击任意点直达详情
                </p>
              </div>
              <span className="font-mono text-xs text-zinc-500">
                {completenessOk}/{completenessTotal}
              </span>
            </div>

            <div className="grid grid-cols-6 gap-1.5 pb-2 text-[11px] font-medium text-zinc-400">
              <span className="pl-2">日期</span>
              {SOURCE_COLUMNS.map((col) => (
                <span key={col.key} className="text-center">
                  {col.label}
                </span>
              ))}
            </div>

            <div className="space-y-1.5">
              {weeklyData.days.map((day) => {
                const isRowActive = day.date === currentDay.date;
                return (
                  <div
                    key={day.date}
                    className={`grid grid-cols-6 gap-1.5 items-center py-1.5 rounded-2xl transition-colors ${
                      isRowActive ? 'bg-[#F4F3EE]' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectDate(day.date)}
                      className={`text-left font-mono text-xs pl-2.5 cursor-pointer ${
                        isRowActive ? 'text-zinc-900 font-semibold' : 'text-zinc-500 hover:text-zinc-900'
                      }`}
                    >
                      {day.date.slice(5)}
                    </button>

                    {SOURCE_COLUMNS.map((col) => {
                      const ok = day.data_status[col.key] === 'ok';
                      return (
                        <button
                          key={col.key}
                          type="button"
                          onClick={() => {
                            onSelectDate(day.date);
                            onNavigateTab(col.targetTab);
                          }}
                          title={`${day.date} ${col.label}：${ok ? '完整，点击查看详情' : '未采集'}`}
                          className="flex items-center justify-center py-0.5 cursor-pointer group"
                        >
                          {ok ? (
                            <span
                              className={`h-6 w-6 rounded-full inline-flex items-center justify-center shadow-sm transition-transform group-hover:scale-110 ${col.orbClass}`}
                            >
                              <Check className="h-3.5 w-3.5 stroke-[2.6]" aria-hidden="true" />
                            </span>
                          ) : (
                            <span
                              className="h-6 w-6 rounded-full inline-flex items-center justify-center border border-dashed border-zinc-300 text-zinc-300 text-[10px] transition-colors group-hover:border-zinc-400"
                              aria-label="未采集"
                            >
                              —
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-zinc-100">
            <div className="flex items-baseline justify-between mb-2.5 text-xs">
              <span className="font-medium text-zinc-700">每日运动识别（步 / 骑 / 车）</span>
              <button
                type="button"
                onClick={() => onNavigateTab('route')}
                className="inline-flex items-center gap-0.5 text-emerald-600 hover:text-emerald-800 font-medium cursor-pointer"
              >
                <span>运动轨迹回放</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="h-[88px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={motionChartData} margin={{ top: 2, right: 4, left: -24, bottom: 0 }}>
                  <XAxis
                    dataKey="shortDate"
                    tick={{ fontSize: 11, fill: '#71717A' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis tick={{ fontSize: 10, fill: '#A1A1AA' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(24, 24, 27, 0.03)' }}
                    contentStyle={SILK_TOOLTIP_STYLE}
                    formatter={(value: unknown, name: unknown) => [`${value ?? 0} 分钟`, String(name)]}
                    labelFormatter={(label) => `2026-${label}`}
                  />
                  <Bar isAnimationActive={false} dataKey="walking" name="步行" stackId="m" radius={[5, 5, 5, 5]} barSize={22}>
                    {motionChartData.map((entry) => (
                      <Cell
                        key={entry.date}
                        fill={entry.date === currentDay.date ? '#10B981' : '#A7F3D0'}
                      />
                    ))}
                  </Bar>
                  <Bar isAnimationActive={false} dataKey="cycling" name="骑行" stackId="m" fill="#0EA5E9" barSize={22} />
                  <Bar isAnimationActive={false} dataKey="automotive" name="乘车" stackId="m" fill="#D4D4D8" radius={[5, 5, 0, 0]} barSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>

      {/* ROW 3: Lush Sleep Stages (6 cols) + Steps & Heart Rate Pulse (6 cols) */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
        <div className="ceramic-card rounded-[28px] p-6 sm:p-7 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-4 mb-5">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
                五日睡眠分期结构
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">深睡 / 核心睡眠 / REM 堆叠分钟数</p>
            </div>
            <div className="flex items-center gap-3.5 text-xs text-zinc-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" aria-hidden="true" />
                深睡
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" aria-hidden="true" />
                核心
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-teal-200" aria-hidden="true" />
                REM
              </span>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sleepChartData}
                margin={{ top: 22, right: 8, left: -14, bottom: 0 }}
                onClick={(state) => {
                  const idx =
                    typeof state?.activeTooltipIndex === 'number' ? state.activeTooltipIndex : -1;
                  const clicked = idx >= 0 ? sleepChartData[idx]?.date : undefined;
                  if (clicked) onSelectDate(clicked);
                }}
              >
                <CartesianGrid strokeDasharray="3 4" stroke="#EBEAE4" vertical={false} />
                <XAxis
                  dataKey="shortDate"
                  tick={{ fontSize: 12, fill: '#52525B' }}
                  axisLine={{ stroke: '#E4E4E7' }}
                  tickLine={false}
                />
                <YAxis tick={{ fontSize: 11, fill: '#A1A1AA' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(24, 24, 27, 0.03)' }}
                  contentStyle={SILK_TOOLTIP_STYLE}
                  formatter={(value: unknown, name: unknown) => [
                    value === null || value === undefined ? '未采集' : `${value} 分钟`,
                    String(name),
                  ]}
                  labelFormatter={(label) => `2026-${label}`}
                />
                <Bar isAnimationActive={false} dataKey="deep" name="深睡" stackId="sleep" fill="#059669" radius={[0, 0, 6, 6]} barSize={36} />
                <Bar isAnimationActive={false} dataKey="core" name="核心睡眠" stackId="sleep" fill="#34D399" barSize={36} />
                <Bar
                  isAnimationActive={false}
                  dataKey="rem"
                  name="REM 快速眼动"
                  stackId="sleep"
                  fill="#99F6E4"
                  radius={[10, 10, 0, 0]}
                  barSize={36}
                >
                  <LabelList
                    dataKey="totalLabel"
                    position="top"
                    offset={8}
                    style={{
                      fill: '#52525B',
                      fontSize: '11.5px',
                      fontFamily: 'JetBrains Mono, monospace',
                      fontWeight: 500,
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ceramic-card rounded-[28px] p-6 sm:p-7 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-4 mb-5">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
                步数波动与心率脉搏
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                左轴步数波浪，右轴平均心率（缺口日自动断线）
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-zinc-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-500" aria-hidden="true" />
                每日步数
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" aria-hidden="true" />
                平均心率
              </span>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={activityChartData}
                margin={{ top: 12, right: 8, left: -8, bottom: 0 }}
                onClick={(state) => {
                  const idx =
                    typeof state?.activeTooltipIndex === 'number' ? state.activeTooltipIndex : -1;
                  const clicked = idx >= 0 ? activityChartData[idx]?.date : undefined;
                  if (clicked) onSelectDate(clicked);
                }}
              >
                <defs>
                  <linearGradient id="silkStepsArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 4" stroke="#EBEAE4" vertical={false} />
                <XAxis
                  dataKey="shortDate"
                  tick={{ fontSize: 12, fill: '#52525B' }}
                  axisLine={{ stroke: '#E4E4E7' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="steps"
                  tick={{ fontSize: 11, fill: '#A1A1AA' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="hr"
                  orientation="right"
                  domain={[40, 110]}
                  tick={{ fontSize: 11, fill: '#F43F5E' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={SILK_TOOLTIP_STYLE}
                  formatter={(value: unknown, name: unknown) => [
                    value === null || value === undefined
                      ? '未采集'
                      : name === '平均心率'
                      ? `${value} bpm`
                      : `${Number(value).toLocaleString('zh-CN')} 步`,
                    String(name),
                  ]}
                  labelFormatter={(label) => `2026-${label}`}
                />
                <Area
                  isAnimationActive={false}
                  yAxisId="steps"
                  type="monotone"
                  dataKey="steps"
                  name="每日步数"
                  stroke="#0EA5E9"
                  strokeWidth={2.4}
                  fill="url(#silkStepsArea)"
                />
                <Line
                  isAnimationActive={false}
                  yAxisId="hr"
                  type="monotone"
                  dataKey="hrAvg"
                  name="平均心率"
                  stroke="#F43F5E"
                  strokeWidth={2.6}
                  connectNulls={false}
                  dot={{ r: 4.5, fill: '#FFFFFF', stroke: '#F43F5E', strokeWidth: 2.4 }}
                  activeDot={{ r: 6, fill: '#F43F5E', stroke: '#FFFFFF', strokeWidth: 2.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* ROW 4: Full-Width Ceramic Multi-Day Activity Ledger */}
      <section className="ceramic-card rounded-[28px] overflow-hidden">
        <div className="px-6 sm:px-7 py-5 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
              多日全维度数据账本
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              点击任意日期行联动更新全站视图，“— 未采集”严格区分于数值 0
            </p>
          </div>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium bg-zinc-100 text-zinc-800 hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>导出 CSV</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-zinc-100 text-[11px] font-medium text-zinc-400">
                <th className="py-3.5 pl-7 pr-4">日期</th>
                <th className="py-3.5 px-3">睡眠与窗口</th>
                <th className="py-3.5 px-3 text-right">步数</th>
                <th className="py-3.5 px-3 text-right">能耗</th>
                <th className="py-3.5 px-3 text-right">站立</th>
                <th className="py-3.5 px-3 text-right">均 / 最高心率</th>
                <th className="py-3.5 px-3 text-right">饮水</th>
                <th className="py-3.5 px-3 text-right">步 / 骑 / 车</th>
                <th className="py-3.5 px-3 text-right">iPhone</th>
                <th className="py-3.5 px-3 text-right">安卓</th>
                <th className="py-3.5 pl-3 pr-7 text-right">Mac</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100/80 font-mono text-[12.5px]">
              {weeklyData.days.map((d) => {
                const isSelected = d.date === currentDay.date;
                const stepPct = Math.round(((d.activity.steps ?? 0) / maxSteps) * 100);
                return (
                  <tr
                    key={d.date}
                    onClick={() => onSelectDate(d.date)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#F5F4EF]' : 'hover:bg-zinc-50/80'
                    }`}
                  >
                    <td className="py-3.5 pl-7 pr-4 whitespace-nowrap font-semibold text-zinc-900">
                      {d.date}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="font-semibold text-zinc-900">
                        {formatNullableMetric(d.sleep.total_hours, { decimals: 2, suffix: 'h' })}
                      </span>
                      <span className="ml-2 text-[11px] text-zinc-400">
                        {d.sleep.window ?? '未采集'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap text-zinc-900">
                      <div>{formatNullableMetric(d.activity.steps)}</div>
                      <div className="mt-1 h-1 w-14 ml-auto rounded-full bg-zinc-100 overflow-hidden">
                        <div
                          style={{ width: `${stepPct}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-500"
                        />
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap text-zinc-600">
                      {formatNullableMetric(d.activity.active_kcal, { suffix: ' kcal' })}
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      {d.activity.stand_hours === null ? (
                        <span className="text-zinc-400">— 未采集</span>
                      ) : (
                        <span className="text-zinc-900">{d.activity.stand_hours}h</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      {d.activity.heart_rate_avg === null ? (
                        <span className="text-zinc-400">— 未采集</span>
                      ) : (
                        <span className="text-zinc-900">
                          {d.activity.heart_rate_avg.toFixed(1)} / {d.activity.heart_rate_max ?? '—'}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      {d.activity.water_ml === null ? (
                        <span className="text-zinc-400">— 未采集</span>
                      ) : (
                        <span className="text-zinc-900">{d.activity.water_ml} ml</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap text-zinc-600">
                      {d.motion_minutes.walking ?? 0}m / {d.motion_minutes.cycling ?? 0}m /{' '}
                      {d.motion_minutes.automotive ?? 0}m
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      {d.screen_minutes.iphone === null ? (
                        <span className="text-zinc-400">— 未采集</span>
                      ) : (
                        <span className="text-sky-600 font-medium">
                          {d.screen_minutes.iphone.toFixed(1)}m
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      {d.screen_minutes.android === null ? (
                        <span className="text-zinc-400">— 未采集</span>
                      ) : (
                        <span className="text-orange-500 font-medium">
                          {d.screen_minutes.android.toFixed(1)}m
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 pl-3 pr-7 text-right whitespace-nowrap">
                      {d.screen_minutes.mac === null ? (
                        <span className="text-zinc-400">— 未采集</span>
                      ) : (
                        <span className="text-indigo-600 font-semibold">
                          {d.screen_minutes.mac.toFixed(1)}m
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
