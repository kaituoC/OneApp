<template>
  <AppDialog :open="Boolean(request)" :title="`${request?.label || '目标工具'} 已有输入`" width="580px" @close="emit('choose', 'cancel')">
    <p v-if="request?.pair">将原文放入 A，处理结果放入 B，并立即对比。可在对比页撤销这次替换。</p>
    <p v-else>选择如何接收这次发送的内容。源工具中的输入和结果会保留。</p>
    <div v-if="request?.existing" class="transfer-preview"><span>{{ request.pair ? '文本 A' : '目标当前内容' }} · {{ request.existing.length.toLocaleString() }} 字符（完整内容）</span><pre>{{ request.existing }}</pre></div>
    <div v-if="request?.existingRight" class="transfer-preview"><span>文本 B · {{ request.existingRight.length.toLocaleString() }} 字符</span><pre>{{ request.existingRight }}</pre></div>
    <template #footer>
      <button data-dialog-focus @click="emit('choose','cancel')">取消</button>
      <button v-if="!request?.pair" :disabled="appendTooLarge" :title="appendTooLarge ? '追加后超过字符限制' : ''" @click="emit('choose','append')">追加到末尾</button>
      <button class="primary" @click="emit('choose','replace')">{{ request?.pair ? '替换并对比' : '替换输入' }}</button>
    </template>
  </AppDialog>
</template>
<script setup>
import { computed } from 'vue'
import AppDialog from './AppDialog.vue'
import { TRANSFER_LIMIT } from '../composables/useSendTo.js'
const props = defineProps({ request: { type: Object, default: null } })
const emit = defineEmits(['choose'])
const appendTooLarge = computed(() => props.request && props.request.existing.length + props.request.content.length + 1 > TRANSFER_LIMIT)
</script>
<style scoped>
p{margin-bottom:18px;font-size:13px;line-height:1.7;color:var(--text-secondary)}
.transfer-preview{padding:14px;background:var(--surface-subtle);border-radius:8px;font-size:11px;color:var(--text-muted)}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.8 var(--font-mono);margin-top:8px;color:var(--text-primary);max-height:22vh;overflow:auto}
</style>
