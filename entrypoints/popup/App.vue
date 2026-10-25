<template>
  <div class="w-[340px] overflow-hidden bg-white">
    <header class="flex items-center justify-between border-b border-gray-100 bg-white px-4 py-3">
      <div class="flex items-center gap-2.5">
        <BrandLogo :size="28" />
        <div>
          <h1 class="text-sm font-bold text-gray-900">{{ t('extName') }}</h1>
          <p class="text-[10px] text-gray-400">{{ t('extSlogan') }}</p>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <span
          v-if="activeMode"
          class="rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-[10px] font-medium text-brand-700"
        >
          {{ t(activeMode.name) || activeMode.name }}
        </span>
        <button
          class="flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 transition-all duration-200 hover:bg-gray-100 hover:text-gray-700"
          :title="t('openOptions')"
          @click="openOptions"
        >
          <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
            />
            <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </button>
      </div>
    </header>

    <nav class="border-b border-gray-200 bg-gray-50/80 px-4">
      <div class="flex">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          class="relative flex-1 px-2 py-3 text-xs font-medium transition-colors duration-200"
          :class="activeTab === tab.id ? 'text-brand-700' : 'text-gray-500 hover:text-gray-700'"
          @click="activeTab = tab.id"
        >
          {{ tab.label }}
          <span
            v-if="activeTab === tab.id"
            class="absolute bottom-0 left-2 right-2 h-0.5 rounded-t-full bg-brand-500"
          />
        </button>
      </div>
    </nav>

    <main class="bg-gray-50 px-4 pb-4 pt-4">
      <div v-if="loading" class="flex min-h-[280px] items-center justify-center text-sm text-gray-400">
        {{ t('loading') }}
      </div>

      <div v-else-if="error" class="flex min-h-[280px] items-center justify-center px-4 text-sm text-red-600">
        {{ error }}
      </div>

      <div v-else>
        <!-- Now tab -->
        <div v-if="activeTab === 'now'" class="flex min-h-[280px] flex-col space-y-4">
          <!-- Current site -->
          <div class="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
            <div class="mb-3 flex items-center justify-between">
              <div class="flex items-center gap-2">
                <svg
                  class="h-4 w-4 shrink-0 text-brand-500"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"
                  />
                </svg>
                <span class="text-xs font-medium text-gray-500">{{ t('currentSite') }}</span>
              </div>
              <span
                v-if="currentSite"
                class="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium"
                :class="siteStatusClass"
              >
                <svg
                  v-if="currentSite.isBlocked"
                  class="h-3 w-3"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  stroke-width="2.5"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
                  />
                </svg>
                {{ siteStatusText }}
              </span>
            </div>

            <div v-if="!currentSite" class="py-2 text-sm text-gray-500">
              {{ t('noActiveSite') }}
            </div>
            <div v-else>
              <div class="mb-3 flex items-center justify-between gap-2">
                <span class="max-w-[180px] truncate text-sm font-semibold text-gray-900">{{ displayDomain }}</span>
                <div class="flex shrink-0 items-center gap-1.5 text-[10px]">
                  <span class="text-gray-500">{{ t('debugTodayShort') }}:</span>
                  <span
                    class="inline-flex items-center gap-0.5 rounded-full border border-amber-200 bg-white px-1.5 py-0.5 font-mono font-semibold text-amber-800"
                  >
                    <svg class="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    {{ formatDuration(liveTodaySeconds) }}
                  </span>
                </div>
              </div>

              <!-- Internal / special page -->
              <div v-if="currentSite.isInternal" class="space-y-2">
                <div class="flex items-stretch bg-brand-50/50">
                  <span class="w-[3px] shrink-0 bg-brand-300" />
                  <div class="flex items-center gap-2 px-2.5 py-2">
                    <svg
                      class="h-3.5 w-3.5 shrink-0 text-brand-500"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      stroke-width="2"
                    >
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    <span class="text-xs leading-relaxed text-gray-500">{{ t('siteInternalHint') }}</span>
                  </div>
                </div>
              </div>

              <!--
                Interaction matrix (model documented at getCurrentSiteStatus
                in background/tracker.ts). State = evaluation result x
                provenance x durability; every button is a real transition
                out of the current state — no-ops and absurd actions are
                never offered. The permanent action adapts to the block
                source: precise rules are deleted (blacklist mindset),
                catch-all blockers get an exception (whitelist mindset).

                allowed, no rule / redundant exception : [Block this site]
                allowed, dormant rule (schedule/limit) : reason chip [Manage rules]
                allowed, load-bearing exception        : [Stop allowing]+hint
                blocked, precise rule   : [Temporary allow] [Stop blocking]+hint
                blocked, catch-all rule : [Temporary allow] [Always allow]+hint
                time-boxed exception    : countdown [Cancel override]
                                          [Stop blocking | Always allow]+hint
              -->

              <!-- Allowed: default or redundant exception. With a dormant rule
                   the block button would no-op (the rule already exists), so
                   explain the state and route to rule management instead. -->
              <div
                v-else-if="
                  !currentSite.isBlocked &&
                  !currentSite.hasOverride &&
                  !(currentSite.allowedByRule && currentSite.allowRuleLoadBearing)
                "
                class="space-y-2"
              >
                <template v-if="currentSite.dormantRule">
                  <!-- Two rows from the start: the reason label on top, the
                       schedule visualization below it. A single row would
                       wrap unpredictably at popup width anyway. -->
                  <div class="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    <div class="flex items-center gap-2">
                      <svg
                        class="h-3.5 w-3.5 shrink-0"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        stroke-width="2"
                      >
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <span class="font-medium">
                        {{ currentSite.dormantReason === 'schedule' ? t('dormantBySchedule') : dormantText }}
                      </span>
                    </div>
                    <div v-if="currentSite.dormantReason === 'schedule'" class="mt-1.5">
                      <ScheduleDisplay :windows="currentSite.dormantRule.schedule" />
                    </div>
                  </div>
                  <button
                    class="flex w-full items-center justify-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:shadow"
                    @click="openOptions"
                  >
                    <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                    {{ t('manageRules') }}
                  </button>
                </template>
                <button
                  v-else
                  class="flex w-full items-center justify-center gap-1.5 rounded-full bg-brand-400 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-brand-400/20 transition-all duration-200 hover:bg-brand-500 hover:shadow-md hover:shadow-brand-500/25"
                  @click="quickBlockDomain(currentSite.domain)"
                >
                  <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"
                    />
                  </svg>
                  {{ t('blockThisSite') }}
                </button>
              </div>

              <!-- Allowed via a load-bearing exception (whitelist modes) -->
              <div v-else-if="!currentSite.isBlocked && !currentSite.hasOverride" class="space-y-2">
                <button
                  class="flex w-full items-center justify-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-red-200 hover:bg-red-50 hover:text-red-600 hover:shadow"
                  @click="quickRemoveAllowDomain(currentSite.domain)"
                >
                  <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                  {{ t('removeAllowRule') }}
                </button>
                <p class="text-center text-[10px] text-gray-400">{{ t('removeAllowRuleHint') }}</p>
              </div>

              <!-- Blocked -->
              <div v-else-if="currentSite.isBlocked" class="space-y-2">
                <div class="text-xs text-gray-500">{{ t('temporaryAllow') }}:</div>
                <div class="grid grid-cols-4 gap-2">
                  <button
                    v-for="m in overrideMinutes"
                    :key="m"
                    class="rounded-full border border-amber-200 bg-white px-1 py-1.5 text-[10px] font-medium text-amber-800 shadow-sm transition-all duration-200 hover:bg-amber-50"
                    @click="quickOverrideDomain(currentSite.domain, m * 60)"
                  >
                    {{ m }}{{ t('minutesShort') }}
                  </button>
                </div>
                <!-- One permanent action, adapted to the block source: a
                     precise rule is removed (blacklist mindset), a catch-all
                     blocker gets an exception instead (whitelist mindset). -->
                <template v-if="currentSite.blockSourceCatchAll === false">
                  <button
                    class="flex w-full items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-600 shadow-sm transition-all duration-200 hover:bg-red-50 hover:shadow"
                    @click="removeRulesWithConfirm(currentSite.domain)"
                  >
                    <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                    {{ t('deleteThisRule') }}
                  </button>
                  <p class="text-center text-[10px] text-gray-400">{{ t('stopBlockingHint') }}</p>
                </template>
                <template v-else>
                  <button
                    class="flex w-full items-center justify-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:shadow"
                    @click="quickAllowDomain(currentSite.domain)"
                  >
                    <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    {{ t('alwaysAllowSite') }}
                  </button>
                  <p class="text-center text-[10px] text-gray-400">{{ t('alwaysAllowHint') }}</p>
                </template>
              </div>

              <!-- Time-boxed exception (override) -->
              <div v-else-if="currentSite.hasOverride" class="space-y-2">
                <div
                  class="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
                >
                  <svg
                    class="h-3.5 w-3.5 shrink-0"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    stroke-width="2"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <span class="font-mono font-semibold">{{
                    t('overrideResumesIn', [formatCountdown(overrideRemaining)])
                  }}</span>
                </div>
                <button
                  class="flex w-full items-center justify-center gap-1.5 rounded-full border border-amber-200 bg-white px-4 py-2 text-sm font-medium text-amber-700 shadow-sm transition-all duration-200 hover:bg-amber-50 hover:text-amber-800 hover:shadow"
                  @click="quickCancelOverride(currentSite.domain)"
                >
                  <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  {{ t('cancelOverride') }}
                </button>
                <!-- Same adaptive permanent action as the blocked state. -->
                <template v-if="currentSite.blockSourceCatchAll === false">
                  <button
                    class="flex w-full items-center justify-center gap-1.5 rounded-full border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-600 shadow-sm transition-all duration-200 hover:bg-red-50 hover:shadow"
                    @click="removeRulesWithConfirm(currentSite.domain)"
                  >
                    <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                    {{ t('deleteThisRule') }}
                  </button>
                  <p class="text-center text-[10px] text-gray-400">{{ t('stopBlockingHint') }}</p>
                </template>
                <template v-else>
                  <!-- Make the temporary exception permanent -->
                  <button
                    class="flex w-full items-center justify-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:shadow"
                    @click="quickAllowDomain(currentSite.domain)"
                  >
                    <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    {{ t('alwaysAllowSite') }}
                  </button>
                  <p class="text-center text-[10px] text-gray-400">{{ t('alwaysAllowHint') }}</p>
                </template>
              </div>
            </div>
          </div>
          <!-- Mode list -->
          <div class="rounded-2xl border border-gray-100 bg-white p-2 shadow-sm">
            <div class="px-2 pb-1.5 pt-1">
              <span class="text-xs font-medium text-gray-500">{{ t('tabModes') }}</span>
            </div>
            <div class="max-h-40 space-y-0.5 overflow-y-auto">
              <button
                v-for="mode in modeList"
                :key="mode.id"
                class="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors duration-150"
                :class="activeMode?.id === mode.id ? 'bg-brand-50' : 'hover:bg-gray-50'"
                @click="switchMode(mode.id)"
              >
                <span
                  class="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors"
                  :class="activeMode?.id === mode.id ? 'border-brand-400 bg-brand-400' : 'border-gray-300 bg-white'"
                >
                  <svg
                    v-if="activeMode?.id === mode.id"
                    class="h-2.5 w-2.5 text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    stroke-width="3.5"
                  >
                    <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </span>
                <span class="min-w-0 flex-1 truncate text-xs font-medium text-gray-800">{{
                  t(mode.name) || mode.name
                }}</span>
                <span class="shrink-0 text-[10px] text-gray-400">{{ modeRuleSummary(mode.id) }}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Stats tab -->
        <div v-else-if="activeTab === 'stats'" class="flex min-h-[280px] flex-col space-y-4">
          <div class="flex items-center justify-between rounded-full border border-gray-200 bg-gray-100 px-1 py-1">
            <button
              v-for="r in statsRanges"
              :key="r"
              class="flex-1 rounded-full px-2 py-1.5 text-xs font-medium transition-all duration-200"
              :class="
                statsRange === r
                  ? 'border border-brand-200 bg-white text-brand-800 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              "
              @click="statsRange = r"
            >
              {{ t(`range${r.charAt(0).toUpperCase() + r.slice(1)}`) }}
            </button>
          </div>

          <div v-if="statsLoading && !rangeStats.length" class="py-8 text-center text-sm text-gray-400">
            {{ t('loading') }}
          </div>
          <div
            v-else-if="!rangeStats.length"
            class="rounded-xl border border-dashed border-gray-200 bg-gray-50 py-8 text-center"
          >
            <p class="text-sm text-gray-400">{{ t('noDataYet') }}</p>
          </div>
          <!-- Keep the previous range's rows on screen while the new range
               loads; dimming signals the refresh without collapsing layout. -->
          <div v-else class="space-y-2 transition-opacity duration-200" :class="statsLoading ? 'opacity-40' : ''">
            <div
              v-for="(stat, idx) in rangeStats.slice(0, 5)"
              :key="stat.domain"
              class="group flex items-center justify-between rounded-xl border border-gray-100 bg-white px-3 py-2.5 shadow-sm transition-all duration-200 hover:border-brand-100 hover:shadow-md"
            >
              <div class="flex items-center gap-2.5">
                <span
                  class="flex h-5 w-5 items-center justify-center rounded-full border border-brand-200 bg-brand-100 text-[10px] font-semibold text-brand-800"
                  :class="idx < 3 ? '' : 'border-gray-200 bg-gray-100 text-gray-500'"
                >
                  {{ idx + 1 }}
                </span>
                <LabelIcon :label="stat.domain" class="h-3.5 w-3.5 shrink-0 text-gray-400" />
                <span class="max-w-[140px] truncate text-sm font-medium text-gray-700">{{
                  displayLabel(stat.domain)
                }}</span>
              </div>
              <div class="text-right">
                <div class="text-xs font-medium text-gray-600">
                  {{ formatDuration(stat.totalSeconds) }}
                </div>
                <div class="text-[10px] text-gray-400">{{ stat.openCount }} {{ t('labelOpenCount') }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Debug tab -->
        <div v-else-if="activeTab === 'debug'" class="space-y-4">
          <div class="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">
                <h3 class="text-sm font-semibold text-gray-900">
                  {{ t('debugEnableTitle') }}
                </h3>
                <p class="mt-1 text-xs text-gray-500">
                  {{ t('debugEnableDescription') }}
                </p>
              </div>
              <button
                class="relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors duration-200"
                :class="debugEnabled ? 'bg-brand-400' : 'bg-gray-200'"
                @click="toggleDebug"
              >
                <span
                  class="inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200"
                  :class="debugEnabled ? 'translate-x-5' : 'translate-x-1'"
                />
              </button>
            </div>
          </div>

          <div class="rounded-2xl border border-brand-100 bg-brand-50 p-3 shadow-sm">
            <div class="mb-2 flex items-center justify-between">
              <div class="flex items-center gap-1.5 text-xs font-semibold text-brand-800">
                <span class="relative flex h-2 w-2">
                  <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-75" />
                  <span class="relative inline-flex h-2 w-2 rounded-full bg-brand-500" />
                </span>
                {{ t('debugTracking') }}
              </div>
              <span class="text-[10px] font-medium text-brand-700"
                >{{ (activeSessions || []).length }} session{{ (activeSessions || []).length === 1 ? '' : 's' }}</span
              >
            </div>
            <div v-if="!(activeSessions || []).length" class="py-2 text-sm text-gray-500">
              {{ t('debugNoActiveSession') }}
            </div>
            <div v-else class="space-y-2">
              <div
                v-for="session in activeSessions || []"
                :key="session.windowId"
                class="rounded-xl border border-brand-100 bg-white px-3 py-2.5 text-xs shadow-sm"
                :class="session.isFocused ? 'ring-1 ring-brand-200' : ''"
              >
                <div class="flex items-center justify-between gap-2">
                  <div class="flex min-w-0 items-center gap-1.5">
                    <LabelIcon
                      v-if="session.domain"
                      :label="session.domain"
                      class="h-3.5 w-3.5 shrink-0 text-brand-500"
                    />
                    <svg
                      v-else
                      class="h-3.5 w-3.5 shrink-0 text-brand-500"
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
                    <span class="shrink-0 text-gray-500">{{ session.domain ? t('debugDomain') : t('debugUrl') }}:</span>
                    <span class="truncate font-semibold text-gray-900" :title="session.domain || session.url">{{
                      session.domain ? displayLabel(session.domain, session.url) : session.url
                    }}</span>
                  </div>
                  <span
                    v-if="session.isFocused"
                    class="shrink-0 rounded-full border border-brand-200 bg-white px-1.5 py-0.5 text-[9px] font-medium text-brand-800"
                  >
                    {{ t('debugFocused') }}
                  </span>
                </div>
                <div class="mt-2 flex items-center justify-between text-[10px]">
                  <div class="flex items-center gap-1.5">
                    <span class="text-gray-500">{{ t('debugSessionElapsed') }}:</span>
                    <span class="font-mono font-semibold text-gray-900">{{
                      formatDuration(sessionElapsedSeconds(session, now))
                    }}</span>
                    <span
                      v-if="session.suspendedAt"
                      class="rounded-full border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[9px] font-medium text-gray-500"
                    >
                      {{ t('debugPaused') }}
                    </span>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <span class="text-gray-500">{{ t('debugTodayShort') }}:</span>
                    <span
                      class="inline-flex items-center gap-0.5 rounded-full border border-amber-200 bg-white px-1.5 py-0.5 font-mono font-semibold text-amber-800"
                    >
                      <svg class="h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      {{ formatDuration(session.todaySeconds + sessionUnflushedSeconds(session, now)) }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <button
            class="flex w-full items-center justify-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:shadow"
            @click="openOptionsToDebug"
          >
            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
              />
            </svg>
            {{ t('openFullDebug') }}
          </button>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { liveQuery } from 'dexie';
import { useExtensionState } from '../../composables/useExtensionState';
import { useStats } from '../../composables/useStats';
import { useModes } from '../../composables/useModes';
import { useRules } from '../../composables/useRules';
import { db } from '../../db/dexie';
import { sendMessage } from '../../utils/messaging';
import { useLabelDisplay } from '../../composables/useLabelDisplay';
import LabelIcon from '../../components/LabelIcon.vue';
import BrandLogo from '../../components/BrandLogo.vue';
import { t } from '../../utils/i18n';
import ScheduleDisplay from '../../components/ScheduleDisplay.vue';
import { sessionElapsedSeconds, sessionUnflushedSeconds } from '../../utils/time';

const {
  loading,
  activeMode,
  activeSessions,
  activeSession,
  activeTabId,
  debugEnabled,
  currentSite,
  error,
  switchMode,
  quickBlockDomain,
  quickAllowDomain,
  quickRemoveAllowDomain,
  quickOverrideDomain,
  quickRemoveDomainFromMode,
  quickCancelOverride,
  formatDuration,
  formatCountdown,
} = useExtensionState();

const { range: statsRange, loading: statsLoading, aggregated: rangeStats, load: loadStats } = useStats();
const { modes: modeList } = useModes();
const { rules: ruleList } = useRules();
const { displayLabel } = useLabelDisplay();

// The debug tab is toggled from the options debug page; subscribe live so a
// change applies to an already-open popup.
const popupDebugTab = ref(false);
let settingsSub: import('dexie').Subscription | undefined;
onMounted(() => {
  settingsSub = liveQuery(() => db.settings.get('global')).subscribe({
    next: (s) => {
      popupDebugTab.value = s?.popupDebugTab ?? false;
    },
  });
});
onUnmounted(() => settingsSub?.unsubscribe());

function modeRuleSummary(modeId: string): string {
  const owned = ruleList.value.filter((r) => r.modeId === modeId);
  const block = owned.filter((r) => r.action !== 'allow').length;
  const allow = owned.length - block;
  return t('modeRuleSummary', [String(block), String(allow)]);
}

const now = ref(Date.now());
let nowInterval: ReturnType<typeof setInterval> | null = null;

onMounted(() => {
  nowInterval = setInterval(() => {
    now.value = Date.now();
  }, 1000);
});

onUnmounted(() => {
  if (nowInterval) clearInterval(nowInterval);
});

const activeTab = ref<'now' | 'stats' | 'debug'>('now');
const statsRanges = ['today', 'week', 'month'] as const;

const tabs = computed(() => {
  const list: { id: 'now' | 'stats' | 'debug'; label: string }[] = [
    { id: 'now', label: t('popupTabNow') },
    { id: 'stats', label: t('popupTabStats') },
  ];
  if (popupDebugTab.value) {
    list.push({ id: 'debug', label: t('popupTabDebug') });
  }
  return list;
});

// Fall back to the now tab if the debug tab disappears while selected.
watch(popupDebugTab, (enabled) => {
  if (!enabled && activeTab.value === 'debug') activeTab.value = 'now';
});

const overrideMinutes = [5, 15, 30, 60];

const siteStatusClass = computed(() => {
  if (!currentSite.value) return '';
  if (currentSite.value.isInternal) return 'border border-gray-200 bg-gray-100 text-gray-500';
  if (currentSite.value.hasOverride) return 'border border-amber-200 bg-white text-amber-800';
  if (currentSite.value.isBlocked) return 'border border-red-200 bg-white text-red-700';
  if (currentSite.value.allowedByRule) return 'border border-brand-200 bg-white text-brand-700';
  return 'border border-gray-200 bg-white text-gray-600';
});

const siteStatusText = computed(() => {
  if (!currentSite.value) return '';
  if (currentSite.value.isInternal) return t('siteInternal');
  if (currentSite.value.hasOverride) return t('siteOverridden');
  if (currentSite.value.isBlocked) return t('siteBlocked');
  if (currentSite.value.allowedByRule) return t('siteAllowedByRule');
  return t('siteAllowed');
});

const displayDomain = computed(() => {
  if (!currentSite.value) return '';
  return displayLabel(currentSite.value.domain, currentSite.value.url);
});

// Why an "allowed" site has a sleeping rule with an unexhausted daily budget.
// (The schedule case renders day markers inline instead of this text.)
const dormantText = computed(() => {
  const site = currentSite.value;
  if (!site?.dormantRule || site.dormantReason !== 'limit') return '';
  return t('dormantByLimit', [
    formatDuration(site.dormantRule.dailyLimitSeconds || 0),
    formatDuration(liveTodaySeconds.value),
  ]);
});

const overrideRemaining = computed(() => {
  if (!currentSite.value?.overrideExpiresAt) return 0;
  return Math.max(0, Math.floor((currentSite.value.overrideExpiresAt - now.value) / 1000));
});

// Today total = flushed stat + the unflushed remainder of the live session
// (counted from the accounting cursor, not the session start, so flushed time
// is never double counted), ticking every second while the popup is open.
const liveTodaySeconds = computed(() => {
  const site = currentSite.value;
  if (!site) return 0;
  let total = site.todaySeconds || 0;
  const session = activeSession.value;
  if (session && activeTabId.value === site.tabId) {
    total += sessionUnflushedSeconds(session, now.value);
  }
  return total;
});

// Deleting rules is destructive; popup only offers it for precise-rule
// blockers, and always behind a confirmation.
function removeRulesWithConfirm(domain: string) {
  if (confirm(t('confirmDeleteRule'))) {
    quickRemoveDomainFromMode(domain);
  }
}

function openOptions() {
  chrome.runtime.openOptionsPage();
}

function openOptionsToDebug() {
  chrome.tabs.create({ url: chrome.runtime.getURL('options.html#debug') });
}

async function toggleDebug() {
  await sendMessage({ type: 'SET_DEBUG_ENABLED', enabled: !debugEnabled.value });
}

watch(activeTab, (tab) => {
  if (tab === 'stats') {
    loadStats();
  }
});

onMounted(() => {
  if (activeTab.value === 'stats') {
    loadStats();
  }
});
</script>
