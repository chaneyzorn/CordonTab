<template>
  <div class="min-h-screen bg-gray-50 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
    <div class="mx-auto max-w-5xl overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm">
      <header class="border-b border-gray-100 bg-white px-6 py-5 sm:px-8">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 text-brand-600 shadow-sm">
              <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 3" stroke-linecap="round" />
              </svg>
            </div>
            <div>
              <h1 class="text-xl font-semibold text-gray-900">
                {{ t('optionsTitle') }}
              </h1>
              <p class="text-xs text-gray-500">CordonTab</p>
            </div>
          </div>

          <nav class="inline-flex self-start rounded-full border border-gray-200 bg-gray-100 px-1 py-1 sm:self-auto">
            <button
              v-for="tab in tabs"
              :key="tab.id"
              class="rounded-full px-4 py-2 text-sm font-medium transition-all duration-200"
              :class="
                activeTab === tab.id
                  ? 'border border-brand-200 bg-white text-brand-800 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              "
              @click="activeTab = tab.id"
            >
              {{ tab.label }}
            </button>
          </nav>
        </div>
      </header>

      <main class="px-6 py-8 sm:px-8">
        <!-- Stats -->
        <section v-if="activeTab === 'stats'" class="animate-fade-in">
          <div class="mb-6 flex items-center justify-between">
            <h2 class="text-lg font-semibold text-gray-900">{{ t('sectionStats') }}</h2>
          </div>
          <StatsPanel
            v-model:range="stats.range.value"
            :loading="stats.loading.value"
            :stats="stats.aggregated.value"
            :format-duration="stats.formatDuration"
          />
        </section>

        <!-- Rules -->
        <section v-if="activeTab === 'rules'" class="animate-fade-in">
          <div class="mb-6 flex items-center justify-between">
            <h2 class="text-lg font-semibold text-gray-900">{{ t('sectionRules') }}</h2>
            <button
              class="inline-flex items-center gap-1.5 rounded-full bg-brand-400 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-brand-400/20 transition-all duration-200 hover:bg-brand-500 hover:shadow-md hover:shadow-brand-500/25"
              @click="startAddRule"
            >
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              {{ t('addRule') }}
            </button>
          </div>

          <RuleForm v-if="isAddingRule" inline class="mb-3" @save="saveRule" @cancel="cancelRuleEdit" />

          <div v-if="rules.loading.value" class="py-10 text-center text-sm text-gray-400">
            {{ t('loading') }}
          </div>
          <div v-else class="grid gap-3">
            <div
              v-for="rule in rules.rules.value"
              :key="rule.id"
              :class="
                editingRule?.id === rule.id
                  ? ''
                  : 'group rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition-all duration-200 hover:border-brand-100 hover:shadow-md'
              "
            >
              <RuleForm
                v-if="editingRule?.id === rule.id"
                inline
                :rule="rule"
                @save="saveRule"
                @cancel="cancelRuleEdit"
              />
              <template v-else>
                <div class="flex items-start justify-between gap-4">
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-2">
                      <div class="h-2 w-2 rounded-full" :class="rule.enabled ? 'bg-brand-400' : 'bg-gray-300'" />
                      <div class="truncate text-sm font-semibold text-gray-900">
                        {{ displayName(rule.name) }}
                      </div>
                      <span
                        class="rounded-full border px-2 py-0.5 text-xs font-medium"
                        :class="
                          rule.enabled
                            ? 'border-brand-200 bg-brand-50 text-brand-800'
                            : 'border-gray-200 bg-gray-50 text-gray-500'
                        "
                      >
                        {{ rule.enabled ? t('ruleEnabled') : t('ruleDisabled') }}
                      </span>
                    </div>
                    <div class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-500">
                      <code
                        class="max-w-[280px] truncate rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 font-mono text-[11px] text-gray-700"
                        >{{ rule.pattern }}</code
                      >
                      <span class="h-1 w-1 rounded-full bg-gray-300" />
                      <span>{{ t('ruleAction') }}: {{ actionLabel(rule.action) }}</span>
                      <span class="h-1 w-1 rounded-full bg-gray-300" />
                      <span>{{ t('matchType') }}: {{ matchTypeLabel(rule.matchType) }}</span>
                      <span class="h-1 w-1 rounded-full bg-gray-300" />
                      <span>
                        {{ t('ruleLimitShort') }}:
                        <span :class="rule.dailyLimitSeconds ? 'font-medium text-amber-700' : ''">{{
                          rule.dailyLimitSeconds ? formatDuration(rule.dailyLimitSeconds) : t('limitAlwaysBlock')
                        }}</span>
                      </span>
                    </div>
                  </div>
                  <div class="flex shrink-0 items-center gap-2">
                    <button
                      class="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:shadow"
                      @click="startEditRule(rule)"
                    >
                      {{ t('edit') }}
                    </button>
                    <button
                      class="rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 shadow-sm transition-all duration-200 hover:bg-red-50 hover:shadow"
                      @click="confirmDeleteRule(rule.id)"
                    >
                      {{ t('delete') }}
                    </button>
                  </div>
                </div>
                <div
                  v-if="getRuleModes(rule.id).length"
                  class="mt-3 flex flex-wrap items-center gap-1.5 border-t border-gray-100 pt-3"
                >
                  <span class="text-xs text-gray-400">{{ t('usedInModes') }}:</span>
                  <span
                    v-for="mode in getRuleModes(rule.id)"
                    :key="mode.id"
                    class="rounded-full border border-brand-200 bg-white px-2 py-0.5 text-xs font-medium text-brand-800"
                  >
                    {{ displayName(mode.name) }}
                  </span>
                </div>
                <div v-else class="mt-3 text-xs text-gray-400">
                  {{ t('notInAnyMode') }}
                </div>
              </template>
            </div>
          </div>
        </section>

        <!-- Modes -->
        <section v-if="activeTab === 'modes'" class="animate-fade-in">
          <div class="mb-6 flex items-center justify-between">
            <h2 class="text-lg font-semibold text-gray-900">{{ t('sectionModes') }}</h2>
            <button
              class="inline-flex items-center gap-1.5 rounded-full bg-brand-400 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-brand-400/20 transition-all duration-200 hover:bg-brand-500 hover:shadow-md hover:shadow-brand-500/25"
              @click="startAddMode"
            >
              <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
              </svg>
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

          <div v-if="modes.loading.value" class="py-10 text-center text-sm text-gray-400">
            {{ t('loading') }}
          </div>
          <div v-else class="grid gap-3">
            <div
              v-for="mode in modes.modes.value"
              :key="mode.id"
              class="rounded-2xl border bg-white p-5 shadow-sm transition-all duration-200"
              :class="
                modes.activeMode.value?.id === mode.id
                  ? 'border-brand-200 bg-brand-50/30 ring-1 ring-brand-100'
                  : 'border-gray-100 hover:border-brand-100 hover:shadow-md'
              "
            >
              <div class="flex items-start justify-between gap-4">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <div class="truncate text-sm font-semibold text-gray-900">
                      {{ displayName(mode.name) }}
                    </div>
                    <span
                      v-if="modes.activeMode.value?.id === mode.id"
                      class="shrink-0 rounded-full border border-brand-200 bg-white px-2 py-0.5 text-xs font-medium text-brand-800"
                    >
                      {{ t('active') }}
                    </span>
                  </div>
                  <div v-if="mode.description" class="mt-0.5 truncate text-xs text-gray-500">
                    {{ displayName(mode.description) }}
                  </div>
                  <div class="mt-2 flex flex-wrap items-center gap-1.5">
                    <span
                      v-for="rule in getModeRules(mode.ruleIds)"
                      :key="rule.id"
                      class="rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[10px] font-medium text-gray-600"
                    >
                      {{ displayName(rule.name) }}
                    </span>
                    <span v-if="!mode.ruleIds.length" class="text-xs text-gray-400">{{ t('noRules') }}</span>
                  </div>
                </div>
                <div class="flex shrink-0 items-center gap-2">
                  <button
                    v-if="modes.activeMode.value?.id !== mode.id"
                    class="rounded-full bg-brand-400 px-3 py-1.5 text-xs font-medium text-white shadow-sm shadow-brand-400/20 transition-all hover:bg-brand-500 hover:shadow-md"
                    @click="modes.activate(mode.id)"
                  >
                    {{ t('activate') }}
                  </button>
                  <button
                    class="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:shadow"
                    @click="editingMode = mode"
                  >
                    {{ t('edit') }}
                  </button>
                  <button
                    v-if="mode.type === 'custom'"
                    class="rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 shadow-sm transition-all duration-200 hover:bg-red-50 hover:shadow"
                    @click="confirmDeleteMode(mode.id)"
                  >
                    {{ t('delete') }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Settings -->
        <section v-if="activeTab === 'settings'" class="animate-fade-in">
          <h2 class="mb-6 text-lg font-semibold text-gray-900">
            {{ t('sectionSettings') }}
          </h2>
          <div class="mb-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <div class="flex items-center justify-between">
              <div>
                <h3 class="text-sm font-semibold text-gray-900">
                  {{ t('trackBackgroundWindowsTitle') }}
                </h3>
                <p class="mt-1 text-xs text-gray-500">
                  {{ t('trackBackgroundWindowsDescription') }}
                </p>
              </div>
              <button
                class="relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200"
                :class="settings.trackBackgroundWindows.value ? 'bg-brand-400' : 'bg-gray-200'"
                :disabled="settings.loading.value"
                @click="settings.setTrackBackgroundWindows(!settings.trackBackgroundWindows.value)"
              >
                <span
                  class="inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200"
                  :class="settings.trackBackgroundWindows.value ? 'translate-x-6' : 'translate-x-1'"
                />
              </button>
            </div>
          </div>
          <div class="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
            <p class="mb-5 text-sm leading-relaxed text-gray-600">
              {{ t('settingsDescription') }}
            </p>
            <div class="flex gap-3">
              <button
                class="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:shadow"
                @click="exportData"
              >
                <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                  />
                </svg>
                {{ t('exportData') }}
              </button>
              <button
                class="inline-flex items-center gap-1.5 rounded-full bg-red-500 px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-red-500/20 transition-all duration-200 hover:bg-red-600 hover:shadow-md hover:shadow-red-500/25"
                @click="clearData"
              >
                <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
                {{ t('clearData') }}
              </button>
            </div>
          </div>
        </section>

        <!-- Debug -->
        <section v-if="activeTab === 'debug'" class="animate-fade-in">
          <div class="mb-6 flex items-center justify-between">
            <h2 class="text-lg font-semibold text-gray-900">{{ t('sectionDebug') }}</h2>
          </div>
          <DebugPanel />
        </section>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRules } from '../../composables/useRules';
