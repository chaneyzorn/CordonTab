import { defineContentScript } from 'wxt/sandbox';
import { createApp } from 'vue';
import BlockOverlay from '../../components/BlockOverlay.vue';
import styles from './styles.css?inline';
import type { BlockMessage, AllowMessage } from '../../utils/messaging';

const HOST_ID = 'cordontab-overlay-host';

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

    let app: ReturnType<typeof createApp> | null = null;
    let host: HTMLElement | null = null;
    let shadowRoot: ShadowRoot | null = null;
    let container: HTMLElement | null = null;

    function ensureHost(): HTMLElement {
      if (host) return host;
      document.getElementById(HOST_ID)?.remove();
      host = document.createElement('div');
      host.id = HOST_ID;
      document.body.appendChild(host);

      shadowRoot = host.attachShadow({ mode: 'closed' });
      const style = document.createElement('style');
      style.textContent = styles;
      shadowRoot.appendChild(style);

      container = document.createElement('div');
      shadowRoot.appendChild(container);
      return host;
    }

    function renderOverlay(message: BlockMessage) {
      ensureHost();
      if (app) {
        app.unmount();
      }

      app = createApp(BlockOverlay, {
        rule: message.rule,
        domain: message.domain,
        usedSeconds: message.usedSeconds,
        limitSeconds: message.limitSeconds,
        overrideOptions: [5, 15, 30, 60],
        onClose: () => {
          chrome.runtime.sendMessage({ type: 'CLOSE_TAB' });
        },
        onOverride: (minutes: number) => {
          chrome.runtime.sendMessage({ type: 'OVERRIDE', minutes });
        },
      });
      app.mount(container!);
    }

    function removeOverlay() {
      if (app) {
        app.unmount();
        app = null;
      }
      if (host) {
        host.remove();
        host = null;
        shadowRoot = null;
        container = null;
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
    ctx.onInvalidated(removeOverlay);
  },
});
