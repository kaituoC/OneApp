<template>
  <AppDialog :open="isOpen" title="搜索工具" width="600px" initial-focus="input" dismiss-on-backdrop @close="isOpen = false">
    <template #lead><div class="search-field"><Search :size="20" /><input ref="input" v-model="query" placeholder="搜索工具、操作，或输入 +1天" aria-label="工具关键词" role="combobox" aria-autocomplete="list" aria-controls="tool-options" :aria-expanded="isOpen" :aria-activedescendant="results[index] ? 'tool-option-' + index : undefined" @keydown="onKeydown" /></div></template>
    <div ref="resultsRef" class="search-results" role="listbox" id="tool-options" aria-label="匹配的工具与网址">
      <p class="search-caption" aria-live="polite">{{ query ? '搜索结果' : '全部工具' }} · {{ results.length }}</p>
      <button v-for="(item, i) in results" :key="item.id" :title="item.url" role="option" :aria-selected="i === index" :id="'tool-option-' + i" :class="['search-result', { selected: i === index }]" @click="select(item)" @focus="index = i">
        <component :is="item.icon" :size="18" /><span>{{ item.label }}</span><small>{{ item.groupLabel }}</small><ArrowUpRight :size="15" />
      </button>
      <p v-if="!results.length" class="search-empty">没有匹配的工具或网址</p>
    </div>
    <template #footer><span class="search-footer">↑ ↓ 选择 · Enter 打开 · Esc 关闭</span></template>
  </AppDialog>
</template>
<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { Search, ArrowUpRight, Globe2 } from 'lucide-vue-next'
import { displayUrl, searchLinks } from '../../shared/portal.js'
import AppDialog from './AppDialog.vue'
import { searchTools, SEARCH_ENTRIES } from '../utils/navigation.js'
import { timeSearchCommand } from '../utils/timeArithmetic.js'
const props = defineProps({ directory: Object })
const emit = defineEmits(['select', 'visit'])
const isOpen = ref(false), resultsRef = ref(null), input = ref(null), query = ref(''), index = ref(0)
const results = computed(() => {
  const command = timeSearchCommand(query.value)
  if (!command) {
    const tools = searchTools(query.value)
    if (!props.directory || !query.value.trim()) return tools
    const websites = searchLinks(props.directory, query.value).map(link => ({
      id: 'portal/link/' + link.id, linkId: link.id, icon: Globe2,
      label: link.name, url: displayUrl(link.url),
      groupLabel: (link.parent?.name || '网站') + ' · ' + (link.url.startsWith('http:') ? 'HTTP ' : '') + new URL(link.url).host
    }))
    return [...tools, ...websites]
  }
  const task = SEARCH_ENTRIES.find(item => item.id === 'time/offset')
  return [{
    ...task, command, groupLabel: task.label,
    label: `当前时间 ${command.sign > 0 ? '+' : '−'} ${command.duration}`
  }]
})
watch(query, () => { index.value = 0 })
function open() {
  if (isOpen.value || document.querySelector('dialog[open]')) return
  query.value = ''; index.value = 0
  isOpen.value = true
}
function select(item) {
  if (item.linkId) emit('visit', item.linkId)
  else emit('select', { key: item.key, subKey: item.subKey, command: item.command })
  isOpen.value = false
}
function onKeydown(e) {
  if (e.isComposing) return
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    index.value = Math.max(0, Math.min(results.value.length - 1, index.value + (e.key === 'ArrowDown' ? 1 : -1)))
    nextTick(() => resultsRef.value.querySelector('.selected')?.scrollIntoView({ block: 'nearest' }))
  } else if (e.key === 'Enter' && results.value[index.value]) {
    e.preventDefault(); select(results.value[index.value])
  }
}
defineExpose({ open })
</script>
<style scoped>
.search-field{display:flex;align-items:center;gap:12px;padding:17px;border-bottom:1px solid var(--border-color)}
.search-field input{flex:1;min-width:0;border:0;background:transparent;outline:0;padding:7px}
.search-results{padding:10px}
.search-caption,.search-footer{font-size:11px;color:var(--text-muted);padding:8px 12px}
.search-result{width:100%;display:flex;gap:12px;border:0;background:transparent;padding:12px;text-align:left;justify-content:flex-start}
.search-result small{margin-left:auto;color:var(--text-muted)}
.search-result span { overflow-wrap: anywhere; }
.search-result small { max-width: 53%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.search-result small, .search-result svg { flex: none; }
.search-result.selected{background:var(--accent-soft);color:var(--accent)}
.search-empty{padding:26px 12px;color:var(--text-muted);font-size:13px}
.search-footer{padding:0;}
</style>
