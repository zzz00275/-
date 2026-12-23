import { useCallback, useEffect, useState } from 'react';
import { TopNavHeader } from './components/TopNavHeader';
import { OverviewView } from './components/OverviewView';
import { DualDeviceView } from './components/DualDeviceView';
import { MacEfficiencyView } from './components/MacEfficiencyView';
import { RouteReplayView } from './components/RouteReplayView';
import { ImportModal } from './components/ImportModal';
import type {
  ActiveTabId,
  DualFusedData,
  MacFusedData,
  RouteSampleData,
  WeeklyOverviewData,
} from './types/activity';
import { exportWeeklyDaysToCsv, type ImportedJsonResult } from './utils/activityAnalytics';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTabId>('overview');
  const [weeklyData, setWeeklyData] = useState<WeeklyOverviewData | null>(null);
  const [dualData, setDualData] = useState<DualFusedData | null>(null);
  const [macData, setMacData] = useState<MacFusedData | null>(null);
  const [routeData, setRouteData] = useState<RouteSampleData | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('2026-12-22');
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [importedSources, setImportedSources] = useState<string[]>([]);

  const loadSampleDataset = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [weeklyRes, dualRes, macRes, routeRes] = await Promise.all([
        fetch('/data/weekly_overview.json'),
        fetch('/data/dual_fused_2026-12-22.json'),
        fetch('/data/mac_fused_2026-12-22.json'),
        fetch('/data/route_sample.json'),
      ]);
      if (!weeklyRes.ok || !dualRes.ok || !macRes.ok || !routeRes.ok) {
        throw new Error('部分内置数据文件读取失败');
      }
      const [w, d, m, r] = (await Promise.all([
        weeklyRes.json(),
        dualRes.json(),
        macRes.json(),
        routeRes.json(),
      ])) as [WeeklyOverviewData, DualFusedData, MacFusedData, RouteSampleData];

      setWeeklyData(w);
      setDualData(d);
      setMacData(m);
      setRouteData(r);
      const latestDay = w.days[w.days.length - 1]?.date ?? '2026-12-22';
      setSelectedDate(latestDay);
      setImportedSources([]);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '数据加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSampleDataset();
  }, [loadSampleDataset]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab]);

  const handleImportPayload = (
    result: Exclude<ImportedJsonResult, { kind: 'unknown' }>,
    filename: string
  ) => {
    if (result.kind === 'weekly') {
      setWeeklyData(result.data);
      const latest = result.data.days[result.data.days.length - 1]?.date;
      if (latest) setSelectedDate(latest);
    } else if (result.kind === 'dual') {
      setDualData(result.data);
      setSelectedDate(result.data.date);
    } else if (result.kind === 'mac') {
      setMacData(result.data);
      setSelectedDate(result.data.date);
    } else if (result.kind === 'route') {
      setRouteData(result.data);
    }
    setImportedSources((prev) => Array.from(new Set([...prev, filename])));
  };

  const handleExportCsv = () => {
    if (!weeklyData) return;
    const csv = exportWeeklyDaysToCsv(weeklyData.days);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `daily-activity-overview-${weeklyData.days[0]?.date ?? 'export'}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const selectedDayRecord = weeklyData?.days.find((d) => d.date === selectedDate);

  return (
    <div className="min-h-screen bg-morning-silk text-[#18181B] flex flex-col">
      <TopNavHeader
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        days={weeklyData?.days ?? []}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        onOpenImport={() => setImportOpen(true)}
      />

      <main className="flex-1 w-full max-w-[1400px] mx-auto px-5 sm:px-8 pt-4 pb-14">
        {loading ? (
          <div className="space-y-5 animate-pulse" aria-label="正在加载活动数据">
            <div className="h-[380px] rounded-[30px] bg-white/75" />
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              <div className="h-72 rounded-[28px] bg-white/75" />
              <div className="h-72 rounded-[28px] bg-white/75" />
            </div>
          </div>
        ) : loadError || !weeklyData || !routeData ? (
          <div className="ceramic-card rounded-[28px] p-12 text-center space-y-4">
            <h2 className="text-lg font-semibold text-zinc-900">数据载入遇到异常</h2>
            <p className="text-sm text-zinc-500">{loadError ?? '无法读取活动数据文件。'}</p>
            <button
              type="button"
              onClick={() => void loadSampleDataset()}
              className="px-5 py-2 rounded-full text-xs font-medium bg-[#18181B] text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              重新加载内置样本
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'overview' && (
              <OverviewView
                weeklyData={weeklyData}
                selectedDate={selectedDate}
                dualData={dualData}
                macData={macData}
                onSelectDate={setSelectedDate}
                onNavigateTab={setActiveTab}
                onExportCsv={handleExportCsv}
              />
            )}

            {activeTab === 'dual' && (
              <DualDeviceView
                selectedDate={selectedDate}
                dayRecord={selectedDayRecord}
                dualData={dualData}
                macData={macData}
                onJumpToDate={setSelectedDate}
                onOpenImport={() => setImportOpen(true)}
              />
            )}

            {activeTab === 'mac' && (
              <MacEfficiencyView
                selectedDate={selectedDate}
                macData={macData}
                onJumpToDate={setSelectedDate}
                onOpenImport={() => setImportOpen(true)}
              />
            )}

            {activeTab === 'route' && (
              <RouteReplayView
                selectedDate={selectedDate}
                dayRecord={selectedDayRecord}
                routeData={routeData}
                onOpenImport={() => setImportOpen(true)}
              />
            )}
          </>
        )}
      </main>

      <footer className="max-w-[1400px] mx-auto w-full px-5 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-3 text-[11px] text-zinc-400">
        <span>日常活动志 · 纯静态本地解析，不上传任何个人隐私数据</span>
        <span className="font-mono">
          {importedSources.length > 0
            ? `自定义数据源 (${importedSources.length})`
            : '内置脱敏样本 2026-12-18 — 2026-12-22'}
        </span>
      </footer>

      <ImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onImportPayload={handleImportPayload}
        onResetToSample={() => void loadSampleDataset()}
        importedSources={importedSources}
      />
    </div>
  );
}
