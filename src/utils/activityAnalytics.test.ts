import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildRouteProjection,
  computeWeeklySummary,
  detectImportedJsonKind,
  exportWeeklyDaysToCsv,
  filterMacBrowserTitles,
  formatNullableMetric,
  interpolateRouteColor,
  sortMacApps,
} from './activityAnalytics';
import type {
  DualFusedData,
  MacFusedData,
  RouteSampleData,
  WeeklyOverviewData,
} from '../types/activity';

const dataDir = path.resolve(process.cwd(), 'public/data');
const weeklyData: WeeklyOverviewData = JSON.parse(
  fs.readFileSync(path.join(dataDir, 'weekly_overview.json'), 'utf8')
);
const dualData: DualFusedData = JSON.parse(
  fs.readFileSync(path.join(dataDir, 'dual_fused_2026-12-22.json'), 'utf8')
);
const macData: MacFusedData = JSON.parse(
  fs.readFileSync(path.join(dataDir, 'mac_fused_2026-12-22.json'), 'utf8')
);
const routeData: RouteSampleData = JSON.parse(
  fs.readFileSync(path.join(dataDir, 'route_sample.json'), 'utf8')
);

test('formatNullableMetric preserves missing state instead of rendering zero', () => {
  assert.equal(formatNullableMetric(null), '缺失');
  assert.equal(formatNullableMetric(undefined, { emptyLabel: '—' }), '—');
  assert.equal(formatNullableMetric(0, { suffix: ' kcal' }), '0 kcal');
  assert.equal(formatNullableMetric(6951), '6,951');
  assert.equal(formatNullableMetric(7.234, { decimals: 2, suffix: 'h' }), '7.23h');
});

test('computeWeeklySummary ignores null values when averaging and counts completeness accurately', () => {
  const summary = computeWeeklySummary(weeklyData.days);
  assert.equal(summary.dayCount, 5);
  assert.equal(summary.completeness.health, 5);
  assert.equal(summary.completeness.iphone, 5);
  assert.equal(summary.completeness.android, 3);
  assert.equal(summary.completeness.mac, 1);
  assert.equal(summary.completeness.gps_route, 0);

  // Mac only has 1 valid day (661.5m), so avgMacMinutes must be 661.5, NOT 661.5 / 5
  assert.equal(summary.avgMacMinutes, 661.5);

  // Heart rate only exists on 3 days: 89.3, 58.5, 52.7 -> mean = 66.833...
  assert.ok(summary.avgHeartRate !== null);
  assert.ok(Math.abs(summary.avgHeartRate - (89.3 + 58.5 + 52.7) / 3) < 0.001);
});

test('filterMacBrowserTitles filters by account profile, browser, and search query', () => {
  const workOnly = filterMacBrowserTitles(macData.browser_titles, {
    search: '',
    browser: 'ALL',
    profile: '工作号 C',
    subscene: 'ALL',
  });
  assert.ok(workOnly.items.length > 0);
  assert.ok(workOnly.items.every((item) => item.profile === '工作号 C'));

  const douyinSearch = filterMacBrowserTitles(macData.browser_titles, {
    search: 'douyin',
    browser: 'ALL',
    profile: 'ALL',
    subscene: 'ALL',
  });
  assert.ok(douyinSearch.items.length > 0);
  assert.ok(douyinSearch.items.every((item) => (item.domain ?? '').includes('douyin')));
  assert.ok(douyinSearch.totalMinutes > 40);
});

test('sortMacApps sorts deterministically ascending and descending', () => {
  const descBySwitches = sortMacApps(macData.apps, 'switches', 'desc');
  assert.ok(descBySwitches[0].switches >= descBySwitches[1].switches);

  const ascByFused = sortMacApps(macData.apps, 'fused_minutes', 'asc');
  assert.ok(ascByFused[0].fused_minutes <= ascByFused[ascByFused.length - 1].fused_minutes);
});

test('buildRouteProjection maps coordinates inside SVG bounds and computes color gradients', () => {
  const proj = buildRouteProjection(routeData.points, routeData.stays, 860, 400, 48);
  assert.equal(proj.points.length, routeData.points.length);
  assert.equal(proj.stays.length, routeData.stays.length);
  assert.ok(proj.totalComputedKm > 5);

  for (const pt of proj.points) {
    assert.ok(pt.x >= 48 && pt.x <= 812);
    assert.ok(pt.y >= 48 && pt.y <= 352);
  }

  const lowColor = interpolateRouteColor(proj.minSpeed, proj.minSpeed, proj.maxSpeed, 'speed');
  const highColor = interpolateRouteColor(proj.maxSpeed, proj.minSpeed, proj.maxSpeed, 'speed');
  assert.notEqual(lowColor, highColor);
  assert.match(lowColor, /^rgb\(\d+, \d+, \d+\)$/);
});

test('detectImportedJsonKind recognizes all 4 repository schemas and rejects invalid payloads', () => {
  assert.equal(detectImportedJsonKind(weeklyData).kind, 'weekly');
  assert.equal(detectImportedJsonKind(dualData).kind, 'dual');
  assert.equal(detectImportedJsonKind(macData).kind, 'mac');
  assert.equal(detectImportedJsonKind(routeData).kind, 'route');
  assert.equal(detectImportedJsonKind({ foo: 'bar' }).kind, 'unknown');
});

test('exportWeeklyDaysToCsv writes explicit missing markers instead of zeros', () => {
  const csv = exportWeeklyDaysToCsv(weeklyData.days);
  const lines = csv.split('\n');
  assert.equal(lines.length, 6); // header + 5 days
  assert.ok(lines[1].includes('缺失'));
  assert.ok(lines[5].includes('661.5'));
});
