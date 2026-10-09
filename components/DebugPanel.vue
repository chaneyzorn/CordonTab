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

    <!-- Background tracking switch -->
    <div class="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div class="flex items-center justify-between">
        <div>
          <h3 class="text-sm font-semibold text-gray-900">{{ t('trackBackgroundWindowsTitle') }}</h3>
          <p class="mt-1 text-xs text-gray-500">{{ t('trackBackgroundWindowsDescription') }}</p>
        </div>
        <button
          class="relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200"
          :class="debug.state.value?.trackBackgroundWindows ? 'bg-brand-400' : 'bg-gray-200'"
          @click="toggleBackgroundTracking"
        >
          <span
            class="inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200"
            :class="debug.state.value?.trackBackgroundWindows ? 'translate-x-6' : 'translate-x-1'"
          />
        </button>
      </div>
    </div>

    <!-- Current state -->
    <div class="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div class="mb-4 flex items-center justify-between">
        <h3 class="text-sm font-semibold text-gray-900">{{ t('debugCurrentState') }}</h3>
        <span v-if="debug.state.value" class="text-xs text-gray-400">
          {{ debug.state.value.activeSessionCount }} active session{{ debug.state.value.activeSessionCount === 1 ? '' : 's' }}
        </span>
      </div>
      <div v-if="debug.loading.value" class="text-sm text-gray-400">{{ t('loading') }}</div>
      <div v-else-if="!debug.state.value?.activeSession" class="text-sm text-gray-500">
        {{ t('debugNoActiveSession') }}
      </div>
      <div v-else class="space-y-3 text-sm">
        <div class="flex justify-between">
          <span class="text-gray-500">URL</span>
          <span class="max-w-[70%] truncate font-mono text-gray-900">{{ debug.state.value.activeSession.url || '-' }}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-gray-500">Domain</span>
          <span class="font-medium text-gray-900">{{ debug.state.value.activeSession.domain || '-' }}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-gray-500">Tab / Window</span>
          <span class="font-mono text-gray-900">{{ debug.state.value.activeSession.tabId }} / {{ debug.state.value.activeSession.windowId }}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-gray-500">Idle</span>
          <span class="font-medium" :class="debug.state.value.idleState === 'active' ? 'text-brand-600' : 'text-amber-600'">{{ debug.state.value.idleState }}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-gray-500">Session elapsed</span>
          <span class="font-mono text-gray-900">{{ formatDuration(debug.state.value.activeSession.elapsedSeconds) }}</span>
        </div>
        <div class="flex justify-between">
          <span class="text-gray-500">Today total</span>
          <span class="font-mono text-gray-900">{{ formatDuration(debug.state.value.activeSession.todaySeconds) }}</span>
        </div>
      </div>
    </div>

    <!-- Event log -->
    <div class="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div class="mb-4 flex items-center justify-between">
        <h3 class="text-sm font-semibold text-gray-900">{{ t('debugEventLog') }}</h3>
        <button
          class="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-red-200 hover:bg-red-50 hover:text-red-600 hover:shadow"
          @click="debug.clearEvents"
        >
          {{ t('clearDebugEvents') }}
        </button>
      </div>
      <div
        ref="logRef"
        class="h-80 overflow-auto rounded-xl border border-gray-100 bg-gray-50 p-3 font-mono text-xs"
      >
        <div v-if="debug.events.value.length === 0" class="py-8 text-center text-gray-400">
          {{ t('debugNoEvents') }}
        </div>
        <div v-for="event in debug.events.value" :key="event.id" class="mb-1.5 flex gap-3">
          <span class="shrink-0 text-gray-400">{{ formatTime(event.timestamp) }}</span>
          <span
            class="shrink-0 rounded px-1.5 py-0.5 font-medium"
            :class="eventTypeClass(event.type)"
          >
            {{ event.type }}
          </span>
          <span class="break-all text-gray-600">
            {{ event.domain || event.url || event.details || '' }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, nextTick } from 'vue';
import { useDebug } from '../composables/useDebug';
import { formatDuration } from '../utils/time';
import type { DebugEventType } from '../db/types';

const debug = useDebug();
const logRef = ref<HTMLElement | null>(null);

function t(key: string): string {
  return chrome.i18n.getMessage(key);
}

function toggleDebug() {
  const enabled = !debug.state.value?.debugEnabled;
  debug.setDebugEnabled(enabled);
}

function toggleBackgroundTracking() {
  const enabled = !debug.state.value?.trackBackgroundWindows;
  debug.setTrackBackgroundWindows(enabled);
}

function formatTime(timestamp: number): string {
  const d = new Date(timestamp);
  return d.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }) +
    '.' + String(d.getMilliseconds()).padStart(3, '0');
}

function eventTypeClass(type: DebugEventType): string {
  switch (type) {
    case 'block':
      return 'bg-red-100 text-red-700';
    case 'allowOverride':
      return 'bg-amber-100 text-amber-700';
    case 'sessionStarted':
      return 'bg-emerald-100 text-emerald-700';
    case 'sessionFinalized':
    case 'recordFlushed':
      return 'bg-blue-100 text-blue-700';
    case 'idle':
      return 'bg-purple-100 text-purple-700';
    case 'debugToggled':
      return 'bg-gray-200 text-gray-700';
    default:
      return 'bg-brand-100 text-brand-700';
  }
}

watch(
  () => debug.events.value.length,
  () => {
    nextTick(() => {
      if (logRef.value) {
        logRef.value.scrollTop = logRef.value.scrollHeight;
      }
    });
  }
);
</script>
