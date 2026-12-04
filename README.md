<p align="center">
  <img src="./public/icon/icon.svg" alt="CordonTab logo" width="112" />
</p>

<h1 align="center">CordonTab</h1>

<p align="center">
  <strong>English</strong> | <a href="./README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/cordontab/fmmncgfdiocoddfgoemhemmhmildiign"><strong>Install from the Chrome Web Store</strong></a>
</p>

CordonTab is a Chrome extension that helps you understand and control how you
spend time in the browser, similar to Screen Time on iOS. It measures how long
you spend on each website and how often you open it, and it can intervene with
rules that you organize into switchable modes. All data stays on your device.

## Screenshots

<p align="center">
  <img src="https://github.com/user-attachments/assets/1326b846-55a6-4114-ad7c-ad4da6040804" alt="Popup with quick actions" width="320" /><br />
  <sub>Popup — quick actions for the current site</sub>
</p>

<p align="center">
  <img src="https://github.com/user-attachments/assets/8960b6e4-3204-47ec-976a-a5e6b2ae970a" alt="Block page shown when a rule intervenes" width="360" /><br />
  <sub>Block page — shown when a blocking rule intervenes</sub>
</p>

<p align="center">
  <img src="https://github.com/user-attachments/assets/aa75e90d-9e06-44a4-8b86-0c0ea2738fd7" alt="Usage statistics dashboard" width="840" /><br />
  <sub>Usage statistics — hourly chart and domain ranking</sub>
</p>

<p align="center">
  <img src="https://github.com/user-attachments/assets/538cc185-e3c9-42e1-bfc6-41f4bec589cc" alt="Modes list" width="840" /><br />
  <sub>Modes — switchable rule groups</sub>
</p>

<p align="center">
  <img src="https://github.com/user-attachments/assets/3896357d-edbd-42ff-ac7b-fec2c1e094f3" alt="Mode detail with blocking rules" width="840" /><br />
  <sub>Mode detail — blocking and allow rules</sub>
</p>

## Features

- **Local time tracking.** CordonTab records the daily usage time and open
  count of every domain you visit, and it stores everything locally in
  IndexedDB. Nothing is ever uploaded.
- **Accurate timing.** The tracker follows the active tab of every window
  (optionally only the focused one), pauses when your machine is idle or
  locked, bridges short interruptions, and survives service worker restarts
  without losing data.
- **Wall-clock totals.** In addition to per-domain sums, a separate daily and
  hourly total measures the actual elapsed time with any tab active, so
  parallel windows never inflate your daily total beyond 24 hours.
- **Rule-based intervention.** Rules match sites by domain, glob, or regular
  expression, and they can be limited to specific days and time windows or to
  a daily time budget. Each rule applies one of several actions: a blurred
  overlay, a hard block page, a redirect, a countdown delay gate, a warning
  banner, or an allow exception that exempts a site from other rules.
- **Modes.** Rules are grouped into modes such as the built-in Work, Leisure,
  Focus, and Zen presets, and you can create your own. Zen demonstrates the
  whitelist model: a catch-all rule blocks every site, while allow rules create
  exceptions. Exactly one mode is active at a time, so switching contexts is a
  single click.
- **Quick actions from the popup.** You can block the current site, add it to
  an always-allow list, or grant a temporary override with a live countdown,
  all without opening the settings page.
- **Informative blocking overlay.** When a rule intervenes, the overlay shows
  the active mode, the reason, and how much of your daily budget you have
  already used, and it offers to close the tab or allow a few more minutes.
- **Statistics.** The dashboard shows an hourly chart for today, daily charts
  for the last 7, 30, or 90 days, and a domain ranking with comparison bars
  for both usage time and open counts.
- **Debug panel.** An optional debug view exposes the live tracking state of
  every window and a detailed event log, which makes the timing behavior
  transparent and verifiable.

## Localization

CordonTab currently ships in English and 简体中文. More languages are very
welcome — if you would like to see your language supported, please let me know
in an [issue](https://github.com/chaneyzorn/CordonTab/issues).

## Privacy

CordonTab is local-only: all browsing data is stored in your browser's
IndexedDB, no analytics or telemetry exist, and uninstalling the extension
removes all of its data. See [PRIVACY.md](./PRIVACY.md) for the full policy.

## Tech Stack

- [WXT](https://wxt.dev/) — Web extension framework (Manifest V3)
- [Vue 3](https://vuejs.org/) — UI framework
- [TypeScript](https://www.typescriptlang.org/) — Type safety
- [Tailwind CSS](https://tailwindcss.com/) — Styling
- [Dexie.js](https://dexie.org/) — IndexedDB wrapper

## Development

```bash
# Install dependencies
pnpm install

# Start the development build with hot reload
pnpm dev
```

Then load the `.output/chrome-mv3/` directory as an unpacked extension in
Chrome (see below).

Useful scripts:

```bash
pnpm compile        # Type-check with vue-tsc
pnpm lint           # Lint with oxlint
pnpm format:check   # Check formatting with oxfmt
pnpm test           # Run the matcher smoke tests
```

## Build

```bash
pnpm build          # Production build into .output/chrome-mv3/
pnpm zip            # Package the build as a zip for store submission
```

## Install

Install CordonTab from the [Chrome Web Store](https://chromewebstore.google.com/detail/cordontab/fmmncgfdiocoddfgoemhemmhmildiign).

To load a development build manually:

1. Open `chrome://extensions/`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the `.output/chrome-mv3/` directory.

On the very first install, CordonTab opens its settings page with a welcome
card that explains the preset modes and rules, so the enabled presets never
surprise you.

## License

CordonTab is licensed under the [GNU General Public License v3.0](LICENSE).
Derivative works — including republished extensions — must remain open source
under the same license.
