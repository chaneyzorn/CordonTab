import { ref, onMounted, onUnmounted } from 'vue';
import { sendMessage } from '../utils/messaging';
import type { DebugEvent } from '../db/types';

export interface DebugState {
  debugEnabled: boolean;
  trackBackgroundWindows: boolean;
  activeSession: {
    tabId: number;
    windowId: number;
    url: string;
    domain: string;
    startedAt: number;
    elapsedSeconds: number;
    todaySeconds: number;
  } | null;
  activeSessionCount: number;
  idleState: string;
  focusedWindowId: number | null;
}

export function useDebug() {
  const loading = ref(true);
  const state = ref<DebugState | null>(null);
  const events = ref<DebugEvent[]>([]);
  const error = ref<string | undefined>(undefined);
  let intervalId: ReturnType<typeof setInterval> | null = null;

  async function refresh() {
    try {
      error.value = undefined;
      const [debugState, debugEvents] = await Promise.all([
        sendMessage<DebugState>({ type: 'GET_DEBUG_STATE' }),
        sendMessage<DebugEvent[]>({ type: 'GET_DEBUG_EVENTS', limit: 100 }),
      ]);
      state.value = debugState;
      events.value = debugEvents.reverse();
    } catch (e) {
      error.value = String(e);
    } finally {
      loading.value = false;
    }
  }

  async function setDebugEnabled(enabled: boolean) {
    await sendMessage({ type: 'SET_DEBUG_ENABLED', enabled });
    await refresh();
  }

  async function setTrackBackgroundWindows(enabled: boolean) {
    await sendMessage({ type: 'SET_TRACK_BACKGROUND_WINDOWS', enabled });
    await refresh();
  }

  async function clearEvents() {
    await sendMessage({ type: 'CLEAR_DEBUG_EVENTS' });
    await refresh();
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
    error,
    refresh,
    setDebugEnabled,
    setTrackBackgroundWindows,
    clearEvents,
  };
}
