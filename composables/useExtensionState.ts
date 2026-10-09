import { ref, computed, onMounted, onUnmounted } from 'vue';
import type { Mode, DomainStat } from '../db/types';
import type { ExtensionStatus } from '../utils/messaging';
import { sendMessage } from '../utils/messaging';
import { formatDuration } from '../utils/time';

export function useExtensionState() {
  const loading = ref(true);
  const activeMode = ref<Mode | undefined>(undefined);
  const activeDomain = ref<string | undefined>(undefined);
  const activeTabId = ref<number | undefined>(undefined);
  const activeSession = ref<ExtensionStatus['activeSession']>(undefined);
  const activeSessions = ref<ExtensionStatus['activeSessions']>([]);
  const debugEnabled = ref(false);
  const todayStats = ref<DomainStat[]>([]);
  const error = ref<string | undefined>(undefined);

  const topDomains = computed(() => {
    return todayStats.value.slice(0, 5);
  });

  async function refresh() {
    try {
      loading.value = true;
      error.value = undefined;
      const status = await sendMessage<ExtensionStatus>({ type: 'GET_STATUS' });
      activeMode.value = status.activeMode;
      activeDomain.value = status.activeDomain;
      activeTabId.value = status.activeTabId;
      activeSession.value = status.activeSession;
      activeSessions.value = status.activeSessions || [];
      debugEnabled.value = status.debugEnabled;
      todayStats.value = status.todayStats || [];
    } catch (e) {
      error.value = String(e);
    } finally {
      loading.value = false;
    }
  }

  async function switchMode(modeId: string) {
    try {
      const status = await sendMessage<ExtensionStatus>({ type: 'SWITCH_MODE', modeId });
      activeMode.value = status.activeMode;
      todayStats.value = status.todayStats || [];
    } catch (e) {
      error.value = String(e);
    }
  }

  let intervalId: ReturnType<typeof setInterval> | null = null;

  onMounted(() => {
    refresh();
    intervalId = setInterval(refresh, 1000);
  });

  onUnmounted(() => {
    if (intervalId) clearInterval(intervalId);
  });

  return {
    loading,
    activeMode,
    activeDomain,
    activeTabId,
    activeSession,
    activeSessions,
    debugEnabled,
    todayStats,
    topDomains,
    error,
    refresh,
    switchMode,
    formatDuration,
  };
}
