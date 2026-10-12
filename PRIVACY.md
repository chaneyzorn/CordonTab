# Privacy Policy

**CordonTab** — last updated: 2026-10-12

## Summary

CordonTab is a local-first browser extension. All data it collects is stored
exclusively on your device and is never transmitted, shared, or sold.

## What data is collected

To provide its core features, CordonTab records locally on your device:

- **Browsing activity**: the URLs and domains of the tabs you visit, the time
  spent on each site, and per-site open counts.
- **Page titles**: used only to display readable names for special pages
  (e.g. other extensions' pages).
- **Your configuration**: rules, modes, temporary overrides, and settings you
  create.
- **Debug logs** (only when you explicitly enable debug mode): tab, window,
  and rule-enforcement events used to diagnose tracking behavior.

## Where the data lives

All of the above is stored in your browser's local IndexedDB and
`chrome.storage` under the extension's own storage area. Nothing ever leaves
your device:

- No analytics, telemetry, or crash reporting.
- No remote servers, accounts, or synchronization.
- No third-party services receive any of your data.

## Data retention and deletion

- Usage statistics are kept for 400 days and then automatically pruned.
- Event logs are kept for 90 days; debug logs are capped at 5,000 entries.
- **Uninstalling the extension removes all of its data.** Chrome deletes the
  extension's entire local storage (IndexedDB and `chrome.storage`) upon
  uninstall — no residue is left on your device.

## Permissions

| Permission                                | Why it is needed                                                   |
| ----------------------------------------- | ------------------------------------------------------------------ |
| `tabs`                                    | Know which tab is active to measure per-site time and open counts. |
| `storage`                                 | Persist your rules, modes, and statistics locally.                 |
| `alarms`                                  | Periodically flush in-progress timings to local storage.           |
| `idle`                                    | Pause timing when your machine is idle or locked.                  |
| `scripting`                               | Re-inject the blocking overlay after the extension reloads.        |
| `webNavigation`                           | Intercept navigations for block/redirect/delay rules.              |
| Host access (`http://*/*`, `https://*/*`) | Show blocking overlays and measure time on the sites you visit.    |

## Changes

Any changes to this policy will be published in this repository along with
the corresponding release.

## Contact

Questions or concerns: open an issue at
<https://github.com/chaneyzorn/CordonTab/issues>.
