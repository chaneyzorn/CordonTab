import { ref, onMounted } from 'vue';
import { sendMessage } from '../utils/messaging';

export interface AppSettings {
  trackBackgroundWindows: boolean;
}

export function useSettings() {
  const loading = ref(true);
  const trackBackgroundWindows = ref(false);
  const error = ref<string | undefined>(undefined);

  async function refresh() {
    try {
      error.value = undefined;
      const status = await sendMessage<{
        trackBackgroundWindows: boolean;
        debugEnabled: boolean;
      }>({ type: 'GET_STATUS' });
      trackBackgroundWindows.value = status.trackBackgroundWindows;
    } catch (e) {
      error.value = String(e);
    } finally {
      loading.value = false;
    }
  }

  async function setTrackBackgroundWindows(enabled: boolean) {
    await sendMessage({ type: 'SET_TRACK_BACKGROUND_WINDOWS', enabled });
    trackBackgroundWindows.value = enabled;
  }

  onMounted(() => {
    refresh();
  });

  return {
    loading,
    trackBackgroundWindows,
    error,
    refresh,
    setTrackBackgroundWindows,
  };
}
