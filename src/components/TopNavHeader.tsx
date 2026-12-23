import React from 'react';
import { Upload } from 'lucide-react';
import type { ActiveTabId, WeeklyDayRecord } from '../types/activity';

interface TopNavHeaderProps {
  activeTab: ActiveTabId;
  onSelectTab: (tab: ActiveTabId) => void;
  days: WeeklyDayRecord[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onOpenImport: () => void;
}

const NAV_ITEMS: { id: ActiveTabId; label: string }[] = [
  { id: 'overview', label: '今日全景' },
  { id: 'dual', label: '双机与健康' },
  { id: 'mac', label: 'Mac 效率与网页' },
  { id: 'route', label: '运动轨迹回放' },
];

const WEEKDAYS_SHORT = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function parseDateParts(dateStr: string): { month: string; day: string; weekday: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return {
    month: `${m}月`,
    day: String(d).padStart(2, '0'),
    weekday: WEEKDAYS_SHORT[dt.getDay()] ?? '',
  };
}

/** Miniature Dual Activity Ring for each day in the top selector strip */
const MiniDayRing: React.FC<{
  sleepRatio: number;
  screenRatio: number;
  active: boolean;
}> = ({ sleepRatio, screenRatio, active }) => {
  const r1 = 16;
  const r2 = 11;
  const c1 = 2 * Math.PI * r1;
  const c2 = 2 * Math.PI * r2;
  const clampedSleep = Math.max(0.06, Math.min(1, sleepRatio));
  const clampedScreen = Math.max(0.06, Math.min(1, screenRatio));

  return (
    <svg width="40" height="40" viewBox="0 0 40 40" className="shrink-0" aria-hidden="true">
      <g transform="rotate(-90 20 20)">
        <circle
          cx="20"
          cy="20"
          r={r1}
          fill="none"
          stroke={active ? 'rgba(255,255,255,0.16)' : '#E4E4E7'}
          strokeWidth="3.2"
        />
        <circle
          cx="20"
          cy="20"
          r={r1}
          fill="none"
          stroke={active ? '#34D399' : '#10B981'}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray={c1}
          strokeDashoffset={c1 * (1 - clampedSleep)}
        />
        <circle
          cx="20"
          cy="20"
          r={r2}
          fill="none"
          stroke={active ? 'rgba(255,255,255,0.14)' : '#F1F5F9'}
          strokeWidth="3.2"
        />
        <circle
          cx="20"
          cy="20"
          r={r2}
          fill="none"
          stroke={active ? '#38BDF8' : '#6366F1'}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeDasharray={c2}
          strokeDashoffset={c2 * (1 - clampedScreen)}
        />
      </g>
    </svg>
  );
};

export const TopNavHeader: React.FC<TopNavHeaderProps> = ({
  activeTab,
  onSelectTab,
  days,
  selectedDate,
  onSelectDate,
  onOpenImport,
}) => {
  const maxDayScreen = Math.max(
    ...days.map(
      (d) =>
        (d.screen_minutes.iphone ?? 0) +
        (d.screen_minutes.android ?? 0) +
        (d.screen_minutes.mac ?? 0)
    ),
    1
  );

  return (
    <>
      {/* Clean 3-Zone Frosted Glass Masthead */}
      <header className="sticky top-0 z-30 bg-[#F6F5F0]/82 backdrop-blur-xl border-b border-black/[0.05]">
        <div className="max-w-[1400px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('overview')}
            className="text-[17px] font-semibold tracking-[-0.03em] text-[#18181B] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#18181B]"
          >
            日常活动志
          </button>

          {/* Zone 2: 4 Clean Single-Line Navigation Links */}
          <nav
            aria-label="主分析板块导航"
            className="flex items-center gap-6 sm:gap-9 h-full overflow-x-auto no-scrollbar"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative h-full inline-flex items-center text-[13.5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none ${
                    isActive
                      ? 'text-[#18181B] font-semibold'
                      : 'text-[#71717A] hover:text-[#18181B] font-medium'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      className="absolute bottom-0 inset-x-0 h-[2.5px] rounded-full bg-gradient-to-r from-[#10B981] via-[#0EA5E9] to-[#6366F1]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium bg-[#18181B] text-white hover:bg-[#27272A] shadow-[0_6px_16px_-6px_rgba(24,24,27,0.35)] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18181B]"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>导入 JSON</span>
          </button>
        </div>
      </header>

      {/* Edge-to-Edge 5-Day Tactile Mini-Ring Selector Strip */}
      {days.length > 0 && (
        <section aria-label="多日日期联动栏" className="max-w-[1400px] mx-auto w-full px-5 sm:px-8 pt-5 pb-1">
          <div
            className="grid gap-3 overflow-x-auto no-scrollbar pb-1"
            style={{
              gridTemplateColumns: `repeat(${days.length}, minmax(168px, 1fr))`,
            }}
          >
            {days.map((day) => {
              const isSelected = day.date === selectedDate;
              const { month, day: dayNum, weekday } = parseDateParts(day.date);
              const totalScreen =
                (day.screen_minutes.iphone ?? 0) +
                (day.screen_minutes.android ?? 0) +
                (day.screen_minutes.mac ?? 0);
              const sleepH = day.sleep.total_hours ?? 0;

              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => onSelectDate(day.date)}
                  aria-pressed={isSelected}
                  className={`group flex items-center justify-between gap-3 px-4 py-3 rounded-[22px] text-left transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#18181B] ${
                    isSelected
                      ? 'bg-[#18181B] text-white shadow-[0_14px_30px_-10px_rgba(24,24,27,0.32)]'
                      : 'ceramic-card text-[#18181B] hover:-translate-y-0.5 hover:bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-num text-[22px] leading-none font-semibold">
                        {dayNum}
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          isSelected ? 'text-zinc-300' : 'text-zinc-500'
                        }`}
                      >
                        {month} · {weekday}
                      </span>
                    </div>
                    <div
                      className={`mt-1.5 font-mono text-[11px] truncate ${
                        isSelected ? 'text-zinc-300' : 'text-zinc-500'
                      }`}
                    >
                      睡 {day.sleep.total_hours !== null ? `${day.sleep.total_hours.toFixed(1)}h` : '—'}
                      {' · '}
                      屏 {(totalScreen / 60).toFixed(1)}h
                    </div>
                  </div>

                  <MiniDayRing
                    sleepRatio={sleepH / 8}
                    screenRatio={totalScreen / maxDayScreen}
                    active={isSelected}
                  />
                </button>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
};
