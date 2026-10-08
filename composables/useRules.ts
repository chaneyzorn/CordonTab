import { ref, onMounted } from 'vue';
import type { Rule } from '../db/types';
import {
  getAllRules,
  saveRule,
  deleteRule,
} from '../db/rules';

export function useRules() {
  const rules = ref<Rule[]>([]);
  const loading = ref(true);

  async function load() {
    loading.value = true;
    rules.value = await getAllRules();
    loading.value = false;
  }

  async function save(rule: Rule) {
    await saveRule(rule);
    await load();
  }

  async function remove(id: string) {
    await deleteRule(id);
    await load();
  }

  onMounted(load);

  return {
    rules,
    loading,
    load,
    save,
    remove,
  };
}
