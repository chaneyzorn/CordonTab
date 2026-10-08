<template>
  <div class="min-h-screen bg-gray-50">
    <header class="border-b border-gray-200 bg-white">
      <div class="mx-auto max-w-5xl px-6 py-4">
        <h1 class="text-2xl font-bold text-indigo-600">{{ t('optionsTitle') }}</h1>
      </div>
    </header>

    <main class="mx-auto max-w-5xl px-6 py-6">
      <nav class="mb-6 flex gap-1 rounded-lg bg-white p-1 shadow-sm">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          class="rounded-md px-4 py-2 text-sm font-medium transition"
          :class="activeTab === tab.id ? 'bg-indigo-600 text-white' : 'text-gray-600 hover:bg-gray-100'"
          @click="activeTab = tab.id"
        >
          {{ tab.label }}
        </button>
      </nav>

      <!-- Stats -->
      <section v-if="activeTab === 'stats'">
        <h2 class="mb-4 text-lg font-semibold text-gray-800">{{ t('sectionStats') }}</h2>
        <StatsPanel
          v-model:range="stats.range.value"
          :loading="stats.loading.value"
          :stats="stats.aggregated.value"
          :format-duration="stats.formatDuration"
        />
      </section>

      <!-- Rules -->
      <section v-if="activeTab === 'rules'">
        <div class="mb-4 flex items-center justify-between">
          <h2 class="text-lg font-semibold text-gray-800">{{ t('sectionRules') }}</h2>
          <button
            class="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
            @click="startAddRule"
          >
            {{ t('addRule') }}
          </button>
        </div>

        <RuleForm
          v-if="editingRule"
          :rule="editingRule"
          class="mb-6"
          @save="saveRule"
          @cancel="editingRule = undefined"
        />

        <div v-if="rules.loading.value" class="text-sm text-gray-500">{{ t('loading') }}</div>
        <div v-else class="space-y-3">
          <div
            v-for="rule in rules.rules.value"
            :key="rule.id"
            class="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-4"
          >
            <div>
              <div class="font-medium text-gray-900">{{ rule.name }}</div>
              <div class="text-sm text-gray-500">
                {{ rule.matchType }}: {{ rule.pattern }}
                <span v-if="rule.dailyLimitSeconds">• {{ formatDuration(rule.dailyLimitSeconds) }}</span>
              </div>
            </div>
            <div class="flex gap-2">
              <button
                class="rounded-md bg-gray-100 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-200"
                @click="editingRule = rule"
              >
                {{ t('edit') }}
              </button>
              <button
                class="rounded-md bg-red-50 px-3 py-1.5 text-sm text-red-600 hover:bg-red-100"
                @click="rules.remove(rule.id)"
              >
                {{ t('delete') }}
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Modes -->
      <section v-if="activeTab === 'modes'">
        <div class="mb-4 flex items-center justify-between">
          <h2 class="text-lg font-semibold text-gray-800">{{ t('sectionModes') }}</h2>
          <button
            class="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
            @click="startAddMode"
          >
            {{ t('addMode') }}
          </button>
        </div>

        <ModeForm
          v-if="editingMode"
          :mode="editingMode"
          :rules="rules.rules.value"
          class="mb-6"
          @save="saveMode"
          @cancel="editingMode = undefined"
        />

        <div v-if="modes.loading.value" class="text-sm text-gray-500">{{ t('loading') }}</div>
        <div v-else class="grid gap-4 md:grid-cols-2">
          <div
            v-for="mode in modes.modes.value"
            :key="mode.id"
            class="rounded-lg border border-gray-200 bg-white p-4"
            :class="modes.activeMode.value?.id === mode.id ? 'ring-2 ring-indigo-500' : ''"
          >
            <div class="mb-2 flex items-start justify-between">
              <div>
                <div class="font-medium text-gray-900">{{ mode.name }}</div>
                <div class="text-sm text-gray-500">{{ mode.description || '' }}</div>
              </div>
              <span
                v-if="modes.activeMode.value?.id === mode.id"
                class="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700"
              >
                {{ t('active') }}
              </span>
            </div>
            <div class="mb-3 text-xs text-gray-400">{{ mode.ruleIds.length }} rules</div>
            <div class="flex gap-2">
              <button
                v-if="modes.activeMode.value?.id !== mode.id"
                class="rounded-md bg-indigo-600 px-3 py-1.5 text-sm text-white hover:bg-indigo-700"
                @click="modes.activate(mode.id)"
              >
                {{ t('activate') }}
              </button>
              <button
                v-if="mode.type === 'custom'"
                class="rounded-md bg-gray-100 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-200"
                @click="editingMode = mode"
              >
                {{ t('edit') }}
              </button>
              <button
                v-if="mode.type === 'custom'"
                class="rounded-md bg-red-50 px-3 py-1.5 text-sm text-red-600 hover:bg-red-100"
                @click="modes.remove(mode.id)"
              >
                {{ t('delete') }}
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Settings -->
      <section v-if="activeTab === 'settings'">
        <h2 class="mb-4 text-lg font-semibold text-gray-800">{{ t('sectionSettings') }}</h2>
        <div class="rounded-lg border border-gray-200 bg-white p-4">
          <p class="mb-4 text-sm text-gray-600">{{ t('settingsDescription') }}</p>
          <div class="flex gap-2">
            <button
              class="rounded-md bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
              @click="exportData"
            >
              {{ t('exportData') }}
            </button>
            <button
              class="rounded-md bg-red-50 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-100"
              @click="clearData"
            >
              {{ t('clearData') }}
            </button>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRules } from '../../composables/useRules';
import { useModes } from '../../composables/useModes';
import { useStats } from '../../composables/useStats';
import RuleForm from '../../components/RuleForm.vue';
import ModeForm from '../../components/ModeForm.vue';
import StatsPanel from '../../components/StatsPanel.vue';
import type { Rule, Mode } from '../../db/types';
import { formatDuration } from '../../utils/time';
import { db } from '../../db/dexie';

const rules = useRules();
const modes = useModes();
const stats = useStats();

const activeTab = ref('stats');
const editingRule = ref<Rule | undefined>(undefined);
const editingMode = ref<Mode | undefined>(undefined);

const tabs = computed(() => [
  { id: 'stats', label: t('tabStats') },
  { id: 'rules', label: t('tabRules') },
  { id: 'modes', label: t('tabModes') },
  { id: 'settings', label: t('tabSettings') },
]);

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}

function startAddRule() {
  editingRule.value = undefined;
  // Force re-render by toggling
  setTimeout(() => {
    editingRule.value = {
      id: crypto.randomUUID(),
      name: '',
      enabled: true,
      matchType: 'domain',
      pattern: '',
      action: 'block',
    };
  }, 0);
}

function saveRule(rule: Rule) {
  rules.save(rule).then(() => {
    editingRule.value = undefined;
  });
}

function startAddMode() {
  editingMode.value = undefined;
  setTimeout(() => {
    editingMode.value = {
      id: crypto.randomUUID(),
      name: '',
      description: '',
      type: 'custom',
      ruleIds: [],
      order: 100,
      isActive: false,
    };
  }, 0);
}

function saveMode(mode: Mode) {
  modes.save(mode).then(() => {
    editingMode.value = undefined;
  });
}

async function exportData() {
  const data = {
    rules: await db.rules.toArray(),
    modes: await db.modes.toArray(),
    stats: await db.stats.toArray(),
    events: await db.events.toArray(),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cordontab-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

async function clearData() {
  if (!confirm(t('confirmClearData'))) return;
  await db.delete();
  location.reload();
}
</script>
