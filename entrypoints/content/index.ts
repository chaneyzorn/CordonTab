import { defineContentScript } from 'wxt/sandbox';
import { createApp, h, reactive } from 'vue';
import BlockOverlay from '../../components/BlockOverlay.vue';
import WarnBanner from '../../components/WarnBanner.vue';
import styles from './styles.css?inline';
import type { Rule } from '../../db/types';
import type { BlockMessage, AllowMessage } from '../../utils/messaging';

const HOST_ID = 'cordontab-overlay-host';
const PREHIDE_ID = 'cordontab-prehide';
const PROBE_EVENT = 'cordontab:probe';
const PONG_KEY = '__CORDONTAB_PONG';
const WARN_DISMISS_MS = 6000;
// Safety net: never leave the page hidden if the background is slow or asleep.
const PREHIDE_TIMEOUT_MS = 1200;

interface InterceptionState {
  action: 'overlay' | 'warn' | null;
  rule: Rule | null;
  domain: string;
  usedSeconds: number;
  limitSeconds?: number;
  modeName: string;
  reason: 'limit' | 'schedule' | 'always';
  allowOverride: boolean;
}

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_start',
  main(ctx) {
    // Handover protocol for re-injection after an extension reload. The old
    // script left in the page is orphaned (its chrome.runtime channel is dead,
    // so it can no longer receive BLOCK/ALLOW); only a script whose runtime
    // channel is alive answers the probe. If the previous instance is alive
    // this is a genuine duplicate injection and we bail out; otherwise we
    // remove its stale artifacts and take over.
    // Hostile pages (and their anti-fraud scripts) may patch or delete
    // crypto.randomUUID on the shared window.crypto object — x.com does this.
    // The id only needs page-local uniqueness, so fall back gracefully.
    const instanceId =
      crypto.randomUUID?.() ?? `ct-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    if ((window as any).__CORDONTAB_CONTENT_SCRIPT) {
      (window as any)[PONG_KEY] = undefined;
      window.dispatchEvent(new Event(PROBE_EVENT));
      if ((window as any)[PONG_KEY]) return;
      document.getElementById(HOST_ID)?.remove();
      document.getElementById(PREHIDE_ID)?.remove();
    }
    (window as any).__CORDONTAB_CONTENT_SCRIPT = instanceId;
    window.addEventListener(PROBE_EVENT, () => {
      try {
        if (chrome.runtime?.id) (window as any)[PONG_KEY] = instanceId;
      } catch {
        // Orphaned contexts may throw when touching chrome APIs; stay silent.
      }
    });

    // Hide the page until the background decides whether this navigation is
    // intercepted, so blocked content never flashes on screen. Only applies to
    // fresh loads; re-injection into an already-rendered page must not hide it.
    let prehideStyle: HTMLStyleElement | null = null;
    if (document.readyState === 'loading') {
      prehideStyle = document.createElement('style');
      prehideStyle.id = PREHIDE_ID;
      prehideStyle.textContent = 'html { visibility: hidden !important; }';
      (document.head || document.documentElement).appendChild(prehideStyle);
    }

    function releasePrehide(): void {
      prehideStyle?.remove();
      prehideStyle = null;
    }
    const prehideTimer = setTimeout(releasePrehide, PREHIDE_TIMEOUT_MS);

    const interception = reactive<InterceptionState>({
      action: null,
      rule: null,
      domain: '',
      usedSeconds: 0,
      limitSeconds: undefined,
      modeName: '',
      reason: 'schedule',
      allowOverride: true,
    });

    // warn fires once per rule per page load; repeated BLOCK messages from
    // periodic re-evaluation must not re-trigger it.
    const shownWarnRuleIds = new Set<string>();
    let warnDismissTimer: ReturnType<typeof setTimeout> | undefined;

    let app: ReturnType<typeof createApp> | null = null;
    let host: HTMLElement | null = null;

    // At document_start there is no <body> yet; defer mounting until it exists.
    function withBody(cb: () => void): void {
      if (document.body) cb();
      else document.addEventListener('DOMContentLoaded', cb, { once: true });
    }

    function ensureApp(): void {
      if (app) return;
      document.getElementById(HOST_ID)?.remove();
      host = document.createElement('div');
      host.id = HOST_ID;
      document.body.appendChild(host);

      const shadowRoot = host.attachShadow({ mode: 'closed' });
      const style = document.createElement('style');
      style.textContent = styles;
      shadowRoot.appendChild(style);

      const container = document.createElement('div');
      shadowRoot.appendChild(container);

      // Mount once; BLOCK messages only mutate reactive state so the UI
      // DOM is never destroyed and re-created (which reset hover/focus state).
      app = createApp({
        render() {
          if (!interception.action || !interception.rule) return null;
          if (interception.action === 'overlay') {
            return h(BlockOverlay, {
              rule: interception.rule,
              domain: interception.domain,
              usedSeconds: interception.usedSeconds,
              limitSeconds: interception.limitSeconds,
              modeName: interception.modeName,
              reason: interception.reason,
              overrideOptions: [5, 15, 30, 60],
              allowOverride: interception.allowOverride,
              onClose: () => {
                chrome.runtime.sendMessage({ type: 'CLOSE_TAB' });
              },
              onOverride: (minutes: number) => {
                // The click is user feedback first: hide immediately, then let
                // the worker persist the override and re-evaluate in the
                // background. A failed request is recovered by the next
                // evaluation instead of leaving the overlay stuck.
                interception.action = null;
                void chrome.runtime
                  .sendMessage({ type: 'OVERRIDE', minutes, url: window.location.href })
                  .catch(() => {});
              },
            });
          }
          if (interception.action === 'warn') {
            return h(WarnBanner, {
              rule: interception.rule,
              domain: interception.domain,
              usedSeconds: interception.usedSeconds,
              limitSeconds: interception.limitSeconds,
              onDismiss: () => dismissWarn(),
            });
          }
          return null;
        },
      });
      app.mount(container);
    }

    function fillFromMessage(message: BlockMessage): void {
      interception.rule = message.rule;
      interception.domain = message.domain;
      interception.usedSeconds = message.usedSeconds;
      interception.limitSeconds = message.limitSeconds;
      interception.modeName = message.modeName;
      interception.reason = message.reason;
      interception.allowOverride = message.allowOverride !== false;
    }

    function dismissWarn(): void {
      if (interception.action === 'warn') interception.action = null;
      if (warnDismissTimer) {
        clearTimeout(warnDismissTimer);
        warnDismissTimer = undefined;
      }
    }

    function handleBlock(message: BlockMessage): void {
      const rule = message.rule;
      if (!rule) {
        releasePrehide();
        return;
      }

      if (rule.action === 'warn') {
        releasePrehide();
        if (shownWarnRuleIds.has(rule.id)) return;
        shownWarnRuleIds.add(rule.id);
        fillFromMessage(message);
        withBody(() => {
          ensureApp();
          interception.action = 'warn';
          warnDismissTimer = setTimeout(dismissWarn, WARN_DISMISS_MS);
        });
        return;
      }

      if (rule.action === 'overlay') {
        fillFromMessage(message);
        withBody(() => {
          ensureApp();
          interception.action = 'overlay';
          // Reveal the page only once the blurring overlay is in place.
          releasePrehide();
        });
        return;
      }

      // block/redirect are enforced at navigation level; nothing to render.
      releasePrehide();
    }

    function handleAllow(): void {
      dismissWarn();
      interception.action = null;
      releasePrehide();
    }

    chrome.runtime.onMessage.addListener((message: BlockMessage | AllowMessage, _sender, sendResponse) => {
      if (message.type === 'BLOCK') {
        handleBlock(message);
      } else if (message.type === 'ALLOW') {
        handleAllow();
      }
      sendResponse({ ok: true });
      return true;
    });

    // Ask background to evaluate this tab and send back BLOCK / ALLOW
    chrome.runtime.sendMessage({ type: 'EVALUATE_TAB' }).catch(() => {
      releasePrehide();
    });

    // Cleanup on content script unload
    ctx.onInvalidated(() => {
      clearTimeout(prehideTimer);
      releasePrehide();
      if (warnDismissTimer) clearTimeout(warnDismissTimer);
      if (app) {
        app.unmount();
        app = null;
      }
      if (host) {
        host.remove();
        host = null;
      }
    });
  },
});
