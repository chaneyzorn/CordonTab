import { ref, onMounted, onUnmounted } from 'vue';
import { liveQuery } from 'dexie';
import type { Mode } from '../db/types';
import { saveMode, deleteMode, setActiveMode } from '../db/modes';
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
    subscription = liveQuery(async () => {
      const [modesList, active] = await Promise.all([
        db.modes.orderBy('order').toArray(),
        db.modes.where('isActive').equals(1).first(),
      ]);
      return { modes: modesList, active };
    }).subscribe({
      next: (data) => {
        modes.value = data.modes;
        activeMode.value = data.active;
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
    await deleteMode(id);
  }

  async function activate(id: string) {
    await setActiveMode(id);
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
