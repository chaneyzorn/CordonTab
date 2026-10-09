import { ref, onMounted, onUnmounted } from 'vue';
import { liveQuery } from 'dexie';
import type { Rule } from '../db/types';
import { saveRule, deleteRule } from '../db/rules';
import { db } from '../db/dexie';

export function useRules() {
  const rules = ref<Rule[]>([]);
  const loading = ref(true);
  let subscription: import('dexie').Subscription | null = null;

  async function load() {
    loading.value = true;
    subscription?.unsubscribe();
    subscription = liveQuery(() => db.rules.toArray()).subscribe({
      next: (data) => {
        rules.value = data;
        loading.value = false;
      },
      error: (err) => {
        console.error('useRules liveQuery error', err);
        loading.value = false;
      },
    });
  }

  async function save(rule: Rule) {
    await saveRule(rule);
  }

  async function remove(id: string) {
    await deleteRule(id);
  }

  onMounted(load);
  onUnmounted(() => subscription?.unsubscribe());

  return {
    rules,
    loading,
    load,
    save,
    remove,
  };
}
