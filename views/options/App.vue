<template>
  <div class="min-h-screen bg-gray-50 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
    <div class="mx-auto max-w-5xl overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm">
      <header class="border-b border-gray-100 bg-white px-6 py-5 sm:px-8">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="flex items-center gap-3">
            <BrandLogo :size="40" />
            <div>
              <h1 class="text-xl font-semibold text-gray-900">
                {{ t('optionsTitle') }}
              </h1>
              <p class="text-xs text-gray-500">{{ t('extSlogan') }}</p>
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
        <!-- First-run welcome card (options.html?welcome=1) -->
        <div
          v-if="showWelcome"
          class="mb-6 flex items-start gap-4 rounded-2xl border border-brand-200 bg-brand-50 p-5 shadow-sm"
        >
          <div
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand-600 shadow-sm"
          >
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M12 3v2m0 14v2m9-9h-2M5 12H3m14.95-6.95l-1.41 1.41M7.46 16.54l-1.41 1.41m0-11.9l1.41 1.41m9.08 9.08l1.41 1.41M12 8a4 4 0 100 8 4 4 0 000-8z"
              />
            </svg>
          </div>
          <div class="min-w-0 flex-1">
            <h2 class="text-sm font-semibold text-gray-900">{{ t('welcomeTitle') }}</h2>
            <p class="mt-1.5 text-sm leading-relaxed text-gray-600">{{ t('welcomeBodyTracking') }}</p>
            <p class="mt-1.5 text-sm leading-relaxed text-gray-600">{{ t('welcomeBodyPresets') }}</p>
          </div>
          <button
            class="shrink-0 rounded-full border border-brand-200 bg-white px-3.5 py-1.5 text-xs font-medium text-brand-800 shadow-sm transition-all duration-200 hover:bg-brand-100"
            @click="showWelcome = false"
          >
            {{ t('welcomeDismiss') }}
          </button>
        </div>

        <!-- Stats -->
        <section v-if="activeTab === 'stats'" class="animate-fade-in">
          <div class="mb-6 flex items-center justify-between">
            <h2 class="text-lg font-semibold text-gray-900">{{ t('sectionStats') }}</h2>
          </div>
          <StatsPanel
            v-model:range="stats.range.value"
            v-model:offset="stats.offset.value"
            :window-label="stats.windowLabel.value"
            :loading="stats.loading.value"
            :stats="stats.aggregated.value"
            :bars="stats.chartBars.value"
            :daily-avg="stats.dailyAvgSeconds.value"
            :daily-avg-from="stats.dailyAvgFrom.value"
            :format-duration="stats.formatDuration"
          />
        </section>

        <!-- Modes -->
        <section v-if="activeTab === 'modes'" class="animate-fade-in">
          <!-- Mode detail: rules grouped by action -->
          <template v-if="selectedMode">
            <div class="mb-6 flex items-center gap-3">
              <button
                class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 shadow-sm transition-all duration-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700"
                :title="t('backToModes')"
                @click="closeModeDetail"
              >
                <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2">
                  <input
                    v-if="editingField === 'name'"
                    v-model="editValue"
                    type="text"
                    class="-mx-1.5 min-w-0 flex-1 rounded-lg border border-brand-200 bg-white px-1.5 py-0.5 text-lg font-semibold text-gray-900 outline-none ring-2 ring-brand-500/10"
                    @blur="commitInlineEdit"
                    @keyup.enter="commitInlineEdit"
                    @keyup.esc="cancelInlineEdit"
                    ref="inlineInput"
                  />
                  <h2
                    v-else
                    class="truncate rounded-lg px-1.5 text-lg font-semibold text-gray-900 transition-colors"
                    :class="canEditMode ? '-mx-1.5 cursor-text hover:bg-gray-100' : ''"
                    :title="canEditMode ? t('edit') : undefined"
                    @click="startInlineEdit('name')"
                  >
                    {{ displayName(selectedMode.name) }}
                  </h2>
                  <span
                    v-if="modes.activeMode.value?.id === selectedMode.id"
                    class="shrink-0 rounded-full border border-brand-200 bg-white px-2 py-0.5 text-xs font-medium text-brand-800"
                  >
                    {{ t('active') }}
                  </span>
                </div>
                <input
                  v-if="editingField === 'description'"
                  v-model="editValue"
                  type="text"
                  class="-mx-1.5 mt-0.5 w-full rounded-lg border border-brand-200 bg-white px-1.5 py-0.5 text-xs text-gray-500 outline-none ring-2 ring-brand-500/10"
                  :placeholder="t('description')"
                  @blur="commitInlineEdit"
                  @keyup.enter="commitInlineEdit"
                  @keyup.esc="cancelInlineEdit"
                  ref="inlineInput"
                />
                <p
                  v-else
                  class="mt-0.5 truncate rounded-lg px-1.5 text-xs transition-colors"
                  :class="[
                    canEditMode ? '-mx-1.5 cursor-text hover:bg-gray-100' : '',
                    selectedMode.description ? 'text-gray-500' : 'italic text-gray-300',
                  ]"
                  :title="canEditMode ? t('edit') : undefined"
                  @click="startInlineEdit('description')"
                >
                  {{
                    selectedMode.description
                      ? displayName(selectedMode.description)
                      : canEditMode
                        ? t('addDescription')
                        : ''
                  }}
                </p>
              </div>
            </div>

            <div v-for="group in ruleGroups" :key="group.key" class="mb-8 last:mb-0">
              <div class="mb-3 flex items-center justify-between">
                <div>
                  <h3 class="text-sm font-semibold text-gray-900">
                    {{ group.title }}
                    <span class="ml-1 text-xs font-normal text-gray-400">{{ group.rules.length }}</span>
                  </h3>
                  <p v-if="group.hint" class="mt-0.5 text-xs text-gray-400">{{ group.hint }}</p>
                </div>
                <button
                  class="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:shadow"
                  @click="startAddRule(group.key)"
                >
                  <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4" />
                  </svg>
                  {{ t('addRule') }}
                </button>
              </div>

              <RuleForm
                v-if="addingRuleGroup === group.key"
                inline
                class="mb-3"
                :mode-id="selectedMode.id"
                :action-group="group.key"
                @save="saveRule"
                @cancel="cancelRuleEdit"
              />

              <div
                v-if="!group.rules.length && addingRuleGroup !== group.key"
                class="rounded-2xl border border-dashed border-gray-200 bg-gray-50/50 py-6 text-center text-sm text-gray-400"
              >
                {{ t('noRules') }}
              </div>

              <div class="grid gap-3">
                <div
                  v-for="rule in group.rules"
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
                    :mode-id="selectedMode.id"
                    :action-group="group.key"
                    @save="saveRule"
                    @cancel="cancelRuleEdit"
                  />
                  <template v-else>
                    <div class="flex items-center justify-between gap-4">
                      <div class="flex min-w-0 items-center gap-2">
                        <div
                          class="h-2 w-2 shrink-0 rounded-full"
                          :class="rule.enabled ? 'bg-brand-400' : 'bg-gray-300'"
                        />
                        <div class="truncate text-sm font-semibold text-gray-900">
                          {{ displayName(rule.name) }}
                        </div>
                        <span
                          class="shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium"
                          :class="
                            rule.enabled
                              ? 'border-brand-200 bg-brand-50 text-brand-800'
                              : 'border-gray-200 bg-gray-50 text-gray-500'
                          "
                        >
                          {{ rule.enabled ? t('ruleEnabled') : t('ruleDisabled') }}
                        </span>
                      </div>
                      <div class="relative flex shrink-0 items-center gap-2">
                        <div class="relative">
                          <button
                            v-if="otherModes.length"
                            class="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:shadow"
                            @click.stop="copyMenuRuleId = copyMenuRuleId === rule.id ? undefined : rule.id"
                          >
                            {{ t('copyToMode') }}
                          </button>
                          <div
                            v-if="copyMenuRuleId === rule.id"
                            class="absolute right-0 top-full z-10 mt-1.5 min-w-[140px] overflow-hidden rounded-xl border border-gray-100 bg-white py-1 shadow-lg"
                          >
                            <button
                              v-for="mode in otherModes"
                              :key="mode.id"
                              class="block w-full px-3.5 py-2 text-left text-xs font-medium text-gray-600 transition-colors hover:bg-brand-50 hover:text-brand-700"
                              @click="copyRuleToMode(rule, mode.id)"
                            >
                              {{ displayName(mode.name) }}
                            </button>
                          </div>
                        </div>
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
                    <!-- Meta row: a natural left-to-right flow of
                         self-describing chips; the schedule, the visually
                         heaviest element, trails at the end. -->
                    <div class="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-gray-500">
                      <div class="min-w-0">
                        <span
                          class="inline-flex max-w-[420px] items-stretch overflow-hidden rounded-full border border-gray-200 bg-gray-50"
                          :title="rule.pattern"
                        >
                          <span
                            class="inline-flex shrink-0 items-center gap-1 border-r border-gray-200 bg-white px-2 py-0.5 text-[10px] font-medium text-gray-500"
                          >
                            <svg
                              class="h-3 w-3 shrink-0 text-gray-400"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              stroke-width="2"
                            >
                              <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                d="M21 12a9 9 0 11-18 0 9 9 0 0118 0zM12 12h.01"
                              />
                            </svg>
                            {{ matchTypeLabel(rule.matchType) }}
                          </span>
                          <span class="flex min-w-0 items-center px-2.5 py-0.5">
                            <code class="truncate font-mono text-[10px] text-gray-700">{{ rule.pattern }}</code>
                          </span>
                        </span>
                        <div
                          v-if="rule.action === 'redirect' && rule.redirectUrl"
                          class="mt-1 truncate text-[10px] text-red-400"
                          :title="rule.redirectUrl"
                        >
                          → {{ rule.redirectUrl }}
                        </div>
                      </div>
                      <div class="flex shrink-0 flex-col items-center gap-0.5">
                        <ActionBadge :action="rule.action" />
                        <span v-if="rule.action === 'delay'" class="text-[9px] text-gray-400">
                          {{ rule.delaySeconds || 10 }}s
                        </span>
                        <span
                          v-if="(rule.action === 'overlay' || rule.action === 'block') && rule.allowOverride === false"
                          class="text-[9px] font-medium text-red-400"
                          >{{ t('ruleNoOverrideShort') }}</span
                        >
                      </div>
                      <span
                        class="inline-flex shrink-0 items-center justify-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium"
                        :class="
                          rule.dailyLimitSeconds
                            ? 'border-amber-200 bg-amber-50 font-mono text-amber-800'
                            : 'border-gray-200 bg-white text-gray-400'
                        "
                        :title="t('ruleLimit')"
                      >
                        <svg
                          class="h-3 w-3 shrink-0"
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
                        {{
                          rule.dailyLimitSeconds
                            ? formatDurationShort(rule.dailyLimitSeconds)
                            : t(group.key === 'allow' ? 'limitAlwaysAllow' : 'limitAlwaysBlock')
                        }}
                      </span>
                      <span class="inline-flex shrink-0 items-center gap-1.5">
                        <svg
                          class="h-3 w-3 shrink-0 text-gray-400"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          stroke-width="2"
                        >
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                          />
                        </svg>
                        <ScheduleDisplay :windows="rule.schedule" />
                      </span>
                    </div>
                  </template>
                </div>
              </div>
            </div>
          </template>

          <!-- Mode list -->
          <template v-else>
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
                class="group cursor-pointer rounded-2xl border bg-white p-5 shadow-sm transition-all duration-200"
                :class="
                  modes.activeMode.value?.id === mode.id
                    ? 'border-brand-200 bg-brand-50/30 ring-1 ring-brand-100'
                    : 'border-gray-100 hover:border-brand-100 hover:shadow-md'
                "
                @click="openModeDetail(mode.id)"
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
                        class="rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[10px] font-medium text-gray-600"
                      >
                        {{
                          t('modeRuleSummary', [
                            String(modeRuleCounts(mode.id).block),
                            String(modeRuleCounts(mode.id).allow),
                          ])
                        }}
                      </span>
                      <span
                        class="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[10px] font-medium text-gray-600"
                      >
                        {{ t('ruleSchedule') }}:
                        <ScheduleDisplay :windows="mode.schedule" />
                      </span>
                    </div>
                  </div>
                  <div class="flex shrink-0 items-center gap-2" @click.stop>
                    <button
                      v-if="mode.type === 'custom'"
                      class="rounded-full border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 shadow-sm transition-all duration-200 hover:bg-red-50 hover:shadow"
                      @click="confirmDeleteMode(mode.id)"
                    >
                      {{ t('delete') }}
                    </button>
                    <span
                      class="flex h-7 w-7 items-center justify-center rounded-full text-gray-300 transition-colors group-hover:text-brand-500"
                      :title="t('manageRules')"
                    >
                      <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </template>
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
                  {{ t('settingsLanguage') }}
                </h3>
                <p class="mt-1 text-xs text-gray-500">
                  {{ t('settingsLanguageDescription') }}
                </p>
              </div>
              <div class="relative">
                <select
                  class="appearance-none rounded-full border border-gray-200 bg-white py-1.5 pl-4 pr-9 text-sm font-medium text-gray-700 shadow-sm transition-all duration-200 hover:border-brand-200 hover:text-brand-700 focus:border-brand-400 focus:outline-none"
                  :value="localeOverride"
                  @change="onLocaleChange"
                >
                  <option value="auto">{{ t('languageAuto') }}</option>
                  <option v-for="l in SUPPORTED_LOCALES" :key="l.id" :value="l.id">
                    {{ l.nativeName }}
                  </option>
                </select>
                <svg
                  class="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
          </div>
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
                @click="showExportDialog = true"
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
                class="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-600 shadow-sm transition-all duration-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:shadow"
                @click="pickImportFile"
              >
                <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0l-4 4m4-4v12"
                  />
                </svg>
                {{ t('importData') }}
              </button>
              <input
                ref="importInput"
                type="file"
                accept="application/json,.json"
                class="hidden"
                @change="onImportFile"
              />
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
            <p v-if="importError" class="mt-3 text-xs text-red-500">{{ importError }}</p>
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

    <!-- Export dialog: pick which backup sections to include -->
    <div
      v-if="showExportDialog"
      class="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/30 p-6"
      @click.self="showExportDialog = false"
    >
      <div class="w-full max-w-sm rounded-2xl border border-gray-100 bg-white p-6 shadow-xl">
        <h3 class="text-sm font-semibold text-gray-900">{{ t('exportData') }}</h3>
        <div class="mt-4 space-y-3">
          <label class="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              class="mt-0.5 h-4 w-4 accent-brand-600"
              :checked="exportSections.includes('config')"
              @change="toggleExportSection('config')"
            />
            <span>
              <span class="block text-sm font-medium text-gray-800">{{ t('backupSectionConfig') }}</span>
              <span class="mt-0.5 block text-xs text-gray-400">{{ t('backupSectionConfigHint') }}</span>
            </span>
          </label>
          <label class="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              class="mt-0.5 h-4 w-4 accent-brand-600"
              :checked="exportSections.includes('stats')"
              @change="toggleExportSection('stats')"
            />
            <span>
              <span class="block text-sm font-medium text-gray-800">{{ t('backupSectionStats') }}</span>
              <span class="mt-0.5 block text-xs text-gray-400">{{ t('backupSectionStatsHint') }}</span>
            </span>
          </label>
        </div>
        <div class="mt-6 flex justify-end gap-2">
          <button
            class="rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 transition-all duration-200 hover:border-gray-300 hover:bg-gray-50"
            @click="showExportDialog = false"
          >
            {{ t('cancel') }}
          </button>
          <button
            class="rounded-full bg-brand-500 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-brand-500/20 transition-all duration-200 hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="exportSections.length === 0 || exportBusy"
            @click="confirmExport"
          >
            {{ t('exportData') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Import confirm dialog: states exactly what will be overwritten -->
    <div v-if="pendingImport" class="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/30 p-6">
      <div class="w-full max-w-sm rounded-2xl border border-gray-100 bg-white p-6 shadow-xl">
        <h3 class="text-sm font-semibold text-gray-900">{{ t('importData') }}</h3>
        <ul class="mt-4 space-y-1.5 text-sm text-gray-700">
          <li v-if="pendingImport.sections.includes('config')">
            {{
              t('importSummaryConfig', [pendingImport.data.modes?.length ?? 0, pendingImport.data.rules?.length ?? 0])
            }}
          </li>
          <li v-if="pendingImport.sections.includes('stats')">
            {{ t('importSummaryStats', [importStatsDays]) }}
          </li>
        </ul>
        <p class="mt-4 text-xs leading-relaxed text-red-500">{{ t('importOverwriteWarning') }}</p>
        <div class="mt-6 flex justify-end gap-2">
          <button
            class="rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 transition-all duration-200 hover:border-gray-300 hover:bg-gray-50"
            @click="pendingImport = null"
          >
            {{ t('cancel') }}
          </button>
          <button
            class="rounded-full bg-red-500 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-red-500/20 transition-all duration-200 hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="importBusy"
            @click="confirmImport"
          >
            {{ t('importConfirm') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue';
import { useRules } from '../../composables/useRules';
import { useModes } from '../../composables/useModes';
import { useStats } from '../../composables/useStats';
import { useSettings } from '../../composables/useSettings';
import { t, SUPPORTED_LOCALES, localeOverride, setLocaleOverride, type Locale } from '../../utils/i18n';
import RuleForm from '../../components/RuleForm.vue';
import ModeForm from '../../components/ModeForm.vue';
import StatsPanel from '../../components/StatsPanel.vue';
import BrandLogo from '../../components/BrandLogo.vue';
import DebugPanel from '../../components/DebugPanel.vue';
import type { Rule, Mode } from '../../db/types';
import { formatDuration, formatDurationShort, dateString } from '../../utils/time';
import { displayName } from '../../utils/i18n';
import ScheduleDisplay from '../../components/ScheduleDisplay.vue';
import ActionBadge from '../../components/ActionBadge.vue';
import { db } from '../../db/dexie';
import {
  buildBackup,
  parseBackup,
  applyBackup,
  BackupParseError,
  type BackupFile,
  type BackupSection,
} from '../../db/backup';

const rules = useRules();
const modes = useModes();
const stats = useStats();
const settings = useSettings();

function onLocaleChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value as Locale | 'auto';
  void setLocaleOverride(value);
}

const activeTab = ref(getInitialTabFromHash());

const showWelcome = ref(
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('welcome') === '1',
);

function getInitialTabFromHash(): string {
  if (typeof window === 'undefined') return 'stats';
  const hash = window.location.hash.replace('#', '');
  const validTabs = ['stats', 'modes', 'settings', 'debug'];
  return validTabs.includes(hash) ? hash : 'stats';
}
const editingRule = ref<Rule | undefined>(undefined);
const addingRuleGroup = ref<'block' | 'allow' | undefined>(undefined);
const editingMode = ref<Mode | undefined>(undefined);
const selectedModeId = ref<string | undefined>(undefined);
const copyMenuRuleId = ref<string | undefined>(undefined);

const tabs = computed(() => [
  { id: 'stats', label: t('tabStats') },
  { id: 'modes', label: t('tabModes') },
  { id: 'settings', label: t('tabSettings') },
  { id: 'debug', label: t('tabDebug') },
]);

const selectedMode = computed(() => modes.modes.value.find((m) => m.id === selectedModeId.value));

// Inline editing of the mode detail header (name / description). Preset mode
// names are i18n keys, so presets stay read-only.
const canEditMode = computed(() => selectedMode.value?.type === 'custom');
const editingField = ref<'name' | 'description' | undefined>(undefined);
const editValue = ref('');
const inlineInput = ref<HTMLInputElement | null>(null);

function startInlineEdit(field: 'name' | 'description') {
  if (!canEditMode.value || !selectedMode.value) return;
  editingField.value = field;
  editValue.value = field === 'name' ? selectedMode.value.name : (selectedMode.value.description ?? '');
  nextTick(() => {
    inlineInput.value?.focus();
    inlineInput.value?.select();
  });
}

async function commitInlineEdit() {
  const field = editingField.value;
  const mode = selectedMode.value;
  editingField.value = undefined;
  if (!field || !mode) return;
  const value = editValue.value.trim();
  if (field === 'name' && !value) return; // name is required
  if (value === (field === 'name' ? mode.name : (mode.description ?? ''))) return;
  await modes.save({ ...mode, [field]: value });
}

function cancelInlineEdit() {
  editingField.value = undefined;
}

const otherModes = computed(() => modes.modes.value.filter((m) => m.id !== selectedModeId.value));

const ruleGroups = computed(() => {
  const modeRules = rules.rules.value.filter((r) => r.modeId === selectedModeId.value);
  return [
    {
      key: 'block' as const,
      title: t('sectionRules'),
      hint: '',
      rules: modeRules.filter((r) => r.action !== 'allow'),
    },
    {
      key: 'allow' as const,
      title: t('ruleGroupAllow'),
      hint: t('ruleGroupAllowHint'),
      rules: modeRules.filter((r) => r.action === 'allow'),
    },
  ];
});

function modeRuleCounts(modeId: string): { block: number; allow: number } {
  const modeRules = rules.rules.value.filter((r) => r.modeId === modeId);
  return {
    block: modeRules.filter((r) => r.action !== 'allow').length,
    allow: modeRules.filter((r) => r.action === 'allow').length,
  };
}

function openModeDetail(modeId: string) {
  selectedModeId.value = modeId;
  cancelRuleEdit();
  cancelInlineEdit();
  editingMode.value = undefined;
}

function closeModeDetail() {
  selectedModeId.value = undefined;
  cancelRuleEdit();
  cancelInlineEdit();
  editingMode.value = undefined;
  copyMenuRuleId.value = undefined;
}

function onGlobalClick() {
  copyMenuRuleId.value = undefined;
}

onMounted(() => document.addEventListener('click', onGlobalClick));
onUnmounted(() => document.removeEventListener('click', onGlobalClick));

function matchTypeLabel(type: string): string {
  const map: Record<string, string> = {
    domain: 'matchDomain',
    glob: 'matchGlob',
    regex: 'matchRegex',
  };
  return t(map[type] || 'matchDomain');
}

function startAddRule(group: 'block' | 'allow') {
  editingRule.value = undefined;
  addingRuleGroup.value = group;
}

function startEditRule(rule: Rule) {
  addingRuleGroup.value = undefined;
  editingRule.value = rule;
}

function cancelRuleEdit() {
  editingRule.value = undefined;
  addingRuleGroup.value = undefined;
}

function saveRule(rule: Rule) {
  rules.save(rule).then(() => {
    cancelRuleEdit();
  });
}

async function copyRuleToMode(rule: Rule, targetModeId: string) {
  copyMenuRuleId.value = undefined;
  await rules.save({ ...rule, id: crypto.randomUUID(), modeId: targetModeId });
}

function startAddMode() {
  editingMode.value = undefined;
  setTimeout(() => {
    editingMode.value = {
      id: crypto.randomUUID(),
      name: '',
      description: '',
      type: 'custom',
      order: 100,
    };
  }, 0);
}

function saveMode(mode: Mode) {
  modes.save(mode).then(() => {
    editingMode.value = undefined;
  });
}

function confirmDeleteRule(ruleId: string) {
  if (confirm(t('confirmDeleteRule'))) {
    rules.remove(ruleId);
  }
}

async function confirmDeleteMode(modeId: string) {
  if (!confirm(t('confirmDeleteMode'))) return;
  const wasActive = modes.activeMode.value?.id === modeId;
  // Rules are exclusive sub-resources of the mode: they go away with it.
  const modeRules = rules.rules.value.filter((r) => r.modeId === modeId);
  for (const rule of modeRules) {
    await rules.remove(rule.id);
  }
  await modes.remove(modeId);
  if (selectedModeId.value === modeId) closeModeDetail();
  const fallback = modes.modes.value.find((m) => m.id !== modeId);
  if (wasActive && fallback) {
    await modes.activate(fallback.id);
  }
}

// Backup export: the user picks which sections to include (config vs usage
// history) — stats are browsing history and may not be wanted in a backup
// meant for sharing or migrating just the blocking setup.
const showExportDialog = ref(false);
const exportSections = ref<BackupSection[]>(['config', 'stats']);
const exportBusy = ref(false);

function toggleExportSection(section: BackupSection) {
  const idx = exportSections.value.indexOf(section);
  if (idx >= 0) exportSections.value.splice(idx, 1);
  else exportSections.value.push(section);
}

async function confirmExport() {
  if (exportSections.value.length === 0 || exportBusy.value) return;
  exportBusy.value = true;
  try {
    const backup = await buildBackup(exportSections.value);
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cordontab-backup-${dateString(Date.now())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showExportDialog.value = false;
  } finally {
    exportBusy.value = false;
  }
}

// Import: pick a file, parse + validate, then confirm the overwrite scope
// (per-section full replace) before touching the database.
const importInput = ref<HTMLInputElement | null>(null);
const pendingImport = ref<BackupFile | null>(null);
const importBusy = ref(false);
const importError = ref('');

function pickImportFile() {
  importError.value = '';
  importInput.value?.click();
}

async function onImportFile(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  try {
    pendingImport.value = parseBackup(await file.text());
  } catch (error) {
    importError.value = error instanceof BackupParseError ? t(`importError_${error.code}`) : t('importError_notBackup');
  }
}

const importStatsDays = computed(() => {
  const backup = pendingImport.value;
  if (!backup) return 0;
  const days = new Set((backup.data.stats ?? []).map((s) => s.date));
  return Math.max(backup.data.dailyTotals?.length ?? 0, days.size);
});

async function confirmImport() {
  if (!pendingImport.value || importBusy.value) return;
  importBusy.value = true;
  try {
    await applyBackup(pendingImport.value);
    location.reload();
  } catch {
    importBusy.value = false;
    pendingImport.value = null;
    importError.value = t('importFailed');
  }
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
