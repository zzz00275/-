import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { Play, Pause, RotateCcw, Upload, Compass } from 'lucide-react';
import type { RouteSampleData, WeeklyDayRecord } from '../types/activity';
import {
  buildRouteProjection,
  formatMinutesAsHoursMinutes,
  interpolateRouteColor,
} from '../utils/activityAnalytics';

const BOTANICAL_TOPO_IMG = '/src/assets/images/botanical_topo_map_1798009058978.jpg';
const SVG_WIDTH = 940;
const SVG_HEIGHT = 420;

interface RouteReplayViewProps {
  selectedDate: string;
  dayRecord?: WeeklyDayRecord;
  routeData: RouteSampleData;
  onOpenImport: () => void;
}

const SPEED_MULTIPLIERS = [1, 2, 5, 10];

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

export const RouteReplayView: React.FC<RouteReplayViewProps> = ({
  selectedDate,
  dayRecord,
  routeData,
  onOpenImport,
}) => {
  const [colorMode, setColorMode] = useState<'speed' | 'elevation'>('speed');
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<number>(2);
  const [selectedStayIdx, setSelectedStayIdx] = useState<number | null>(null);
  const [topoFailed, setTopoFailed] = useState<boolean>(false);

  const pointCount = routeData.points.length;

  useEffect(() => {
    setActiveIndex(0);
    setIsPlaying(false);
    setSelectedStayIdx(null);
  }, [routeData]);

  useEffect(() => {
    if (!isPlaying || pointCount <= 1) return;
    const intervalMs = Math.max(60, Math.round(450 / speedMultiplier));
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        if (prev >= pointCount - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speedMultiplier, pointCount]);

  const projection = useMemo(
    () => buildRouteProjection(routeData.points, routeData.stays, SVG_WIDTH, SVG_HEIGHT, 62),
    [routeData]
  );

  const segments = useMemo(() => {
    const segs: {
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      speedColor: string;
      elevationColor: string;
    }[] = [];
    for (let i = 0; i < projection.points.length - 1; i += 1) {
      const a = projection.points[i];
      const b = projection.points[i + 1];
      const avgSpeed = (a.speed + b.speed) / 2;
      const avgAlt = (a.alt + b.alt) / 2;
      segs.push({
        x1: a.x,
        y1: a.y,
        x2: b.x,
        y2: b.y,
        speedColor: interpolateRouteColor(avgSpeed, projection.minSpeed, projection.maxSpeed, 'speed'),
        elevationColor: interpolateRouteColor(avgAlt, projection.minAlt, projection.maxAlt, 'elevation'),
      });
    }
    return segs;
  }, [projection]);

  const coordBounds = useMemo(() => {
    const lats = routeData.points.map((p) => p.lat);
    const lons = routeData.points.map((p) => p.lon);
    return {
      minLat: Math.min(...lats),
      maxLat: Math.max(...lats),
      minLon: Math.min(...lons),
      maxLon: Math.max(...lons),
    };
  }, [routeData.points]);

  const profileData = useMemo(
    () =>
      projection.points.map((pt) => ({
        index: pt.index,
        time: pt.timeLabel,
        elevation: pt.alt,
        speed: pt.speed,
      })),
    [projection.points]
  );

  const safeIndex = Math.min(activeIndex, Math.max(pointCount - 1, 0));
  const activePoint = projection.points[safeIndex];
  const isMissingOnSelectedDay = dayRecord?.data_status.gps_route !== 'ok';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 px-1">
        <div>
          <div className="font-mono text-xs text-zinc-500">
            {routeData.meta.date} · 脱敏等高线地形轨迹
          </div>
          <h1 className="font-display text-2xl sm:text-[28px] font-semibold text-zinc-900 mt-0.5">
            运动轨迹回放
          </h1>
        </div>
        <div className="text-xs font-mono text-zinc-500">
          采样点 <strong className="text-zinc-900">{pointCount}</strong>
          {' · '}
          停留点 <strong className="text-zinc-900">{routeData.stays.length} 处</strong>
          {' · '}
          坐标已脱敏平移
        </div>
      </div>

      {isMissingOnSelectedDay && (
        <div className="ceramic-card rounded-[22px] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs bg-gradient-to-r from-amber-50/70 to-white/90">
          <p className="text-zinc-700">
            当前顶部选中日期 <strong className="font-mono text-zinc-900">{selectedDate}</strong>{' '}
            的 GPS 轨迹未采集（当日无户外记录），下方呈现内置{' '}
            <strong className="font-mono text-zinc-900">{routeData.meta.date}</strong> 步行轨迹脱敏样例供交互回放。
          </p>
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-zinc-800 border border-zinc-200/80 font-medium hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>导入轨迹 JSON</span>
          </button>
        </div>
      )}

      {/* 4 Ceramic KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="ceramic-card rounded-[24px] p-5 sm:p-6">
          <div className="text-xs font-medium text-zinc-500">运动类型</div>
          <div className="mt-2 font-display text-2xl font-semibold text-zinc-900">
            步行 {routeData.meta.workout_type}
          </div>
          <div className="mt-2 text-xs font-mono text-zinc-500">
            均配速 {(routeData.meta.duration_minutes / Math.max(routeData.meta.distance_km, 0.1)).toFixed(1)} min/km
          </div>
        </div>

        <div className="ceramic-card rounded-[24px] p-5 sm:p-6 bg-gradient-to-br from-white/95 to-sky-50/70">
          <div className="text-xs font-semibold text-sky-600">总运动距离</div>
          <div className="mt-2 font-num text-[32px] leading-none font-semibold text-zinc-900">
            {routeData.meta.distance_km.toFixed(2)}
            <span className="text-sm font-medium text-zinc-400 ml-1">km</span>
          </div>
          <div className="mt-2 text-xs font-mono text-zinc-500">
            速度 {projection.minSpeed.toFixed(2)}–{projection.maxSpeed.toFixed(2)} m/s
          </div>
        </div>

        <div className="ceramic-card rounded-[24px] p-5 sm:p-6">
          <div className="text-xs font-medium text-zinc-500">总耗时</div>
          <div className="mt-2 font-num text-[32px] leading-none font-semibold text-zinc-900">
            {routeData.meta.duration_minutes.toFixed(1)}
            <span className="text-sm font-medium text-zinc-400 ml-1">m</span>
          </div>
          <div className="mt-2 text-xs font-mono text-zinc-500">
            合 {formatMinutesAsHoursMinutes(routeData.meta.duration_minutes)}
          </div>
        </div>

        <div className="ceramic-card rounded-[24px] p-5 sm:p-6 bg-gradient-to-br from-white/95 to-emerald-50/70">
          <div className="text-xs font-semibold text-emerald-600">活动能耗与海拔</div>
          <div className="mt-2 font-num text-[32px] leading-none font-semibold text-zinc-900">
            {routeData.meta.active_kcal.toLocaleString('zh-CN')}
            <span className="text-sm font-medium text-zinc-400 ml-1">kcal</span>
          </div>
          <div className="mt-2 text-xs font-mono text-zinc-500">
            海拔 {projection.minAlt.toFixed(1)}–{projection.maxAlt.toFixed(1)} m
          </div>
        </div>
      </section>

      {/* Sunlit Botanical Topographic Map Canvas + Tactile Playback Deck */}
      <section className="ceramic-card rounded-[28px] p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
              等高线地形轨迹画布
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              保留真实路径几何、海拔起伏与瞬时速度变化，支持多倍速动态回放
            </p>
          </div>
          <div className="flex items-center gap-1 bg-zinc-100/90 p-1 rounded-full">
            <button
              type="button"
              onClick={() => setColorMode('speed')}
              className={`px-3.5 py-1 rounded-full text-xs transition-all whitespace-nowrap cursor-pointer ${
                colorMode === 'speed'
                  ? 'bg-white text-zinc-900 font-semibold shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              按速度着色
            </button>
            <button
              type="button"
              onClick={() => setColorMode('elevation')}
              className={`px-3.5 py-1 rounded-full text-xs transition-all whitespace-nowrap cursor-pointer ${
                colorMode === 'elevation'
                  ? 'bg-white text-zinc-900 font-semibold shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              按海拔着色
            </button>
          </div>
        </div>

        {/* Rounded Sunlit Botanical Map Frame */}
        <div className="relative rounded-[24px] overflow-hidden border border-zinc-200/70 bg-[#F7F6F0]">
          {!topoFailed && (
            <img
              src={BOTANICAL_TOPO_IMG}
              alt="浅绿暖白等高线地形底图"
              referrerPolicy="no-referrer"
              onError={() => setTopoFailed(true)}
              className="absolute inset-0 h-full w-full object-cover scale-[1.16] opacity-70 pointer-events-none select-none"
            />
          )}

          {/* Frosted Glass Compass & Coordinate Pill */}
          <div className="absolute top-4 left-4 z-10 glass-well rounded-full px-3 py-1.5 flex items-center gap-2.5 text-[11px] font-mono text-zinc-600">
            <span className="inline-flex items-center gap-1 font-semibold text-zinc-900">
              <Compass className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />N
            </span>
            <span className="h-3 w-px bg-zinc-300/70" aria-hidden="true" />
            <span>
              {coordBounds.maxLat.toFixed(4)}°N, {coordBounds.minLon.toFixed(4)}°E
            </span>
          </div>

          <svg
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            className="relative z-10 w-full h-[360px] sm:h-[420px] block"
            role="img"
            aria-label="脱敏运动轨迹等高线地图"
          >
            {/* White luminous route halo */}
            {segments.map((seg, i) => (
              <line
                key={`halo-${i}`}
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke="#FFFFFF"
                strokeWidth={9}
                strokeLinecap="round"
                strokeOpacity={0.9}
              />
            ))}

            {/* Speed / Elevation Gradient Route */}
            {segments.map((seg, i) => {
              const isTraveled = i < safeIndex;
              return (
                <line
                  key={`seg-${i}`}
                  x1={seg.x1}
                  y1={seg.y1}
                  x2={seg.x2}
                  y2={seg.y2}
                  stroke={colorMode === 'speed' ? seg.speedColor : seg.elevationColor}
                  strokeWidth={isTraveled ? 4.8 : 2.8}
                  strokeOpacity={isTraveled ? 1 : 0.36}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Stay Pins */}
            {projection.stays.map((stay, idx) => {
              const isStart = idx === 0;
              const isEnd = idx === projection.stays.length - 1;
              const fill = isStart ? '#10B981' : isEnd ? '#F43F5E' : '#18181B';
              const isFocused = selectedStayIdx === idx;
              const labelOnRight = stay.x < SVG_WIDTH * 0.5;
              const textAnchor = labelOnRight ? 'start' : 'end';
              const textX = labelOnRight ? stay.x + 14 : stay.x - 14;
              const textY = isEnd ? stay.y + 18 : stay.y - 10;

              return (
                <g
                  key={stay.name}
                  className="cursor-pointer"
                  onClick={() => setSelectedStayIdx(idx)}
                >
                  {isFocused && (
                    <circle
                      cx={stay.x}
                      cy={stay.y}
                      r={16}
                      fill={fill}
                      fillOpacity={0.14}
                      stroke={fill}
                      strokeWidth={1.5}
                    />
                  )}
                  <circle cx={stay.x} cy={stay.y} r={6} fill={fill} stroke="#FFFFFF" strokeWidth={2.5} />
                  <text
                    x={textX}
                    y={textY}
                    textAnchor={textAnchor}
                    className="text-[11.5px] font-medium"
                    fill="#18181B"
                    stroke="#FFFFFF"
                    strokeWidth={4.5}
                    paintOrder="stroke"
                  >
                    {stay.name}
                  </text>
                </g>
              );
            })}

            {/* Active Playback Beacon */}
            {activePoint && (
              <g>
                <circle cx={activePoint.x} cy={activePoint.y} r={14} fill="#0EA5E9" fillOpacity={0.22} />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r={6}
                  fill="#0EA5E9"
                  stroke="#FFFFFF"
                  strokeWidth={2.8}
                />
              </g>
            )}
          </svg>

          {/* Bottom-Right Frosted Legend */}
          <div className="absolute bottom-4 right-4 z-10 glass-well rounded-2xl px-3.5 py-2.5 text-[10.5px]">
            <div className="flex items-center justify-between gap-4 font-mono text-zinc-600 mb-1.5">
              <span>{colorMode === 'speed' ? '速度 (m/s)' : '海拔 (m)'}</span>
              <span className="text-zinc-900 font-semibold">
                {colorMode === 'speed'
                  ? `${projection.minSpeed.toFixed(2)} – ${projection.maxSpeed.toFixed(2)}`
                  : `${projection.minAlt.toFixed(1)} – ${projection.maxAlt.toFixed(1)}`}
              </span>
            </div>
            <div
              className="h-2 w-36 rounded-full"
              style={{
                background:
                  colorMode === 'speed'
                    ? 'linear-gradient(90deg, #0EA5E9 0%, #10B981 50%, #F97316 100%)'
                    : 'linear-gradient(90deg, #10B981 0%, #0EA5E9 50%, #6366F1 100%)',
              }}
            />
          </div>
        </div>

        {/* Soft Tactile Playback Deck */}
        <div className="rounded-[22px] bg-[#F8F7F3] px-5 py-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (safeIndex >= pointCount - 1) setActiveIndex(0);
                  setIsPlaying((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#18181B] text-white text-xs font-medium hover:bg-zinc-800 shadow-sm transition-colors cursor-pointer"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>暂停</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>播放轨迹</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveIndex(0);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-xs text-zinc-700 border border-zinc-200/80 hover:bg-zinc-50 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>重置</span>
              </button>

              <div className="flex items-center gap-0.5 bg-zinc-200/60 p-0.5 rounded-full ml-1">
                {SPEED_MULTIPLIERS.map((mult) => (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => setSpeedMultiplier(mult)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-mono transition-all cursor-pointer ${
                      speedMultiplier === mult
                        ? 'bg-white text-zinc-900 font-semibold shadow-xs'
                        : 'text-zinc-500 hover:text-zinc-900'
                    }`}
                  >
                    {mult}x
                  </button>
                ))}
              </div>
            </div>

            {activePoint && (
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-zinc-500">
                <span>
                  时刻 <strong className="text-zinc-900">{activePoint.timeLabel}</strong>
                </span>
                <span>
                  速度 <strong className="text-sky-600">{activePoint.speed.toFixed(2)} m/s</strong>
                </span>
                <span>
                  海拔 <strong className="text-emerald-600">{activePoint.alt.toFixed(1)} m</strong>
                </span>
                <span>
                  步进{' '}
                  <strong className="text-zinc-900">
                    {safeIndex + 1}/{pointCount}
                  </strong>
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-zinc-500">
              {projection.points[0]?.timeLabel ?? ''}
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(pointCount - 1, 0)}
              value={safeIndex}
              onChange={(e) => {
                setIsPlaying(false);
                setActiveIndex(Number(e.target.value));
              }}
              aria-label="轨迹时间轴进度"
              className="silk-slider flex-1"
            />
            <span className="font-mono text-[11px] text-zinc-500">
              {projection.points[pointCount - 1]?.timeLabel ?? ''}
            </span>
          </div>
        </div>
      </section>

      {/* Bottom Split: Elevation & Speed Profile + Stay Points */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-7 ceramic-card rounded-[28px] p-6 sm:p-7 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-4 mb-5">
            <div>
              <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
                高程与瞬时速度剖面
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                点击剖面任意时间点可同步定位上方轨迹标尺
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-zinc-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
                海拔 (m)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-500" aria-hidden="true" />
                速度 (m/s)
              </span>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={profileData}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                onClick={(state) => {
                  const idx =
                    typeof state?.activeTooltipIndex === 'number' ? state.activeTooltipIndex : -1;
                  if (idx >= 0 && idx < pointCount) {
                    setIsPlaying(false);
                    setActiveIndex(idx);
                  }
                }}
              >
                <defs>
                  <linearGradient id="silkEleWave" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.26} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 4" stroke="#EBEAE4" vertical={false} />
                <XAxis
                  dataKey="time"
                  interval={9}
                  tick={{ fontSize: 11, fill: '#71717A' }}
                  axisLine={{ stroke: '#E4E4E7' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="ele"
                  tick={{ fontSize: 11, fill: '#059669' }}
                  axisLine={false}
                  tickLine={false}
                  unit="m"
                />
                <YAxis
                  yAxisId="spd"
                  orientation="right"
                  domain={[1.0, 2.0]}
                  tick={{ fontSize: 11, fill: '#0284C7' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={SILK_TOOLTIP_STYLE}
                  formatter={(value: unknown, name: unknown) => [
                    name === '海拔' ? `${value} m` : `${value} m/s`,
                    String(name),
                  ]}
                />
                {activePoint && (
                  <ReferenceLine
                    x={activePoint.timeLabel}
                    yAxisId="ele"
                    stroke="#18181B"
                    strokeDasharray="3 3"
                  />
                )}
                <Area
                  isAnimationActive={false}
                  yAxisId="ele"
                  type="monotone"
                  dataKey="elevation"
                  name="海拔"
                  stroke="#10B981"
                  strokeWidth={2.2}
                  fill="url(#silkEleWave)"
                />
                <Line
                  isAnimationActive={false}
                  yAxisId="spd"
                  type="monotone"
                  dataKey="speed"
                  name="速度"
                  stroke="#0EA5E9"
                  strokeWidth={2.2}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-5 ceramic-card rounded-[28px] overflow-hidden flex flex-col">
          <div className="px-6 sm:px-7 py-5 border-b border-zinc-100">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-zinc-900">
              关键停留点明细
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">点击任意停留点在地图中高亮对应锚点</p>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-zinc-100 text-[11px] font-medium text-zinc-400">
                  <th className="py-3.5 pl-7 pr-3">地点（脱敏）</th>
                  <th className="py-3.5 px-2.5">到达</th>
                  <th className="py-3.5 px-2.5">离开</th>
                  <th className="py-3.5 pl-2.5 pr-7 text-right">平移坐标</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100/80">
                {routeData.stays.map((stay, idx) => {
                  const isFocused = selectedStayIdx === idx;
                  const dotClass =
                    idx === 0
                      ? 'bg-emerald-500'
                      : idx === routeData.stays.length - 1
                      ? 'bg-rose-500'
                      : 'bg-zinc-900';
                  return (
                    <tr
                      key={stay.name}
                      onClick={() => setSelectedStayIdx(idx)}
                      className={`cursor-pointer transition-colors ${
                        isFocused ? 'bg-[#F5F4EF]' : 'hover:bg-zinc-50/80'
                      }`}
                    >
                      <td className="py-3.5 pl-7 pr-3 font-medium text-zinc-900">
                        <span className="inline-flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />
                          {stay.name}
                        </span>
                      </td>
                      <td className="py-3.5 px-2.5 font-mono text-xs text-zinc-600">
                        {stay.arrival}
                      </td>
                      <td className="py-3.5 px-2.5 font-mono text-xs text-zinc-600">
                        {stay.departure ?? '—'}
                      </td>
                      <td className="py-3.5 pl-2.5 pr-7 text-right font-mono text-[11px] text-zinc-400">
                        {stay.lat.toFixed(4)}, {stay.lon.toFixed(4)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
