# CordonTab Privacy Policy

Effective date: October 8, 2026

## Overview

CordonTab is a browser extension that helps you track time spent on websites and block distracting sites based on rules and modes.

## Data Collection

CordonTab does **not** collect, transmit, or share any personal data.

All information — including browsing time, domain names, rules, modes, and settings — is stored **locally** on your device using:

- `chrome.storage.local`
- IndexedDB (via the Dexie library)

No data leaves your device, and no analytics or telemetry are used.

## Permissions

The extension requests the following permissions solely for local functionality:

- **tabs**: To read the URL of the active tab for time tracking and blocking.
- **storage**: To persist rules, modes, and statistics locally.
- **alarms**: To periodically aggregate time usage in the background.
- **idle**: To pause tracking when the user is away from the computer.
- **host permissions (`http://*/*`, `https://*/*`)**: To inject the blocking overlay on any website configured by the user.

## Third Parties

CordonTab does not communicate with any external servers or third-party services.

## Changes

This policy may be updated if the extension's functionality changes. The latest version will always be available with the extension package.

## Contact

For questions about this privacy policy, please contact the developer through the Chrome Web Store support channel.