import { useModes } from '../../composables/useModes';
import { useStats } from '../../composables/useStats';
import { useSettings } from '../../composables/useSettings';
import RuleForm from '../../components/RuleForm.vue';
import ModeForm from '../../components/ModeForm.vue';
import StatsPanel from '../../components/StatsPanel.vue';
import DebugPanel from '../../components/DebugPanel.vue';
import type { Rule, Mode } from '../../db/types';
import { formatDuration } from '../../utils/time';
import { displayName } from '../../utils/i18n';
import { db } from '../../db/dexie';

const rules = useRules();
const modes = useModes();
const stats = useStats();
const settings = useSettings();

const activeTab = ref(getInitialTabFromHash());

function getInitialTabFromHash(): string {
  if (typeof window === 'undefined') return 'stats';
  const hash = window.location.hash.replace('#', '');
  const validTabs = ['stats', 'rules', 'modes', 'settings', 'debug'];
  return validTabs.includes(hash) ? hash : 'stats';
}
const editingRule = ref<Rule | undefined>(undefined);
const isAddingRule = ref(false);
const editingMode = ref<Mode | undefined>(undefined);

const tabs = computed(() => [
  { id: 'stats', label: t('tabStats') },
  { id: 'rules', label: t('tabRules') },
  { id: 'modes', label: t('tabModes') },
  { id: 'settings', label: t('tabSettings') },
  { id: 'debug', label: t('tabDebug') },
]);

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}

