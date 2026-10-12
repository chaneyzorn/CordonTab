<template>
  <div class="animate-fade-in space-y-6">
    <!-- Enable switch -->
    <div class="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-sm font-semibold text-gray-900">{{ t('debugEnableTitle') }}</h3>
          <p class="mt-1 text-xs text-gray-500">{{ t('debugEnableDescription') }}</p>
        </div>
        <button
          class="relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200"
          :class="debug.state.value?.debugEnabled ? 'bg-brand-400' : 'bg-gray-200'"
          @click="toggleDebug"
        >
          <span
            class="inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200"
            :class="debug.state.value?.debugEnabled ? 'translate-x-6' : 'translate-x-1'"
          />
        </button>
      </div>
    </div>

    <!-- Popup debug tab switch -->
    <div class="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-sm font-semibold text-gray-900">{{ t('popupDebugTabTitle') }}</h3>
          <p class="mt-1 text-xs text-gray-500">{{ t('popupDebugTabDescription') }}</p>
        </div>
        <button
          class="relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200"
          :class="popupDebugTab ? 'bg-brand-400' : 'bg-gray-200'"
          @click="togglePopupDebugTab"
        >
          <span
            class="inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200"
            :class="popupDebugTab ? 'translate-x-6' : 'translate-x-1'"
          />
        </button>
      </div>
    </div>

    <!-- Current state -->
    <div class="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div class="mb-4 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <h3 class="text-sm font-semibold text-gray-900">
            {{ t('debugCurrentState') }}
          </h3>
          <span class="relative flex h-2 w-2">
            <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-75" />
            <span class="relative inline-flex h-2 w-2 rounded-full bg-brand-500" />
          </span>
        </div>
        <div class="flex items-center gap-3 text-xs">
          <span
            class="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-2 py-1 font-medium text-gray-800"
            :title="t('debugSystemStateHint')"
          >
            <span class="h-1.5 w-1.5 rounded-full" :class="idleStateDotClass" />
            {{ idleStateText }}
          </span>
          <span class="text-gray-400">
            {{ debug.state.value?.activeSessionCount || 0 }} session{{
              debug.state.value?.activeSessionCount === 1 ? '' : 's'
            }}
          </span>
        </div>
      </div>
      <div v-if="debug.loading.value" class="text-sm text-gray-400">{{ t('loading') }}</div>
      <div v-else-if="!debug.state.value?.activeSessions.length" class="text-sm text-gray-500">
        {{ t('debugNoActiveSession') }}
      </div>
      <div v-else class="space-y-3">
        <div
          v-for="session in debug.state.value.activeSessions"
          :key="session.windowId"
          class="relative overflow-hidden rounded-xl border p-4 text-sm transition-all duration-200"
          :class="
            session.isFocused
              ? 'border-brand-200 bg-brand-50 shadow-sm ring-1 ring-brand-100'
              : 'border-gray-100 bg-white hover:border-brand-100 hover:shadow-sm'
          "
        >
          <div class="mb-3 flex items-start justify-between gap-4">
            <div class="flex items-center gap-2">
              <div
                class="flex h-8 w-8 items-center justify-center rounded-lg"
                :class="session.isFocused ? 'bg-brand-100 text-brand-600' : 'bg-gray-100 text-gray-500'"
              >
                <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <div>
                <div class="font-semibold text-gray-900">
                  {{ t('debugWindow') }}: {{ session.windowId }}
                  <span
                    v-if="session.isFocused"
                    class="ml-1.5 inline-flex items-center rounded-full border border-brand-200 bg-white px-2 py-0.5 text-xs font-medium text-brand-800"
                  >
                    {{ t('debugFocused') }}
                  </span>
                </div>
                <div class="text-xs text-gray-500">{{ t('debugTab') }}: {{ session.tabId }}</div>
              </div>
            </div>
            <div class="flex shrink-0 flex-col items-end gap-1.5 text-xs">
              <div class="flex items-center gap-1.5">
                <span class="text-[10px] uppercase tracking-wider text-gray-500">{{ t('debugSessionElapsed') }}:</span>
                <span class="font-mono text-sm font-semibold text-gray-900">{{
                  formatDuration(liveElapsed(session))
                }}</span>
                <span
                  v-if="session.suspendedAt"
                  class="rounded-full border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[10px] font-medium normal-case tracking-normal text-gray-500"
                >
                  {{ t('debugPaused') }}
                </span>
              </div>
              <div class="flex items-center gap-1.5">
                <span class="text-[10px] uppercase tracking-wider text-gray-500">{{ t('debugTodayShort') }}:</span>
                <span
                  class="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-white px-2 py-0.5 font-medium text-amber-800"
                >
                  <svg class="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  {{ formatDuration(liveTodaySeconds(session)) }}
                </span>
              </div>
            </div>
          </div>
          <div class="space-y-1.5 border-t border-gray-100 pt-3 text-xs">
            <div class="flex items-center gap-2">
              <LabelIcon :label="session.domain" class="h-3.5 w-3.5 shrink-0 text-brand-500" />
              <span class="shrink-0 text-gray-500">{{ t('debugDomain') }}:</span>
              <span
                v-if="session.domain"
                class="inline-block truncate rounded-full border border-brand-200 bg-white px-2 py-0.5 font-medium text-brand-800"
                :title="session.domain"
              >
                {{ displayLabel(session.domain, session.url) }}
              </span>
              <span v-else class="text-gray-500">-</span>
            </div>
            <div class="flex items-center gap-2">
              <svg
                class="h-3.5 w-3.5 shrink-0 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                />
              </svg>
              <span class="shrink-0 text-gray-500">{{ t('debugUrl') }}:</span>
              <span class="truncate font-mono text-gray-700">{{ session.url || '-' }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Event log -->
    <div class="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div class="mb-4 flex items-center justify-between">
        <h3 class="text-sm font-semibold text-gray-900">{{ t('debugEventLog') }}</h3>
        <div class="flex items-center gap-3">
          <div class="flex items-center gap-1.5">
            <span class="text-xs text-gray-400">{{ t('debugLogLimit') }}</span>
            <div class="flex items-center rounded-full border border-gray-200 bg-gray-100 px-0.5 py-0.5">
              <button
                v-for="option in limitOptions"
                :key="option"
                class="rounded-full px-2 py-1 text-xs font-medium transition-all duration-200"
                :class="
                  debug.eventLimit.value === option
                    ? 'border border-brand-200 bg-white text-brand-800 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                "
                @click="debug.setEventLimit(option)"
              >
                {{ option }}
              </button>
            </div>
          </div>
          <button
            class="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm transition-all duration-200"
            :class="
              debug.paused.value
                ? 'border-amber-200 bg-amber-50 text-amber-700 hover:border-amber-300'
                : 'border-gray-200 bg-white text-gray-600 hover:border-amber-200 hover:bg-amber-50 hover:text-amber-700'
            "
            @click="debug.togglePause"
          >
            <svg v-if="!debug.paused.value" class="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
            </svg>
            <svg v-else class="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
            {{ debug.paused.value ? t('debugResume') : t('debugPause') }}
          </button>
          <button
            class="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-red-200 hover:bg-red-50 hover:text-red-600 hover:shadow"
            @click="debug.clearEvents"
          >
            {{ t('clearDebugEvents') }}
          </button>
        </div>
      </div>
      <div
        ref="logRef"
        class="h-80 overflow-auto rounded-xl border border-gray-100 bg-gray-50 p-3 font-mono text-xs"
        @scroll="onLogScroll"
      >
        <div v-if="debug.events.value.length === 0" class="py-8 text-center text-gray-400">
          {{ t('debugNoEvents') }}
        </div>
        <div v-for="event in debug.events.value" :key="event.id" class="mb-1.5 flex items-start gap-3">
          <span class="shrink-0 text-gray-400">{{ formatTime(event.timestamp) }}</span>
          <span class="shrink-0 rounded px-1.5 py-0.5 font-medium" :class="eventTypeClass(event.type)">
            {{ event.type }}
          </span>
          <span class="break-all text-gray-600">
            {{
              [event.domain || event.url, event.details].filter(Boolean).join(' · ') || event.title || '(no details)'
            }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue';
import { liveQuery } from 'dexie';
import { db, updateSettings } from '../db';
import { useDebug, DEBUG_EVENT_LIMIT_OPTIONS } from '../composables/useDebug';
import type { DebugSession } from '../composables/useDebug';
import { useLabelDisplay } from '../composables/useLabelDisplay';
import LabelIcon from './LabelIcon.vue';

const { displayLabel } = useLabelDisplay();
import { formatDuration, sessionElapsedSeconds, sessionUnflushedSeconds } from '../utils/time';
import type { DebugEventType } from '../db/types';

const debug = useDebug();
const limitOptions = DEBUG_EVENT_LIMIT_OPTIONS;
const logRef = ref<HTMLElement | null>(null);
const followTail = ref(true);

// Ticks the "today" chips so they include the live session's unflushed
// remainder, matching the popup's current-site total.
const now = ref(Date.now());
let nowTimer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  nowTimer = setInterval(() => {
    now.value = Date.now();
  }, 1000);
});
onUnmounted(() => {
  if (nowTimer) clearInterval(nowTimer);
});

