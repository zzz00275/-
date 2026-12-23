import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Search, ArrowDownUp, ArrowLeft, Upload, RotateCcw } from 'lucide-react';
import type { MacFusedData } from '../types/activity';
import {
  filterMacBrowserTitles,
  normalizeProfileLabel,
  sortMacApps,
  type MacAppSortKey,
} from '../utils/activityAnalytics';

interface MacEfficiencyViewProps {
  selectedDate: string;
  macData: MacFusedData | null;
  onJumpToDate: (date: string) => void;
  onOpenImport: () => void;
}

const CATEGORY_COLORS = ['#6366F1', '#0EA5E9', '#10B981', '#F97316', '#A1A1AA'];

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

export const MacEfficiencyView: React.FC<MacEfficiencyViewProps> = ({
  selectedDate,
  macData,
  onJumpToDate,
  onOpenImport,
}) => {
  const [sortKey, setSortKey] = useState<MacAppSortKey>('fused_minutes');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [profileFilter, setProfileFilter] = useState<string>('ALL');
  const [browserFilter, setBrowserFilter] = useState<string>('ALL');
  const [subsceneFilter, setSubsceneFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const hasExactMac = Boolean(macData && macData.date === selectedDate);

  const hourlyComparison = useMemo(() => {
    if (!hasExactMac || !macData) return [];
    return Array.from({ length: 24 }, (_, hour) => ({
      hourLabel: `${String(hour).padStart(2, '0')}:00`,
      fused: macData.hourly.fused[hour] ?? 0,
      kc: macData.hourly.kc[hour] ?? 0,
      aw: macData.hourly.aw[hour] ?? 0,
    }));
  }, [macData, hasExactMac]);

  const sortedApps = useMemo(() => {
    if (!hasExactMac || !macData) return [];
    return sortMacApps(macData.apps, sortKey, sortDir);
  }, [macData, hasExactMac, sortKey, sortDir]);

  const topSubscenes = useMemo(() => {
    if (!hasExactMac || !macData) return [];
    return [...macData.browser_subscenes].sort((a, b) => b.minutes - a.minutes).slice(0, 10);
  }, [macData, hasExactMac]);

  const profiles = useMemo(() => {
    if (!hasExactMac || !macData) return [];
    const set = new Set<string>();
    macData.browser_titles.forEach((item) => set.add(normalizeProfileLabel(item.profile)));
    return Array.from(set);
  }, [macData, hasExactMac]);

  const browsers = useMemo(() => {
    if (!hasExactMac || !macData) return [];
    const set = new Set<string>();
    macData.browser_titles.forEach((item) => set.add(item.app));
    return Array.from(set);
  }, [macData, hasExactMac]);

  const subscenes = useMemo(() => {
    if (!hasExactMac || !macData) return [];
    const set = new Set<string>();
    macData.browser_titles.forEach((item) => set.add(item.subscene));
    return Array.from(set);
  }, [macData, hasExactMac]);

  const filteredResult = useMemo(() => {
    if (!hasExactMac || !macData) return { items: [], totalMinutes: 0 };
    return filterMacBrowserTitles(macData.browser_titles, {
      profile: profileFilter,
      browser: browserFilter,
      subscene: subsceneFilter,
      search: searchQuery,
    });
  }, [macData, hasExactMac, profileFilter, browserFilter, subsceneFilter, searchQuery]);

  const toggleSort = (key: MacAppSortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  if (!hasExactMac || !macData) {
    return (
      <div className="ceramic-card rounded-[28px] p-8 sm:p-12">
        <div className="max-w-xl space-y-4">
          <div className="font-mono text-xs text-zinc-500">{selectedDate} · Mac 效率与网页</div>
          <h1 className="font-display text-2xl font-semibold text-zinc-900">
            {selectedDate} Mac 数据未采集
          </h1>
          <p className="text-sm text-zinc-600 leading-relaxed">
            当日五源完整度状态中 Mac 标记为「未采集」，系统按缺口规则如实留空。完整{' '}
            <span className="font-mono text-zinc-900">knowledgeC.db × ActivityWatch</span>{' '}
            双源融合报告及多账号网页明细已内置于{' '}
            <strong className="font-mono text-zinc-900">2026-12-22</strong>。
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onJumpToDate('2026-12-22')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#18181B] text-white text-xs font-medium hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>切换至 2026-12-22 查看完整报告</span>
            </button>
            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-zinc-100 text-zinc-800 text-xs font-medium hover:bg-zinc-200 transition-colors cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>导入该日 mac_fused JSON</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalCategoryMin = macData.categories.reduce((acc, c) => acc + c.minutes, 0);
  const urlMatchRate = (
    (macData.summary.history_matched / Math.max(macData.summary.history_total, 1)) *
    100
  ).toFixed(1);
  const maxSubsceneMin = Math.max(...topSubscenes.map((s) => s.minutes), 1);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 px-1">
        <div>
          <div className="font-mono text-xs text-zinc-500">
            {macData.date} · knowledgeC.db × ActivityWatch
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-semibold text-zinc-900 mt-0.5">
            Mac 效率与网页报告
          </h1>
        </div>
        <div className="text-xs font-mono text-zinc-500">
          亮屏总跨度 <strong className="text-zinc-900">{macData.summary.backlit_hours}h</strong>
          {' · '}
          窗口切换 <strong className="text-zinc-900">{macData.summary.total_switches} 次</strong>
        </div>
      </div>

      {/* 5 Ceramic KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="ceramic-card rounded-[24px] p-5 bg-gradient-to-br from-white/95 to-indigo-50/75">
          <div className="text-xs font-semibold text-indigo-600">融合去重时长</div>
          <div className="mt-2 font-num text-[30px] leading-none font-semibold text-zinc-900">
            {macData.summary.fused_minutes.toFixed(1)}
            <span className="text-sm font-medium text-zinc-400 ml-1">m</span>
          </div>
          <div className="mt-2 text-xs font-mono text-zinc-500">合 {macData.summary.fused_hours} 小时</div>
        </div>

        <div className="ceramic-card rounded-[24px] p-5">
          <div className="text-xs font-medium text-zinc-500">knowledgeC.db</div>
          <div className="mt-2 font-num text-[30px] leading-none font-semibold text-zinc-900">
            {macData.summary.kc_minutes.toFixed(1)}
            <span className="text-sm font-medium text-zinc-400 ml-1">m</span>
          </div>
          <div className="mt-2 text-xs font-mono text-zinc-500">macOS 系统主源</div>
        </div>

        <div className="ceramic-card rounded-[24px] p-5 bg-gradient-to-br from-white/95 to-emerald-50/70">
          <div className="text-xs font-semibold text-emerald-600">ActivityWatch</div>
          <div className="mt-2 font-num text-[30px] leading-none font-semibold text-zinc-900">
            {macData.summary.aw_minutes.toFixed(1)}
            <span className="text-sm font-medium text-zinc-400 ml-1">m</span>
          </div>
          <div className="mt-2 text-xs font-mono text-zinc-500">
            补缺 +{macData.summary.aw_fill_minutes.toFixed(1)}m
          </div>
        </div>

        <div className="ceramic-card rounded-[24px] p-5">
          <div className="text-xs font-medium text-zinc-500">窗口切换频次</div>
          <div className="mt-2 font-num text-[30px] leading-none font-semibold text-zinc-900">
            {macData.summary.total_switches.toLocaleString('zh-CN')}
          </div>
          <div className="mt-2 text-xs font-mono text-zinc-500">
            约 {(macData.summary.total_switches / Math.max(macData.summary.fused_hours, 0.1)).toFixed(0)} 次 / 小时
          </div>
        </div>

        <div className="ceramic-card rounded-[24px] p-5 bg-gradient-to-br from-white/95 to-sky-50/70 col-span-2 lg:col-span-1">
          <div className="text-xs font-semibold text-sky-600">URL 历史匹配率</div>
          <div className="mt-2 font-num text-[30px] leading-none font-semibold text-zinc-900">
            {macData.summary.history_matched}/{macData.summary.history_total}
          </div>
          <div className="mt-2 text-xs font-mono text-zinc-500">匹配精度 {urlMatchRate}%</div>
        </div>
      </section>

      {/* Row 1: 24h Curve + Donut */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-8 ceramic-card rounded-[28px] p-6 sm:p-7 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-4 mb-5">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
                24 小时双源采集对比
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                knowledgeC.db 与 ActivityWatch 各小时覆盖差异及融合去重曲线
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-zinc-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" aria-hidden="true" />
                融合去重
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" aria-hidden="true" />
                knowledgeC.db
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
                ActivityWatch
              </span>
            </div>
          </div>

          <div className="h-64 w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={hourlyComparison} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="silkMacCurve" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.26} />
                    <stop offset="95%" stopColor="#6366F1" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 4" stroke="#EBEAE4" vertical={false} />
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
                <Area
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="fused"
                  name="融合去重"
                  stroke="#6366F1"
                  strokeWidth={2.4}
                  fill="url(#silkMacCurve)"
                />
                <Line
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="kc"
                  name="knowledgeC.db"
                  stroke="#3F3F46"
                  strokeWidth={1.6}
                  strokeDasharray="4 4"
                  dot={false}
                />
                <Line
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="aw"
                  name="ActivityWatch"
                  stroke="#10B981"
                  strokeWidth={2}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 ceramic-card rounded-[28px] p-6 sm:p-7 flex flex-col justify-between">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
              工作与信息分类
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">按融合去重时长统计</p>
          </div>

          <div className="relative h-44 w-full my-3">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  isAnimationActive={false}
                  data={macData.categories}
                  dataKey="minutes"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={54}
                  outerRadius={72}
                  paddingAngle={3}
                  cornerRadius={6}
                  strokeWidth={0}
                >
                  {macData.categories.map((entry, idx) => (
                    <Cell key={entry.category} fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={SILK_TOOLTIP_STYLE}
                  formatter={(value: unknown) => [`${Number(value).toFixed(1)} 分钟`, '时长']}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-num text-xl font-semibold text-zinc-900">
                {macData.summary.fused_hours.toFixed(1)}h
              </span>
              <span className="text-[10px] text-zinc-400">融合总计</span>
            </div>
          </div>

          <div className="space-y-2 border-t border-zinc-100 pt-3">
            {macData.categories.map((cat, idx) => {
              const pct = ((cat.minutes / Math.max(totalCategoryMin, 1)) * 100).toFixed(1);
              return (
                <div key={cat.category} className="flex items-center justify-between text-xs gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length] }}
                      aria-hidden="true"
                    />
                    <span className="text-zinc-700 truncate">{cat.category}</span>
                  </div>
                  <div className="font-mono text-zinc-900 whitespace-nowrap">
                    {cat.minutes.toFixed(1)}m <span className="text-zinc-400">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Row 2: Single-Line Pill Subscenes List + Sortable Mac App Table */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-5 ceramic-card rounded-[28px] p-6 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between gap-2 mb-5">
              <div>
                <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
                  浏览器子场景 Top 10
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  点击任意子场景行可联动筛选下方网页明细
                </p>
              </div>
              {subsceneFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setSubsceneFilter('ALL')}
                  className="text-xs text-indigo-600 hover:underline cursor-pointer"
                >
                  清除筛选
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {topSubscenes.map((entry) => {
                const isSelected = subsceneFilter === entry.subscene;
                const isBrowserA = entry.app.includes('Browser A');
                const widthPct = Math.max((entry.minutes / maxSubsceneMin) * 100, 3);
                return (
                  <button
                    key={`${entry.app}-${entry.subscene}`}
                    type="button"
                    onClick={() =>
                      setSubsceneFilter((prev) => (prev === entry.subscene ? 'ALL' : entry.subscene))
                    }
                    className={`w-full text-left py-1.5 px-2.5 -mx-2.5 rounded-xl transition-colors cursor-pointer ${
                      isSelected ? 'bg-indigo-50/80' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[12.5px] mb-1">
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            isBrowserA ? 'bg-sky-500' : 'bg-indigo-500'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate font-medium text-zinc-900">{entry.subscene}</span>
                      </span>
                      <span className="font-mono text-xs text-zinc-500 shrink-0">
                        {entry.minutes.toFixed(1)}m
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className={`h-full rounded-full ${
                          isSelected
                            ? 'bg-rose-500'
                            : isBrowserA
                            ? 'bg-gradient-to-r from-sky-500 to-cyan-400'
                            : 'bg-gradient-to-r from-indigo-500 to-violet-400'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-zinc-100 flex items-center gap-5 text-[11px] text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-500" aria-hidden="true" />
              主浏览器 (Browser A)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-indigo-500" aria-hidden="true" />
              副浏览器 (Browser B)
            </span>
          </div>
        </div>

        <div className="xl:col-span-7 ceramic-card rounded-[28px] overflow-hidden flex flex-col">
          <div className="px-6 sm:px-7 py-5 border-b border-zinc-100 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
                Mac 应用融合排行
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                点击列头按融合时长、knowledgeC、AW 补缺或切换频次排序
              </p>
            </div>
            <span className="font-mono text-xs text-zinc-400">{macData.apps.length} 款应用</span>
          </div>

          <div className="overflow-x-auto flex-1 max-h-[420px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead className="sticky top-0 bg-white/95 backdrop-blur-xs z-10">
                <tr className="border-b border-zinc-100 text-[11px] font-medium text-zinc-400">
                  <th className="py-3 pl-7 pr-4">应用与分类</th>
                  <th className="py-3 px-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('fused_minutes')}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 whitespace-nowrap cursor-pointer"
                    >
                      <span>融合(m)</span>
                      <ArrowDownUp className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('kc_minutes')}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 whitespace-nowrap cursor-pointer"
                    >
                      <span>KC(m)</span>
                      <ArrowDownUp className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('aw_fill_minutes')}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 whitespace-nowrap cursor-pointer"
                    >
                      <span>AW补缺</span>
                      <ArrowDownUp className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 px-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('switches')}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 whitespace-nowrap cursor-pointer"
                    >
                      <span>切换</span>
                      <ArrowDownUp className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-3 pl-2.5 pr-7 text-right">占比</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100/80">
                {sortedApps.map((app) => {
                  const pct = (app.fused_minutes / Math.max(macData.summary.fused_minutes, 1)) * 100;
                  return (
                    <tr key={app.app} className="hover:bg-zinc-50/80">
                      <td className="py-3 pl-7 pr-4">
                        <div className="font-medium text-zinc-900">{app.app}</div>
                        <div className="text-[11px] text-zinc-400">{app.category}</div>
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono font-semibold text-zinc-900">
                        {app.fused_minutes.toFixed(1)}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono text-zinc-500">
                        {app.kc_minutes.toFixed(1)}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono text-emerald-600">
                        {app.aw_fill_minutes > 0 ? `+${app.aw_fill_minutes.toFixed(1)}` : '0.0'}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono text-zinc-500">
                        {app.switches}
                      </td>
                      <td className="py-3 pl-2.5 pr-7 text-right font-mono text-zinc-900 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2 justify-end">
                          <div className="hidden sm:block w-10 h-1.5 rounded-full bg-zinc-100 overflow-hidden">
                            <div
                              style={{ width: `${Math.min(pct * 2.5, 100)}%` }}
                              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-400"
                            />
                          </div>
                          <span>{pct.toFixed(1)}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Row 3: Multi-Account Browser Titles & Domain Search */}
      <section className="ceramic-card rounded-[28px] overflow-hidden">
        <div className="px-6 sm:px-7 py-5 border-b border-zinc-100 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
                网页标题 · 脱敏域名 · 多账号明细检索
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                支持按账号（主账号 A / 备用号 B / 工作号 C）、浏览器与子场景实时交叉筛选
              </p>
            </div>
            <div className="font-mono text-xs text-zinc-500">
              命中 <strong className="text-zinc-900">{filteredResult.items.length}</strong> /{' '}
              {macData.browser_titles.length} 条 · 累计{' '}
              <strong className="text-indigo-600">{filteredResult.totalMinutes.toFixed(1)}m</strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-zinc-100/90 p-1 rounded-full w-fit">
            <button
              type="button"
              onClick={() => setProfileFilter('ALL')}
              className={`px-3.5 py-1 rounded-full text-xs transition-all whitespace-nowrap cursor-pointer ${
                profileFilter === 'ALL'
                  ? 'bg-white text-zinc-900 font-semibold shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              全部账号
            </button>
            {profiles.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setProfileFilter(p)}
                className={`px-3.5 py-1 rounded-full text-xs transition-all whitespace-nowrap cursor-pointer ${
                  profileFilter === p
                    ? 'bg-white text-zinc-900 font-semibold shadow-xs'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search
                className="h-3.5 w-3.5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索标题、域名（如 douyin / github / x.com）或子场景…"
                aria-label="搜索网页标题或域名"
                className="w-full pl-9 pr-4 py-2 text-xs rounded-full bg-zinc-50 border border-zinc-200/80 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:border-zinc-400"
              />
            </div>

            <select
              value={browserFilter}
              onChange={(e) => setBrowserFilter(e.target.value)}
              aria-label="按浏览器筛选"
              className="px-3.5 py-2 text-xs rounded-full bg-zinc-50 border border-zinc-200/80 text-zinc-800 focus:outline-none focus:bg-white"
            >
              <option value="ALL">全部浏览器</option>
              {browsers.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              value={subsceneFilter}
              onChange={(e) => setSubsceneFilter(e.target.value)}
              aria-label="按子场景筛选"
              className="px-3.5 py-2 text-xs rounded-full bg-zinc-50 border border-zinc-200/80 text-zinc-800 focus:outline-none focus:bg-white"
            >
              <option value="ALL">全部子场景</option>
              {subscenes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setProfileFilter('ALL');
                setBrowserFilter('ALL');
                setSubsceneFilter('ALL');
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-full text-zinc-600 bg-zinc-100 hover:bg-zinc-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>重置</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-zinc-100 text-[11px] font-medium text-zinc-400">
                <th className="py-3.5 pl-7 pr-4">浏览器</th>
                <th className="py-3.5 px-4">子场景</th>
                <th className="py-3.5 px-4">网页标题 · 脱敏域名 · 账号</th>
                <th className="py-3.5 px-4">活跃时段</th>
                <th className="py-3.5 pl-4 pr-7 text-right">分钟</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100/80">
              {filteredResult.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-zinc-400">
                    当前筛选条件下无匹配网页记录，点击“重置”可恢复全部明细。
                  </td>
                </tr>
              ) : (
                filteredResult.items.map((item, idx) => (
                  <tr key={`${item.title}-${idx}`} className="hover:bg-zinc-50/80">
                    <td className="py-3 pl-7 pr-4 whitespace-nowrap text-xs text-zinc-500">
                      {item.app}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs font-medium text-zinc-900">
                      {item.subscene}
                    </td>
                    <td className="py-3 px-4 max-w-md">
                      <div className="font-medium text-zinc-900 truncate">{item.title}</div>
                      <div className="text-[11px] font-mono text-zinc-400 mt-0.5 truncate">
                        <span className="text-sky-600">{item.domain ?? '无域名'}</span>
                        <span className="mx-1.5 text-zinc-300">·</span>
                        <span>{normalizeProfileLabel(item.profile)}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono text-xs text-zinc-500">
                      {item.span}
                    </td>
                    <td className="py-3 pl-4 pr-7 text-right whitespace-nowrap font-mono text-xs font-semibold text-zinc-900">
                      {item.minutes.toFixed(1)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