function matchTypeLabel(type: string): string {
  const map: Record<string, string> = {
    domain: 'matchDomain',
    glob: 'matchGlob',
    regex: 'matchRegex',
  };
  return t(map[type] || 'matchDomain');
}

function actionLabel(action: string): string {
  const map: Record<string, string> = {
    warn: 'actionWarn',
    delay: 'actionDelay',
    overlay: 'actionOverlay',
    block: 'actionBlock',
    redirect: 'actionRedirect',
  };
  return t(map[action] || 'actionOverlay');
}

function startAddRule() {
  editingRule.value = undefined;
  isAddingRule.value = true;
}

function startEditRule(rule: Rule) {
  isAddingRule.value = false;
  editingRule.value = rule;
}

function cancelRuleEdit() {
  editingRule.value = undefined;
  isAddingRule.value = false;
}

function saveRule(rule: Rule) {
  rules.save(rule).then(() => {
    editingRule.value = undefined;
    isAddingRule.value = false;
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
    };
  }, 0);
}

function saveMode(mode: Mode) {
  modes.save(mode).then(() => {
    editingMode.value = undefined;
  });
}

function getRuleModes(ruleId: string): Mode[] {
  return modes.modes.value.filter((m) => m.ruleIds.includes(ruleId));
}

function getModeRules(ruleIds: string[]): Rule[] {
  return ruleIds.map((id) => rules.rules.value.find((r) => r.id === id)).filter(Boolean) as Rule[];
}

function confirmDeleteRule(ruleId: string) {
  if (confirm(t('confirmDeleteRule'))) {
    rules.remove(ruleId);
  }
}

function confirmDeleteMode(modeId: string) {
  if (confirm(t('confirmDeleteMode'))) {
    modes.remove(modeId);
  }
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

<style>
@keyframes fade-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
.animate-fade-in {
  animation: fade-in 0.2s ease-out;
}
</style>
