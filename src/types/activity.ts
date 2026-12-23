export type DataStatusValue = 'ok' | 'missing' | 'partial';

export interface DailySleep {
  total_hours: number | null;
  deep_minutes: number | null;
  core_minutes: number | null;
  rem_minutes: number | null;
  window: string | null;
}

export interface DailyActivity {
  steps: number | null;
  active_kcal: number | null;
  exercise_minutes: number | null;
  stand_hours: number | null;
  heart_rate_avg: number | null;
  heart_rate_max: number | null;
  water_ml: number | null;
}

export interface DailyMotionMinutes {
  walking: number | null;
  cycling: number | null;
  automotive: number | null;
}

export interface DailyScreenMinutes {
  iphone: number | null;
  android: number | null;
  mac: number | null;
}

export interface DailyDataStatus {
  health: DataStatusValue;
  iphone: DataStatusValue;
  android: DataStatusValue;
  mac: DataStatusValue;
  gps_route: DataStatusValue;
}

export interface WeeklyDayRecord {
  date: string;
  sleep: DailySleep;
  activity: DailyActivity;
  motion_minutes: DailyMotionMinutes;
  screen_minutes: DailyScreenMinutes;
  data_status: DailyDataStatus;
}

export interface WeeklyOverviewData {
  meta: {
    sanitized?: boolean;
    date_range: [string, string] | string[];
    note?: string;
  };
  days: WeeklyDayRecord[];
}

export interface AppUsageItem {
  app: string;
  category: string;
  minutes: number;
}

export interface DualFusedData {
  date: string;
  sanitized?: boolean;
  summary: {
    wall_total_minutes: number;
    iphone_minutes: number | null;
    iphone_events: number | null;
    android_minutes: number | null;
    android_events: number | null;
    android_unlocks: number | null;
    steps: number | null;
    active_kcal: number | null;
    sleep_hours: number | null;
    sleep_window: string | null;
    naps_detected: number;
    workouts_count: number;
  };
  iphone_top_apps: AppUsageItem[];
  android_top_apps: AppUsageItem[];
  correlations: {
    late_night_screen_minutes: number | null;
    sedentary_screen_overlap_minutes: number | null;
    avg_hr_during_phone_use: number | null;
    nap_inference: {
      detected: boolean;
      reason: string;
    };
  };
  hourly_screen: {
    iphone: number[];
    android: number[];
  };
}

export interface MacCategoryItem {
  category: string;
  minutes: number;
}

export interface MacAppItem {
  app: string;
  category: string;
  fused_minutes: number;
  kc_minutes: number;
  aw_fill_minutes: number;
  switches: number;
  share_pct: number;
}

export interface MacBrowserSubsceneItem {
  app: string;
  subscene: string;
  minutes: number;
}

export interface MacBrowserTitleItem {
  app: string;
  subscene: string;
  title: string;
  domain: string | null;
  url: string | null;
  profile: string | null;
  span: string;
  minutes: number;
}

export interface MacFusedData {
  date: string;
  sanitized?: boolean;
  summary: {
    fused_minutes: number;
    fused_hours: number;
    kc_minutes: number;
    aw_minutes: number;
    dedup_overlap_minutes: number;
    aw_fill_minutes: number;
    total_switches: number;
    backlit_hours: number;
    history_matched: number;
    history_total: number;
  };
  categories: MacCategoryItem[];
  apps: MacAppItem[];
  browser_subscenes: MacBrowserSubsceneItem[];
  browser_titles: MacBrowserTitleItem[];
  hourly: {
    fused: number[];
    kc: number[];
    aw: number[];
  };
}

export interface RouteStayPoint {
  name: string;
  arrival: string;
  departure: string | null;
  lat: number;
  lon: number;
}

export interface RouteTrackPoint {
  t: string;
  lat: number;
  lon: number;
  alt: number;
  speed: number;
}

export interface RouteSampleData {
  meta: {
    sanitized?: boolean;
    date: string;
    workout_type: string;
    distance_km: number;
    duration_minutes: number;
    active_kcal: number;
    coordinate_note?: string;
  };
  stays: RouteStayPoint[];
  points: RouteTrackPoint[];
}

export type ActiveTabId = 'overview' | 'dual' | 'mac' | 'route';

export interface ActivityDatasetStore {
  weekly: WeeklyOverviewData;
  dualByDate: Record<string, DualFusedData>;
  macByDate: Record<string, MacFusedData>;
  routesByDate: Record<string, RouteSampleData>;
  defaultRouteDate: string;
}