function liveTodaySeconds(session: DebugSession): number {
  return session.todaySeconds + sessionUnflushedSeconds(session, now.value);
}

function liveElapsed(session: DebugSession): number {
  return sessionElapsedSeconds(session, now.value);
}

function onLogScroll() {
  const el = logRef.value;
  if (!el) return;
  followTail.value = el.scrollTop + el.clientHeight >= el.scrollHeight - 8;
}

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}

const idleStateText = computed(() => {
  const state = debug.state.value?.idleState;
  if (state === 'active') return t('idleStateActive');
  if (state === 'locked') return t('idleStateLocked');
  return t('idleStateIdle');
});

const idleStateDotClass = computed(() => (debug.state.value?.idleState === 'active' ? 'bg-brand-500' : 'bg-amber-500'));

function toggleDebug() {
  const enabled = !debug.state.value?.debugEnabled;
  debug.setDebugEnabled(enabled);
}

// Whether the popup shows its debug tab. Pure rendering flag, so the options
// page writes it directly and the popup subscribes via liveQuery.
const popupDebugTab = ref(true);
let settingsSub: import('dexie').Subscription | undefined;
onMounted(() => {
  settingsSub = liveQuery(() => db.settings.get('global')).subscribe({
    next: (s) => {
      popupDebugTab.value = s?.popupDebugTab ?? false;
    },
  });
});
onUnmounted(() => settingsSub?.unsubscribe());

