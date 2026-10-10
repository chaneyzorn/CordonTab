import { defineContentScript } from 'wxt/sandbox';
import { createApp, h, reactive } from 'vue';
import BlockOverlay from '../../components/BlockOverlay.vue';
import styles from './styles.css?inline';
import type { Rule } from '../../db/types';
import type { BlockMessage, AllowMessage } from '../../utils/messaging';

const HOST_ID = 'cordontab-overlay-host';

interface OverlayState {
  visible: boolean;
  rule: Rule | null;
  domain: string;
  usedSeconds: number;
  limitSeconds?: number;
  modeName: string;
  reason: 'limit' | 'schedule' | 'always';
}

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',
  main(ctx) {
    // Prevent duplicate listeners when the content script is re-injected after
    // an extension reload. Clean up any stale overlay host from a previous run.
    if ((window as any).__CORDONTAB_CONTENT_SCRIPT) {
      document.getElementById(HOST_ID)?.remove();
      return;
    }
    (window as any).__CORDONTAB_CONTENT_SCRIPT = true;

    const overlayState = reactive<OverlayState>({
      visible: false,
      rule: null,
      domain: '',
      usedSeconds: 0,
      limitSeconds: undefined,
      modeName: '',
      reason: 'schedule',
    });

    let app: ReturnType<typeof createApp> | null = null;
    let host: HTMLElement | null = null;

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

      // Mount once; BLOCK messages only mutate reactive state so the overlay
      // DOM is never destroyed and re-created (which reset hover/focus state).
      app = createApp({
        render() {
          if (!overlayState.visible || !overlayState.rule) return null;
          return h(BlockOverlay, {
            rule: overlayState.rule,
            domain: overlayState.domain,
            usedSeconds: overlayState.usedSeconds,
            limitSeconds: overlayState.limitSeconds,
            modeName: overlayState.modeName,
            reason: overlayState.reason,
            overrideOptions: [5, 15, 30, 60],
            onClose: () => {
              chrome.runtime.sendMessage({ type: 'CLOSE_TAB' });
            },
            onOverride: (minutes: number) => {
              chrome.runtime.sendMessage({ type: 'OVERRIDE', minutes });
            },
          });
        },
      });
      app.mount(container);
    }

    function renderOverlay(message: BlockMessage) {
      ensureApp();
      overlayState.rule = message.rule;
      overlayState.domain = message.domain;
      overlayState.usedSeconds = message.usedSeconds;
      overlayState.limitSeconds = message.limitSeconds;
      overlayState.modeName = message.modeName;
      overlayState.reason = message.reason;
      overlayState.visible = true;
    }

    function removeOverlay() {
      overlayState.visible = false;
    }

    function destroyOverlay() {
      if (app) {
        app.unmount();
        app = null;
      }
      if (host) {
        host.remove();
        host = null;
      }
    }

    chrome.runtime.onMessage.addListener((message: BlockMessage | AllowMessage, _sender, sendResponse) => {
      if (message.type === 'BLOCK') {
        renderOverlay(message);
      } else if (message.type === 'ALLOW') {
        removeOverlay();
      }
      sendResponse({ ok: true });
      return true;
    });

    // Ask background to evaluate this tab and send back BLOCK / ALLOW
    chrome.runtime.sendMessage({ type: 'EVALUATE_TAB' }).catch(() => {
      // Background may not be ready yet
    });

    // Cleanup on content script unload
    ctx.onInvalidated(destroyOverlay);
  },
});
