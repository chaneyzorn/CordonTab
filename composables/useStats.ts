import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { liveQuery } from 'dexie';
import type { DomainStat, DailyTotal, HourlyTotal } from '../db/types';
import { db, getStatsForDateRange, getDailyTotalsForRange, getHourlyTotalsForDate } from '../db';
import { sendMessage } from '../utils/messaging';
import { dateString, formatDuration } from '../utils/time';

export type StatsRange = 'today' | 'week' | 'month';

export interface ChartBar {
  key: string;
  // Full label for tooltips (e.g. "10-12", "14:00").
  label: string;
  // Compact label for the x axis (e.g. "10-12", "14").
  shortLabel: string;
  totalSeconds: number;
  // The bar representing the current day / hour, which ticks live.
  isCurrent: boolean;
}

export function useStats() {
  const range = ref<StatsRange>('today');
  const stats = ref<DomainStat[]>([]);
  const dailyTotals = ref<DailyTotal[]>([]);
  const hourlyTotals = ref<HourlyTotal[]>([]);
  const loading = ref(true);

  // Live wall-clock ticker mirrored from the background: base is today's
  // settled seconds, cursor is where the unsettled span started (null = the
  // ticker is paused). Refreshed on every totals write; a local 1s clock
  // keeps the current bar moving in between.
  const todayBase = ref(0);
  const tickerCursor = ref<number | null>(null);
  const now = ref(Date.now());
  let nowTimer: ReturnType<typeof setInterval> | undefined;
  let totalsSub: import('dexie').Subscription | undefined;

  const aggregated = computed(() => {
    const map = new Map<string, { domain: string; totalSeconds: number; openCount: number }>();
    for (const s of stats.value) {
      const existing = map.get(s.domain);
      if (existing) {
        existing.totalSeconds += s.totalSeconds;
        existing.openCount += s.openCount;
      } else {
        map.set(s.domain, {
          domain: s.domain,
          totalSeconds: s.totalSeconds,
          openCount: s.openCount,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalSeconds - a.totalSeconds);
  });

  function rangeToDates(r: StatsRange): { start: string; end: string } {
    const now = new Date();
    const end = dateString(now.getTime());
    if (r === 'today') return { start: end, end };

    const d = new Date(now);
    if (r === 'week') d.setDate(d.getDate() - 6);
    if (r === 'month') d.setDate(d.getDate() - 29);
    return { start: dateString(d.getTime()), end };
  }

  // Guards against overlapping loads: a slow earlier load must not overwrite
  // the result of a newer one (range switch racing a liveQuery refresh).
  let loadSeq = 0;

  async function load(showSpinner = false) {
    const seq = ++loadSeq;
    // Only the first load and explicit range switches show the loading
    // placeholder; background-triggered refreshes patch data in place so the
    // ranking list never unmounts (which looked like a flash).
    if (showSpinner) loading.value = true;
    const { start, end } = rangeToDates(range.value);
    const [nextStats, nextDaily, nextHourly] = await Promise.all([
      getStatsForDateRange(start, end),
      getDailyTotalsForRange(start, end),
      getHourlyTotalsForDate(end),
    ]);
    if (seq !== loadSeq) return;
    stats.value = nextStats;
    dailyTotals.value = nextDaily;
    hourlyTotals.value = nextHourly;
    loading.value = false;
  }

  async function refreshTicker() {
    try {
      const status = await sendMessage<{ todayTotalSeconds?: number; dailyTickerCursor?: number | null }>({
        type: 'GET_STATUS',
      });
      const cursor = typeof status.dailyTickerCursor === 'number' ? status.dailyTickerCursor : null;
      const live = cursor ? Math.floor((Date.now() - cursor) / 1000) : 0;
      todayBase.value = Math.max(0, (status.todayTotalSeconds ?? 0) - live);
      tickerCursor.value = cursor;
    } catch {
      // Background unreachable (e.g. the popup is closing); keep last values.
    }
  }

  const liveTickerSeconds = computed(() =>
    tickerCursor.value ? Math.max(0, Math.floor((now.value - tickerCursor.value) / 1000)) : 0,
  );

  const todayLiveSeconds = computed(() => todayBase.value + liveTickerSeconds.value);

  const dailyBars = computed<ChartBar[]>(() => {
    if (range.value === 'today') return [];
    const { start, end } = rangeToDates(range.value);
    const byDate = new Map(dailyTotals.value.map((d) => [d.date, d.totalSeconds]));
    const today = dateString(Date.now());
    const bars: ChartBar[] = [];
    const cursor = new Date(`${start}T00:00:00`);
    while (dateString(cursor.getTime()) <= end) {
      const date = dateString(cursor.getTime());
      bars.push({
        key: date,
        label: date.slice(5),
        shortLabel: date.slice(5),
        totalSeconds: date === today ? todayLiveSeconds.value : (byDate.get(date) ?? 0),
        isCurrent: date === today,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    return bars;
  });

  const hourlyBars = computed<ChartBar[]>(() => {
    if (range.value !== 'today') return [];
    const today = dateString(Date.now());
    const currentHour = new Date().getHours();
    const byHour = new Map(hourlyTotals.value.map((h) => [h.dateHour, h.totalSeconds]));
    const bars: ChartBar[] = [];
    for (let hour = 0; hour < 24; hour++) {
      const hh = String(hour).padStart(2, '0');
      const key = `${today} ${hh}`;
      bars.push({
        key,
        label: `${hh}:00`,
        shortLabel: hh,
        totalSeconds: (byHour.get(key) ?? 0) + (hour === currentHour ? liveTickerSeconds.value : 0),
        isCurrent: hour === currentHour,
      });
    }
    return bars;
  });

  const chartBars = computed<ChartBar[]>(() => (range.value === 'today' ? hourlyBars.value : dailyBars.value));

  watch(range, () => load(true));
  onMounted(() => {
    load();
    refreshTicker();
    nowTimer = setInterval(() => {
      now.value = Date.now();
    }, 1000);
    // The background settles the ticker into dailyTotals/hourlyTotals on
    // every session transition and every minute; follow those writes and
    // re-mirror the live cursor at the same time.
    totalsSub = liveQuery(() => Promise.all([db.dailyTotals.toArray(), db.hourlyTotals.toArray()])).subscribe({
      next: () => {
        load();
        refreshTicker();
      },
    });
  });
  onUnmounted(() => {
    if (nowTimer) clearInterval(nowTimer);
    totalsSub?.unsubscribe();
  });

  return {
    range,
    loading,
    aggregated,
    chartBars,
    todayLiveSeconds,
    load,
    formatDuration,
  };
}
