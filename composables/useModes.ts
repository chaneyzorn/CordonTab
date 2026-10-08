import { ref, onMounted } from 'vue';
import type { Mode } from '../db/types';
import {
  getAllModes,
  getActiveMode,
  saveMode,
  deleteMode,
  setActiveMode,
} from '../db/modes';
import { sendMessage } from '../utils/messaging';
import type { ExtensionStatus } from '../utils/messaging';

export function useModes() {
  const modes = ref<Mode[]>([]);
  const activeMode = ref<Mode | undefined>(undefined);
  const loading = ref(true);

  async function load() {
    loading.value = true;
    [modes.value, activeMode.value] = await Promise.all([
      getAllModes(),
      getActiveMode(),
    ]);
    loading.value = false;
  }

  async function save(mode: Mode) {
    await saveMode(mode);
    await load();
  }

  async function remove(id: string) {
    await deleteMode(id);
    await load();
  }

  async function activate(id: string) {
    await setActiveMode(id);
    await sendMessage<ExtensionStatus>({ type: 'SWITCH_MODE', modeId: id });
    await load();
  }

  onMounted(load);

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
