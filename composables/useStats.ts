import { ref, computed, onMounted, watch } from 'vue';
import type { DomainStat } from '../db/types';
import { getStatsForDateRange } from '../db/stats';
import { dateString, formatDuration } from '../utils/time';

export type StatsRange = 'today' | 'week' | 'month';

export function useStats() {
  const range = ref<StatsRange>('today');
  const stats = ref<DomainStat[]>([]);
  const loading = ref(true);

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
    loading.value = false;
  }

  watch(range, load);
  onMounted(load);

  return {
    range,
    loading,
    aggregated,
    load,
    formatDuration,
  };
}
