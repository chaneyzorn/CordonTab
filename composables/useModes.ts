import { ref, onMounted, onUnmounted } from 'vue';
import { liveQuery } from 'dexie';
import type { Mode } from '../db/types';
import { saveMode, deleteMode } from '../db/modes';
import { PRESET_MODES } from '../utils/constants';
import { sendMessage } from '../utils/messaging';
import type { ExtensionStatus } from '../utils/messaging';
import { db } from '../db/dexie';

export function useModes() {
  const modes = ref<Mode[]>([]);
  const activeMode = ref<Mode | undefined>(undefined);
  const loading = ref(true);
  let subscription: import('dexie').Subscription | null = null;

  async function load() {
    loading.value = true;
    subscription?.unsubscribe();
    // settings.activeModeId is the single source of truth for the active mode
    subscription = liveQuery(async () => {
      const [modesList, settings] = await Promise.all([
        db.modes.orderBy('order').toArray(),
        db.settings.get('global'),
      ]);
      return { modes: modesList, activeId: settings?.activeModeId };
    }).subscribe({
      next: (data) => {
        modes.value = data.modes;
        activeMode.value = data.modes.find((m) => m.id === data.activeId);
        loading.value = false;
      },
      error: (err) => {
        console.error('useModes liveQuery error', err);
        loading.value = false;
      },
    });
  }

  async function save(mode: Mode) {
    await saveMode(mode);
  }

  async function remove(id: string) {
    if (PRESET_MODES.some((m) => m.id === id)) return;
    await deleteMode(id);
  }

  async function activate(id: string) {
    await sendMessage<ExtensionStatus>({ type: 'SWITCH_MODE', modeId: id });
  }

  onMounted(load);
  onUnmounted(() => subscription?.unsubscribe());

  return {
    modes,
    activeMode,
    loading,
    load,
    save,
    remove,
    activate,
  };
}
