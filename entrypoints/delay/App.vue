<template>
  <DelayGate
    :domain="domain"
    :seconds="seconds"
    :rule-name="ruleName"
    :mode-name="modeName"
    :used-seconds="usedSeconds"
    :limit-seconds="limitSeconds"
    @done="proceed"
  />
</template>

<script setup lang="ts">
import DelayGate from '../../components/DelayGate.vue';
import { sendMessage } from '../../utils/messaging';

const params = new URLSearchParams(location.search);
const fromUrl = params.get('from') || '';
const domain = params.get('domain') || '';
// Pass preset i18n keys through untranslated: DelayGate and RuleInfoCard
// resolve them reactively, after the locale override has loaded from storage.
const ruleName = params.get('rule') || '';
const modeName = params.get('mode') || '';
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
