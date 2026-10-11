import { ref, computed, onMounted } from 'vue';
import type { Mode, DomainStat } from '../db/types';
import type { ExtensionStatus, CurrentSiteStatus } from '../utils/messaging';
import { sendMessage } from '../utils/messaging';
import { formatDuration, formatCountdown } from '../utils/time';

export function useExtensionState() {
  const loading = ref(true);
  const activeMode = ref<Mode | undefined>(undefined);
  const activeDomain = ref<string | undefined>(undefined);
  const activeTabId = ref<number | undefined>(undefined);
  const currentSite = ref<CurrentSiteStatus | undefined>(undefined);
  const activeSession = ref<ExtensionStatus['activeSession']>(undefined);
  const activeSessions = ref<ExtensionStatus['activeSessions']>([]);
  const debugEnabled = ref(false);
  const todayStats = ref<DomainStat[]>([]);
  const error = ref<string | undefined>(undefined);
  // The loading placeholder is only shown for the very first fetch; later
  // refreshes swap data in place so the popup doesn't flash or collapse.
  const initialized = ref(false);

  const topDomains = computed(() => {
    return todayStats.value.slice(0, 5);
  });

  async function refresh() {
    try {
      if (!initialized.value) loading.value = true;
      error.value = undefined;
      const status = await sendMessage<ExtensionStatus>({ type: 'GET_STATUS' });
      activeMode.value = status.activeMode;
      activeDomain.value = status.activeDomain;
      activeTabId.value = status.activeTabId;
      currentSite.value = status.currentSite;
      activeSession.value = status.activeSession;
      activeSessions.value = status.activeSessions || [];
      debugEnabled.value = status.debugEnabled;
      todayStats.value = status.todayStats || [];
    } catch (e) {
      error.value = String(e);
    } finally {
      loading.value = false;
      initialized.value = true;
    }
  }

  async function switchMode(modeId: string) {
    try {
      const status = await sendMessage<ExtensionStatus>({ type: 'SWITCH_MODE', modeId });
      activeMode.value = status.activeMode;
      currentSite.value = status.currentSite;
      todayStats.value = status.todayStats || [];
    } catch (e) {
      error.value = String(e);
    }
  }

  async function quickBlockDomain(domain: string) {
    try {
      await sendMessage({ type: 'QUICK_BLOCK_DOMAIN', domain });
      await refresh();
    } catch (e) {
      error.value = String(e);
    }
  }

  async function quickAllowDomain(domain: string) {
    try {
      await sendMessage({ type: 'QUICK_ALLOW_DOMAIN', domain });
      await refresh();
    } catch (e) {
      error.value = String(e);
    }
  }

  async function quickRemoveAllowDomain(domain: string) {
    try {
      await sendMessage({ type: 'QUICK_REMOVE_ALLOW_DOMAIN', domain });
      await refresh();
    } catch (e) {
      error.value = String(e);
    }
  }

  async function quickOverrideDomain(domain: string, seconds: number) {
    try {
      await sendMessage({ type: 'QUICK_OVERRIDE_DOMAIN', domain, seconds });
      await refresh();
    } catch (e) {
      error.value = String(e);
    }
  }

  async function quickRemoveDomainFromMode(domain: string) {
    try {
      await sendMessage({ type: 'QUICK_REMOVE_DOMAIN_FROM_MODE', domain });
      await refresh();
    } catch (e) {
      error.value = String(e);
    }
  }

  async function quickCancelOverride(domain: string) {
    try {
      await sendMessage({ type: 'CANCEL_OVERRIDE', domain });
      await refresh();
    } catch (e) {
      error.value = String(e);
    }
  }

  onMounted(() => {
    refresh();
  });

  return {
    loading,
    activeMode,
    activeDomain,
    activeTabId,
    currentSite,
    activeSession,
    activeSessions,
    debugEnabled,
    todayStats,
    topDomains,
    error,
    refresh,
    switchMode,
    quickBlockDomain,
    quickAllowDomain,
    quickRemoveAllowDomain,
    quickOverrideDomain,
    quickRemoveDomainFromMode,
    quickCancelOverride,
    formatDuration,
    formatCountdown,
  };
}
