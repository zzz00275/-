import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceArea,
} from 'recharts';
import { Upload, ArrowLeft } from 'lucide-react';
import type { DualFusedData, MacFusedData, WeeklyDayRecord } from '../types/activity';
import { formatMinutesAsHoursMinutes, formatNullableMetric } from '../utils/activityAnalytics';

interface DualDeviceViewProps {
  selectedDate: string;
  dayRecord?: WeeklyDayRecord;
  dualData: DualFusedData | null;
  macData: MacFusedData | null;
  onJumpToDate: (date: string) => void;
  onOpenImport: () => void;
}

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

export const DualDeviceView: React.FC<DualDeviceViewProps> = ({
  selectedDate,
  dayRecord,
  dualData,
  macData,
  onJumpToDate,
  onOpenImport,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('全部');
  const [showMacOverlay, setShowMacOverlay] = useState<boolean>(true);

  const hasExactDual = Boolean(dualData && dualData.date === selectedDate);

  const hourlySeries = useMemo(() => {
    if (!hasExactDual || !dualData) return [];
    const macHourly = macData && macData.date === selectedDate ? macData.hourly.fused : [];
    return Array.from({ length: 24 }, (_, hour) => {
      const iphone = dualData.hourly_screen.iphone[hour] ?? 0;
      const android = dualData.hourly_screen.android[hour] ?? 0;
      return {
        hourLabel: `${String(hour).padStart(2, '0')}:00`,
        hourShort: String(hour).padStart(2, '0'),
        hour,
        iphone,
        android,
        phoneTotal: Number((iphone + android).toFixed(1)),
        mac: macHourly[hour] ?? 0,
      };
    });
  }, [dualData, macData, hasExactDual, selectedDate]);

  const mergedApps = useMemo(() => {
    if (!hasExactDual || !dualData) return [];
    const iphoneTotal = Math.max(dualData.summary.iphone_minutes ?? 0, 1);
    const androidTotal = Math.max(dualData.summary.android_minutes ?? 0, 1);
    const list = [
      ...dualData.iphone_top_apps.map((a) => ({
        device: 'iPhone' as const,
        name: a.app,
        category: a.category,
        minutes: a.minutes,
        share: (a.minutes / iphoneTotal) * 100,
      })),
      ...dualData.android_top_apps.map((a) => ({
        device: '安卓' as const,
        name: a.app,
        category: a.category,
        minutes: a.minutes,
        share: (a.minutes / androidTotal) * 100,
      })),
    ];
    return list.sort((a, b) => b.minutes - a.minutes);
  }, [dualData, hasExactDual]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    mergedApps.forEach((a) => set.add(a.category));
    return ['全部', ...Array.from(set)];
  }, [mergedApps]);

  const filteredApps = useMemo(() => {
    if (categoryFilter === '全部') return mergedApps;
    return mergedApps.filter((a) => a.category === categoryFilter);
  }, [mergedApps, categoryFilter]);

  if (!hasExactDual || !dualData) {
    return (
      <div className="ceramic-card rounded-[28px] p-8 sm:p-12">
        <div className="max-w-xl space-y-4">
          <div className="font-mono text-xs text-zinc-500">{selectedDate} · 双机与健康日报</div>
          <h1 className="font-display text-2xl font-semibold text-zinc-900">
            {selectedDate} 暂无小时级双机融合明细
          </h1>
          <p className="text-sm text-zinc-600 leading-relaxed">
            当前内置小时级脱敏明细覆盖{' '}
            <strong className="font-mono text-zinc-900">2026-12-22</strong>。该日总览汇总：
            iPhone{' '}
            <span className="font-mono text-sky-600 font-medium">
              {formatNullableMetric(dayRecord?.screen_minutes.iphone, { decimals: 1, suffix: 'm', emptyLabel: '未采集' })}
            </span>
            ，安卓{' '}
            <span className="font-mono text-orange-500 font-medium">
              {formatNullableMetric(dayRecord?.screen_minutes.android, { decimals: 1, suffix: 'm', emptyLabel: '未采集' })}
            </span>
            ，睡眠{' '}
            <span className="font-mono text-emerald-600 font-medium">
              {formatNullableMetric(dayRecord?.sleep.total_hours, { decimals: 2, suffix: 'h', emptyLabel: '未采集' })}
            </span>
            。
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onJumpToDate('2026-12-22')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#18181B] text-white text-xs font-medium hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>切换至 2026-12-22 完整日报</span>
            </button>
            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-zinc-100 text-zinc-800 text-xs font-medium hover:bg-zinc-200 transition-colors cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>导入该日 dual_fused JSON</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const iphoneMinutes = dualData.summary.iphone_minutes ?? 0;
  const androidMinutes = dualData.summary.android_minutes ?? 0;
  const overlapMinutes = Math.max(
    0,
    Number((iphoneMinutes + androidMinutes - dualData.summary.wall_total_minutes).toFixed(1))
  );
  const maxPhoneHour = Math.max(...hourlySeries.map((h) => h.phoneTotal), 1);
  const maxIphoneApp = Math.max(...dualData.iphone_top_apps.map((a) => a.minutes), 1);
  const maxAndroidApp = Math.max(...dualData.android_top_apps.map((a) => a.minutes), 1);
  const hasMacMatch = Boolean(macData && macData.date === selectedDate);
  const dayAvgHr = dayRecord?.activity.heart_rate_avg ?? null;

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4 px-1">
        <div>
          <div className="font-mono text-xs text-zinc-500">
            {dualData.date} · iPhone / 安卓 / 健康融合
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-semibold text-zinc-900 mt-0.5">
            双机与健康融合日报
          </h1>
        </div>
        <div className="text-xs font-mono text-zinc-500">
          壁钟并行去重 <strong className="text-zinc-900">{overlapMinutes.toFixed(1)}m</strong>
          {' · '}
          睡眠窗口 <strong className="text-emerald-600">{dualData.summary.sleep_window ?? '未采集'}</strong>
        </div>
      </div>

      {/* 4 Ceramic KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="ceramic-card rounded-[24px] p-5 sm:p-6">
          <div className="text-xs font-medium text-zinc-500">双机去重总时长</div>
          <div className="mt-2 font-num text-[34px] leading-none font-semibold text-zinc-900">
            {dualData.summary.wall_total_minutes.toFixed(1)}
            <span className="text-sm font-medium text-zinc-400 ml-1">m</span>
          </div>
          <div className="mt-2 text-xs font-mono text-zinc-500">
            合 {formatMinutesAsHoursMinutes(dualData.summary.wall_total_minutes)}
          </div>
        </div>

        <div className="ceramic-card rounded-[24px] p-5 sm:p-6 bg-gradient-to-br from-white/95 to-sky-50/70">
          <div className="text-xs font-semibold text-sky-600">iPhone 屏幕使用</div>
          <div className="mt-2 font-num text-[34px] leading-none font-semibold text-zinc-900">
            {dualData.summary.iphone_minutes !== null ? dualData.summary.iphone_minutes.toFixed(1) : '—'}
            {dualData.summary.iphone_minutes !== null && (
              <span className="text-sm font-medium text-zinc-400 ml-1">m</span>
            )}
          </div>
          <div className="mt-2 text-xs font-mono text-zinc-500">
            {formatMinutesAsHoursMinutes(dualData.summary.iphone_minutes)} ·{' '}
            {formatNullableMetric(dualData.summary.iphone_events, { suffix: ' 次事件' })}
          </div>
        </div>

        <div className="ceramic-card rounded-[24px] p-5 sm:p-6 bg-gradient-to-br from-white/95 to-orange-50/70">
          <div className="text-xs font-semibold text-orange-500">安卓屏幕使用</div>
          <div className="mt-2 font-num text-[34px] leading-none font-semibold text-zinc-900">
            {dualData.summary.android_minutes !== null ? dualData.summary.android_minutes.toFixed(1) : '—'}
            {dualData.summary.android_minutes !== null && (
              <span className="text-sm font-medium text-zinc-400 ml-1">m</span>
            )}
          </div>
          <div className="mt-2 text-xs font-mono text-zinc-500">
            解锁 {formatNullableMetric(dualData.summary.android_unlocks, { suffix: ' 次' })} ·{' '}
            {formatNullableMetric(dualData.summary.android_events, { suffix: ' 次事件' })}
          </div>
        </div>

        <div className="ceramic-card rounded-[24px] p-5 sm:p-6 bg-gradient-to-br from-white/95 to-emerald-50/70">
          <div className="text-xs font-semibold text-emerald-600">当日健康基线</div>
          <div className="mt-2 font-num text-[34px] leading-none font-semibold text-zinc-900">
            {dualData.summary.steps !== null ? dualData.summary.steps.toLocaleString('zh-CN') : '—'}
            {dualData.summary.steps !== null && (
              <span className="text-sm font-medium text-zinc-400 ml-1">步</span>
            )}
          </div>
          <div className="mt-2 text-xs font-mono text-zinc-500">
            睡 {formatNullableMetric(dualData.summary.sleep_hours, { decimals: 2, suffix: 'h' })} ·{' '}
            {formatNullableMetric(dualData.summary.active_kcal, { suffix: ' kcal' })}
          </div>
        </div>
      </section>

      {/* 24-Hour Circadian Rhythm Chart + Rounded Heat Strip */}
      <section className="ceramic-card rounded-[28px] p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
              24 小时昼夜节律与睡眠窗口
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              薄荷区间为当日睡眠窗口（{dualData.summary.sleep_window ?? '未采集'}），下方同步展示 24 小时手机使用热力带
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" aria-hidden="true" />
              iPhone
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-orange-400" aria-hidden="true" />
              安卓
            </span>
            {hasMacMatch && (
              <label className="inline-flex items-center gap-2 cursor-pointer select-none pl-3 border-l border-zinc-200">
                <input
                  type="checkbox"
                  checked={showMacOverlay}
                  onChange={(e) => setShowMacOverlay(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-indigo-600"
                />
                <span className="text-zinc-800 font-medium">叠加 Mac 活跃曲线</span>
              </label>
            )}
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={hourlySeries} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="silkDualIphone" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.26} />
                  <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0.01} />
                </linearGradient>
                <linearGradient id="silkDualAndroid" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F97316" stopOpacity={0.24} />
                  <stop offset="95%" stopColor="#F97316" stopOpacity={0.01} />
                </linearGradient>
                <linearGradient id="silkDualMac" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366F1" stopOpacity={0.14} />
                  <stop offset="95%" stopColor="#6366F1" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 4" stroke="#EBEAE4" vertical={false} />
              <ReferenceArea
                x1="01:00"
                x2="07:00"
                fill="#10B981"
                fillOpacity={0.1}
                strokeOpacity={0}
                label={{
                  value: '睡眠窗口',
                  position: 'insideTop',
                  fill: '#059669',
                  fontSize: 11,
                }}
              />
              <XAxis
                dataKey="hourLabel"
                interval={2}
                tick={{ fontSize: 11, fill: '#71717A' }}
                axisLine={{ stroke: '#E4E4E7' }}
                tickLine={false}
              />
              <YAxis tick={{ fontSize: 11, fill: '#A1A1AA' }} axisLine={false} tickLine={false} unit="m" />
              <Tooltip
                contentStyle={SILK_TOOLTIP_STYLE}
                formatter={(value: unknown, name: unknown) => [`${value} 分钟`, String(name)]}
              />
              {showMacOverlay && hasMacMatch && (
                <Area
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="mac"
                  name="Mac 融合时长"
                  stroke="#6366F1"
                  strokeWidth={1.6}
                  strokeDasharray="4 4"
                  fill="url(#silkDualMac)"
                />
              )}
              <Area
                isAnimationActive={false}
                type="monotone"
                dataKey="iphone"
                name="iPhone"
                stroke="#0EA5E9"
                strokeWidth={2.4}
                fill="url(#silkDualIphone)"
              />
              <Area
                isAnimationActive={false}
                type="monotone"
                dataKey="android"
                name="安卓"
                stroke="#F97316"
                strokeWidth={2.2}
                fill="url(#silkDualAndroid)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-6 pt-5 border-t border-zinc-100">
          <div className="flex items-center justify-between text-[11px] text-zinc-500 mb-2.5">
            <span>24 小时双机合计使用热力带（00:00 — 23:00）</span>
            <span className="font-mono">峰值 {maxPhoneHour.toFixed(0)}m / 小时</span>
          </div>
          <div className="grid grid-cols-12 sm:grid-cols-24 gap-1.5">
            {hourlySeries.map((h) => {
              const intensity = h.phoneTotal / maxPhoneHour;
              const bg =
                h.phoneTotal === 0
                  ? '#F4F4F5'
                  : intensity > 0.72
                  ? '#0284C7'
                  : intensity > 0.45
                  ? '#38BDF8'
                  : intensity > 0.2
                  ? '#7DD3FC'
                  : '#E0F2FE';
              return (
                <div
                  key={h.hour}
                  title={`${h.hourLabel} 双机合计 ${h.phoneTotal}m (iPhone ${h.iphone}m / 安卓 ${h.android}m)`}
                  className="flex flex-col items-center gap-1"
                >
                  <div className="h-5 w-full rounded-md" style={{ backgroundColor: bg }} />
                  <span className="font-mono text-[9.5px] text-zinc-400">{h.hourShort}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Health × Phone Cross-Diagnostic Strip */}
      <section className="ceramic-card rounded-[28px] p-6 sm:p-7">
        <div className="mb-5">
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
            健康 × 用机交叉关联诊断
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            基于时间戳对齐计算的夜间用机、久坐刷手机重叠比例与生理心率对比
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-4 border-t border-zinc-100">
          <div>
            <div className="text-xs text-zinc-500">夜间用机时长</div>
            <div className="mt-1.5 font-num text-2xl font-semibold text-zinc-900">
              {formatNullableMetric(dualData.correlations.late_night_screen_minutes, {
                decimals: 1,
                suffix: ' min',
                emptyLabel: '未采集',
              })}
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              对应睡眠窗口 {dualData.summary.sleep_window ?? '未采集'}
            </div>
          </div>

          <div>
            <div className="text-xs text-zinc-500">久坐 × 刷手机重叠</div>
            <div className="mt-1.5 font-num text-2xl font-semibold text-orange-500">
              {formatNullableMetric(dualData.correlations.sedentary_screen_overlap_minutes, {
                decimals: 1,
                suffix: ' min',
                emptyLabel: '未采集',
              })}
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              占双机去重总时长{' '}
              {dualData.correlations.sedentary_screen_overlap_minutes !== null
                ? `${(
                    (dualData.correlations.sedentary_screen_overlap_minutes /
                      Math.max(dualData.summary.wall_total_minutes, 1)) *
                    100
                  ).toFixed(1)}%`
                : '—'}
            </div>
          </div>

          <div>
            <div className="text-xs text-zinc-500">用机期间平均心率</div>
            <div className="mt-1.5 font-num text-2xl font-semibold text-rose-500">
              {formatNullableMetric(dualData.correlations.avg_hr_during_phone_use, {
                decimals: 1,
                suffix: ' bpm',
                emptyLabel: '未采集',
              })}
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              {dayAvgHr !== null && dualData.correlations.avg_hr_during_phone_use !== null
                ? `较全天均心率 (${dayAvgHr.toFixed(1)} bpm) 高 +${(
                    dualData.correlations.avg_hr_during_phone_use - dayAvgHr
                  ).toFixed(1)} bpm`
                : '基于时间戳对齐心率采样'}
            </div>
          </div>

          <div>
            <div className="text-xs text-zinc-500">午睡智能推断</div>
            <div className="mt-1.5 text-xl font-semibold text-zinc-900">
              {dualData.correlations.nap_inference.detected ? '检测到午睡' : '未检出午睡'}
            </div>
            <div className="mt-1 text-xs text-zinc-400">
              {dualData.correlations.nap_inference.reason}
            </div>
          </div>
        </div>
      </section>

      {/* Side-by-Side iPhone & Android Top Apps */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="ceramic-card rounded-[28px] p-6 sm:p-7">
          <div className="flex items-baseline justify-between mb-5">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
              iPhone Top 应用
            </h2>
            <span className="font-mono text-xs text-sky-600 font-medium">
              合计 {iphoneMinutes.toFixed(1)}m
            </span>
          </div>
          <div className="space-y-4">
            {dualData.iphone_top_apps.map((app) => (
              <div key={app.app}>
                <div className="flex items-baseline justify-between text-[13px] mb-1.5">
                  <div className="truncate pr-3">
                    <span className="font-medium text-zinc-900">{app.app}</span>
                    <span className="text-xs text-zinc-400 ml-2">{app.category}</span>
                  </div>
                  <span className="font-mono text-xs font-medium text-zinc-900 shrink-0">
                    {app.minutes.toFixed(1)}m
                  </span>
                </div>
                <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400"
                    style={{ width: `${(app.minutes / maxIphoneApp) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="ceramic-card rounded-[28px] p-6 sm:p-7">
          <div className="flex items-baseline justify-between mb-5">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
              安卓 Top 应用
            </h2>
            <span className="font-mono text-xs text-orange-500 font-medium">
              合计 {androidMinutes.toFixed(1)}m
            </span>
          </div>
          <div className="space-y-4">
            {dualData.android_top_apps.map((app) => (
              <div key={app.app}>
                <div className="flex items-baseline justify-between text-[13px] mb-1.5">
                  <div className="truncate pr-3">
                    <span className="font-medium text-zinc-900">{app.app}</span>
                    <span className="text-xs text-zinc-400 ml-2">{app.category}</span>
                  </div>
                  <span className="font-mono text-xs font-medium text-zinc-900 shrink-0">
                    {app.minutes.toFixed(1)}m
                  </span>
                </div>
                <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-orange-400 to-amber-400"
                    style={{ width: `${(app.minutes / maxAndroidApp) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Unified Filterable Dual-Phone App Table */}
      <section className="ceramic-card rounded-[28px] overflow-hidden">
        <div className="px-6 sm:px-7 py-5 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
              双机应用合并明细
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">按使用时长降序合并展示 iPhone 与安卓端应用</p>
          </div>
          <div className="flex flex-wrap items-center gap-1 bg-zinc-100/90 p-1 rounded-full">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1 rounded-full text-xs transition-all whitespace-nowrap cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-white text-zinc-900 font-semibold shadow-xs'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {cat === '全部' ? '全部分类' : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-zinc-100 text-[11px] font-medium text-zinc-400">
                <th className="py-3.5 pl-7 pr-4">应用名称</th>
                <th className="py-3.5 px-4">设备</th>
                <th className="py-3.5 px-4">分类</th>
                <th className="py-3.5 px-4 text-right">端内占比</th>
                <th className="py-3.5 pl-4 pr-7 text-right">使用时长</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100/80">
              {filteredApps.map((item) => (
                <tr key={`${item.device}-${item.name}`} className="hover:bg-zinc-50/80">
                  <td className="py-3 pl-7 pr-4 font-medium text-zinc-900">{item.name}</td>
                  <td
                    className={`py-3 px-4 text-xs font-semibold ${
                      item.device === 'iPhone' ? 'text-sky-600' : 'text-orange-500'
                    }`}
                  >
                    {item.device}
                  </td>
                  <td className="py-3 px-4 text-xs text-zinc-500">{item.category}</td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-zinc-500">
                    {item.share.toFixed(1)}%
                  </td>
                  <td className="py-3 pl-4 pr-7 text-right font-mono text-xs font-semibold text-zinc-900">
                    {item.minutes.toFixed(1)}m
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
