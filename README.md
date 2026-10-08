# CordonTab

A Chrome extension that tracks time spent per tab and domain locally, and blocks distracting websites based on rules and modes.

## Features

- **Local time tracking**: Tracks daily usage time and open counts per domain, all stored on your device.
- **Rule-based blocking**: Block sites by domain, glob, or regex, with optional time windows and daily limits.
- **Modes**: Quickly switch between presets (Work / Leisure / Focus) or create custom rule sets.
- **Blocking overlay**: A full-screen overlay is injected on blocked pages with options to close the tab or allow a few more minutes.
- **Bilingual UI**: Supports English and Simplified Chinese.

## Tech Stack

- [WXT](https://wxt.dev/) — Chrome extension framework
- [Vue 3](https://vuejs.org/) — UI framework
- [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Dexie.js](https://dexie.org/) — IndexedDB wrapper

## Development

```bash
# Install dependencies
pnpm install

# Start development mode
pnpm dev
```

Then load the `.output/chrome-mv3/` directory as an unpacked extension in Chrome.

## Build

```bash
pnpm build        # Build extension
pnpm zip          # Generate a zip for Chrome Web Store
```

## Load in Chrome

1. Open `chrome://extensions/`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `.output/chrome-mv3/`.

## Privacy

All data is stored locally in your browser. No data is uploaded to any server.

See [privacy-policy.md](./privacy-policy.md) for details.
