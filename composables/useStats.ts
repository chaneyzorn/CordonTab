import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { liveQuery } from 'dexie';
import type { DomainStat, DailyTotal } from '../db/types';
import { db, getStatsForDateRange, getDailyTotalsForRange } from '../db';
import { sendMessage } from '../utils/messaging';
import { dateString, formatDuration } from '../utils/time';

export type StatsRange = 'today' | 'week' | 'month';

export interface DailyBar {
  date: string;
  totalSeconds: number;
  isToday: boolean;
}

export function useStats() {
  const range = ref<StatsRange>('today');
  const stats = ref<DomainStat[]>([]);
  const dailyTotals = ref<DailyTotal[]>([]);
  const loading = ref(true);

  // Live wall-clock ticker mirrored from the background: base is today's
  // settled seconds, cursor is where the unsettled span started (null = the
  // ticker is paused). Refreshed on every dailyTotals write; a local 1s clock
  // keeps today's bar moving in between.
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

  async function load() {
    loading.value = true;
    const { start, end } = rangeToDates(range.value);
    stats.value = await getStatsForDateRange(start, end);
    dailyTotals.value = await getDailyTotalsForRange(start, end);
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

  const todayLiveSeconds = computed(() => {
    const live = tickerCursor.value ? Math.max(0, Math.floor((now.value - tickerCursor.value) / 1000)) : 0;
    return todayBase.value + live;
  });

  const dailyBars = computed<DailyBar[]>(() => {
    if (range.value === 'today') return [];
    const { start, end } = rangeToDates(range.value);
    const byDate = new Map(dailyTotals.value.map((d) => [d.date, d.totalSeconds]));
    const today = dateString(Date.now());
    const bars: DailyBar[] = [];
    const cursor = new Date(`${start}T00:00:00`);
    while (dateString(cursor.getTime()) <= end) {
      const date = dateString(cursor.getTime());
      bars.push({
        date,
        totalSeconds: date === today ? todayLiveSeconds.value : (byDate.get(date) ?? 0),
        isToday: date === today,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    return bars;
  });

  watch(range, load);
  onMounted(() => {
    load();
    refreshTicker();
    nowTimer = setInterval(() => {
      now.value = Date.now();
    }, 1000);
    // The background settles the ticker into dailyTotals on every session
    // transition and every minute; follow those writes and re-mirror the
    // live cursor at the same time.
    totalsSub = liveQuery(() => db.dailyTotals.toArray()).subscribe({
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
    dailyBars,
    todayLiveSeconds,
    load,
    formatDuration,
  };
}
