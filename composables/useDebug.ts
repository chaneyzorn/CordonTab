import { ref, onMounted, onUnmounted } from 'vue';
import { sendMessage } from '../utils/messaging';
import type { DebugEvent } from '../db/types';

export interface DebugSession {
  tabId: number;
  windowId: number;
  url: string;
  domain: string;
  startedAt: number;
  flushedAt: number;
  suspendedAt?: number;
  elapsedSeconds: number;
  todaySeconds: number;
  isFocused: boolean;
}

export interface DebugState {
  debugEnabled: boolean;
  trackBackgroundWindows: boolean;
  debugEventsGeneration: number;
  activeSession: DebugSession | null;
  activeSessions: DebugSession[];
  activeSessionCount: number;
  idleState: string;
  focusedWindowId: number | null;
}

export const DEBUG_EVENT_LIMIT_OPTIONS = [100, 300, 500, 1000, 5000];

export function useDebug() {
  const loading = ref(true);
  const state = ref<DebugState | null>(null);
  const events = ref<DebugEvent[]>([]);
  const eventLimit = ref(500);
  const paused = ref(false);
  const error = ref<string | undefined>(undefined);
  let intervalId: ReturnType<typeof setInterval> | null = null;

  let lastId = 0;
  let lastGeneration = 0;

  async function fetchFull(): Promise<void> {
    const newestFirst = await sendMessage<DebugEvent[]>({
      type: 'GET_DEBUG_EVENTS',
      limit: eventLimit.value,
    });
    const ordered = newestFirst.reverse();
    events.value = ordered;
    lastId = ordered.length > 0 ? (ordered[ordered.length - 1].id ?? 0) : 0;
  }

  async function fetchIncremental(): Promise<void> {
    const fresh = await sendMessage<DebugEvent[]>({
      type: 'GET_DEBUG_EVENTS',
      limit: eventLimit.value,
      afterId: lastId,
    });
    if (fresh.length === 0) return;
    lastId = fresh[fresh.length - 1].id ?? lastId;
    const merged = events.value.concat(fresh);
    events.value = merged.length > eventLimit.value ? merged.slice(-eventLimit.value) : merged;
  }

  async function refresh() {
    try {
      error.value = undefined;
      const debugState = await sendMessage<DebugState>({ type: 'GET_DEBUG_STATE' });
      state.value = debugState;

      const generation = debugState.debugEventsGeneration ?? 0;
      if (paused.value) return;
      if (lastId === 0 || generation !== lastGeneration) {
        lastGeneration = generation;
        await fetchFull();
      } else {
        await fetchIncremental();
      }
    } catch (e) {
      error.value = String(e);
    } finally {
      loading.value = false;
    }
  }

  async function setEventLimit(limit: number) {
    eventLimit.value = limit;
    lastId = 0;
    await refresh();
  }

  async function setDebugEnabled(enabled: boolean) {
    await sendMessage({ type: 'SET_DEBUG_ENABLED', enabled });
    await refresh();
  }

  async function clearEvents() {
    await sendMessage({ type: 'CLEAR_DEBUG_EVENTS' });
    lastId = 0;
    await refresh();
  }

  async function togglePause() {
    paused.value = !paused.value;
    if (!paused.value) await refresh();
  }

  onMounted(() => {
    refresh();
    intervalId = setInterval(refresh, 1000);
  });

  onUnmounted(() => {
    if (intervalId) clearInterval(intervalId);
  });

  return {
    loading,
    state,
    events,
    eventLimit,
    paused,
    error,
    refresh,
    setEventLimit,
    setDebugEnabled,
    clearEvents,
    togglePause,
  };
}
