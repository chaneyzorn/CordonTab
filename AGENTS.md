# AGENTS.md

Guidance for AI coding agents (and humans) working in this repository.

## Project Overview

CordonTab is a local-only Chrome extension (Manifest V3) that tracks per-tab
and per-domain usage time and open counts, enforces rule-based website
intervention, and supports quick switching between modes (groups of rules,
e.g. Work / Leisure / Focus / Zen), similar to iOS Screen Time. All data lives in
the browser's IndexedDB; there is no backend, analytics, or telemetry.

## Tech Stack

- [WXT](https://wxt.dev/) `^0.19` — extension framework (MV3), Vue 3 + TypeScript
- [Dexie.js](https://dexie.org/) `^4` — IndexedDB wrapper
- [Tailwind CSS](https://tailwindcss.com/) `^3.4` — styling (no component library)
- [oxlint](https://oxc.rs/) + [oxfmt](https://oxc.rs/) — linting and formatting
- [tsx](https://tsx.is/) — script runner; [@resvg/resvg-js](https://github.com/thx/resvg-js) — icon rasterization
- Package manager: **pnpm** (pinned via `packageManager` in package.json)

## Commands

| Command                             | Purpose                                                       |
| ----------------------------------- | ------------------------------------------------------------- |
| `pnpm install`                      | Install dependencies (postinstall runs `wxt prepare`)         |
| `pnpm dev`                          | Dev build with hot reload → `.output/chrome-mv3`              |
| `pnpm build`                        | Production build → `.output/chrome-mv3`                       |
| `pnpm zip`                          | Build and package a store-ready zip                           |
| `pnpm compile`                      | Type-check (`vue-tsc --noEmit`)                               |
| `pnpm lint` / `pnpm lint:fix`       | Lint / lint with autofix (oxlint)                             |
| `pnpm format` / `pnpm format:check` | Format / check formatting (oxfmt)                             |
| `pnpm test`                         | Matcher smoke tests (`scripts/matcher-smoke.test.ts`, tsx)    |
| `pnpm generate:icons`               | Manually rasterize icons (also runs automatically, see below) |

Before considering any change complete, run the full verification chain:
`pnpm build && pnpm compile && pnpm lint && pnpm format:check && pnpm test`.
CI (`.github/workflows`) runs lint, format:check, compile, test, and zip on
every push to `main`, then publishes a rolling `latest` pre-release.

Manual verification: load `.output/chrome-mv3/` as an unpacked extension at
`chrome://extensions` (developer mode), and exercise the real scenario — a
passing build does not prove runtime behavior.

## Repository Layout

```
entrypoints/          WXT entrypoints (extension surfaces)
  background.ts       MV3 service worker: event wiring, message routing
  content/            Content script: interception overlay injected into pages
  popup/              Toolbar popup (Vue)
  blocked/, delay/    Full-page intervention pages (hard block, delay gate)
  options.html        Settings page (shell; app code in views/options/)
background/           Service-worker logic (framework-agnostic)
  tracker.ts          Session tracking, flushing, idle handling, alarms, status
  interception.ts     Rule evaluation, navigation interception, BLOCK/ALLOW delivery
  quick-actions.ts    Popup quick actions (block/allow/override current site)
  state.ts            In-memory ephemeral state (sessions, blockedTabs, ...)
db/                   Dexie data layer; one module per store
  dexie.ts            Database class and versioned schema migrations
  types.ts            All persisted entity types
views/options/        Settings page app (statistics, rules, modes, settings, debug)
components/           Shared Vue components (overlay, forms, stats, debug panel)
composables/          Reusable Vue state logic (rules, modes, stats, settings, ...)
utils/
  matcher.ts          Rule matching (domain / glob / regex, schedule, daily limit)
  messaging.ts        Typed message protocol between surfaces and the worker
  domain.ts           URL → domain extraction, internal-URL detection
  constants.ts        Preset modes and their rule definitions
  i18n.ts             Runtime locale state and the t() helper
i18n/locales/         UI strings: en.json (source), zh-CN.json
public/icon/          icon.svg (tracked source); *.png are generated, untracked
scripts/              Repo scripts (icon rasterization, smoke tests)
```

## Architecture Rules

These invariants exist because specific bugs were fixed here. Preserve them.

- **The service worker owns all state.** Popup, options, and content scripts
  are thin clients that communicate through the typed messages in
  `utils/messaging.ts`. Do not read/write IndexedDB directly from UI surfaces.
- **Startup gating.** `entrypoints/background.ts` wraps every event/message
  handler in `afterReady(...)`: handlers must not touch session state until
  `initializeDatabase()` + `startupTracking()` have resolved, or a handler
  firing during startup would see empty maps and corrupt state.
- **Content-script handover.** After an extension reload, old content scripts
  in open pages are orphaned (dead `chrome.runtime` channel).
  `entrypoints/content/index.ts` uses a probe-and-handover protocol so a
  re-injected script takes over only when the previous instance is dead, and
  `background/interception.ts` re-injects the script when BLOCK/ALLOW
  delivery finds no live receiver. Do not reintroduce a naive "already
  injected, bail out" guard.
- **The content script pulls; the worker pushes.** On startup the content
  script sends `EVALUATE_TAB`; the worker evaluates and replies with
  BLOCK/ALLOW. Re-evaluation also happens on tab/window switches, rule or
  mode changes, and override expiry.
- **Overlay commands may dismiss optimistically.** A temporary-allow click
  hides the local overlay immediately, then asks the worker to persist the
  override; the worker remains the source of truth and the next evaluation
  reconciles a failed request. Re-evaluation must cover both tracked sessions
  and `state.blockedTabs`, because a blocked tab may be visible without being
  tracked.
- **Debug logging is transition-only.** Block/allow debug events are logged
  only when a tab's enforcement state flips, never on every evaluation —
  the debug event log is a bounded ring and must not churn.
- **Time accounting.** Per-domain stats (`db/stats.ts`) aggregate flushed
  session time; `dailyTotals`/`hourlyTotals` measure wall-clock "any tab
  active" time so multi-window overlap never exceeds 24 h/day. Open counts
  record real tab opens and are attributed to the day the tab was opened —
  a session crossing midnight starts a new record with `openCount = 0`.
- **Exactly one mode is active at a time.** Rules belong to a mode; allow
  rules are exceptions that exempt a site from blocking rules within the
  same mode. Zen is only a preset composition of these primitives: a catch-all
  blocking rule plus allow exceptions, not a separate enforcement mechanism.
  Preset modes (`utils/constants.ts`) store i18n **keys** in their
  name/description fields and are localized at display time via
  `composables/useLabelDisplay.ts`.
- **Options page only.** The manifest uses `options_page`; the legacy
  `options_ui` key is deleted in the `build:manifestGenerated` hook in
  `wxt.config.ts`. Do not reintroduce the embedded options dialog.

## Generated Files — Never Commit

- `public/_locales/` — regenerated by `wxt.config.ts` from `i18n/locales/`
  on every config load (Chrome requires `_locales` for `__MSG_*__` manifest
  placeholders; `i18n/locales/` remains the source of truth).
- `public/icon/*.png` — rasterized from `public/icon/icon.svg` by
  `scripts/generate-icons.ts`, invoked from `wxt.config.ts` on every build.
  To change the logo, edit `icon.svg`, mirror the change in
  `components/BrandLogo.vue`, and rebuild.

## Conventions

- **Language: English everywhere** — code, comments, identifiers, commit
  messages, and docs. The only Chinese in the repo is
  `i18n/locales/zh-CN.json` and `README.zh-CN.md`.
- **i18n.** Every UI string lives in both `i18n/locales/en.json` and
  `zh-CN.json` under the same key; add keys to both files together. Adding a
  new language requires registering it in `utils/i18n.ts` and in
  `CHROME_LOCALE_FILES` in `wxt.config.ts` (Chrome directory naming, e.g.
  `zh_CN`).
- **Styling.** Tailwind utility classes, following the existing light,
  rounded, pill-shaped visual language (see `entrypoints/popup/App.vue` and
  `components/`). Do not add a component library.
- **Comments.** Write them only for non-obvious rationale, invariants, and
  bug-fix context — the existing codebase shows the expected style. Do not
  narrate what the code plainly does.
- **Commits.** Conventional Commits in English, e.g.
  `fix(content-script): recover orphaned tabs after extension reload`.
  Keep commits focused; update docs and comments that describe old behavior
  in the same change.
- **Dependencies.** Confirm a library is already in `package.json` before
  using it. New dependencies need a stated reason; match the existing
  versions and idioms.

## Testing

Automated coverage is currently the matcher smoke tests
(`scripts/matcher-smoke.test.ts`, run via `pnpm test`) plus type-check, lint,
and format gates. Behavior changes to tracking, interception, or the content
script must additionally be verified manually in a real browser session —
state the manual verification steps and results when handing off.
