<template>
  <DelayGate
    :domain="domain"
    :seconds="seconds"
    :rule-name="ruleLabel"
    :mode-name="modeLabel"
    :used-seconds="usedSeconds"
    :limit-seconds="limitSeconds"
    @done="proceed"
  />
</template>

<script setup lang="ts">
import DelayGate from '../../components/DelayGate.vue';
import { displayName } from '../../utils/i18n';
import { sendMessage } from '../../utils/messaging';

const params = new URLSearchParams(location.search);
const fromUrl = params.get('from') || '';
const domain = params.get('domain') || '';
const ruleLabel = displayName(params.get('rule') || '');
const modeLabel = displayName(params.get('mode') || '');
const seconds = Number(params.get('seconds') || 10);
const usedSeconds = Number(params.get('used') || 0);
const limitSeconds = params.get('limit') ? Number(params.get('limit')) : undefined;

async function proceed() {
  if (!fromUrl) return;
  // Register the one-shot pass before navigating back, otherwise the
  // navigation interception would bounce us right back to this gate.
  await sendMessage({ type: 'DELAY_PASSED', url: fromUrl }).catch(() => {});
  location.replace(fromUrl);
}
</script>