function togglePopupDebugTab() {
  updateSettings({ popupDebugTab: !popupDebugTab.value });
}

function formatTime(timestamp: number): string {
  const d = new Date(timestamp);
  return (
    d.toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }) +
    '.' +
    String(d.getMilliseconds()).padStart(3, '0')
  );
}

function eventTypeClass(type: DebugEventType): string {
  switch (type) {
    case 'block':
      return 'border border-red-200 bg-white text-red-800';
    case 'allowOverride':
      return 'border border-amber-200 bg-white text-amber-800';
    case 'sessionStarted':
      return 'border border-emerald-200 bg-white text-emerald-800';
    case 'sessionFinalized':
    case 'recordFlushed':
      return 'border border-blue-200 bg-white text-blue-800';
    case 'idle':
      return 'border border-purple-200 bg-white text-purple-800';
    case 'mode':
      return 'border border-teal-200 bg-white text-teal-800';
    case 'rule':
      return 'border border-orange-200 bg-white text-orange-800';
    case 'lifecycle':
      return 'border border-slate-300 bg-white text-slate-800';
    case 'debugToggled':
      return 'border border-gray-200 bg-white text-gray-800';
    default:
      return 'border border-brand-200 bg-white text-brand-800';
  }
}

watch(
  () => debug.events.value.length,
  () => {
    if (!followTail.value || debug.paused.value) return;
    nextTick(() => {
      if (logRef.value) {
        logRef.value.scrollTop = logRef.value.scrollHeight;
      }
    });
  },
);
</script>
