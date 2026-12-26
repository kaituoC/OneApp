<template>
  <div ref="navRef" :class="['context-nav', { 'fade-left': !scrollAtStart, 'fade-right': !scrollAtEnd }]">
    <div class="nav-segment" role="radiogroup" :aria-label="`${groupLabel}工具`" @keydown="handleSegmentedKeydown">
      <button v-for="item in tools" :key="item.id" type="button" role="radio"
        :class="['nav-chip', { active: item.key === active && (!item.subKey || item.subKey === activeSub) }]"
        :aria-checked="item.key === active && (!item.subKey || item.subKey === activeSub)"
        :title="getNavigationTooltip(item)" @click="emitSelect(item.key, item.subKey)">
        <component :is="item.icon" :size="16" aria-hidden="true" />
        <span>{{ item.label }}</span>
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { handleSegmentedKeydown } from '../utils/segmentedControl.js'
import { getNavigationTooltip } from '../utils/navigation.js'

const props = defineProps({
  tools: { type: Array, required: true },
  active: { type: String, default: '' },
  activeSub: { type: String, default: '' },
  groupLabel: { type: String, default: '' }
})

const emit = defineEmits(['select'])

// 负载统一为 { key, subKey? }，与 handleNavSelect 语义一致
function emitSelect(key, subKey) {
  emit('select', subKey ? { key, subKey } : { key })
}

// 溢出渐变指示
const navRef = ref(null)
const scrollAtStart = ref(true)
const scrollAtEnd = ref(true)

let rafId = null
let resizeObserver = null

function updateScrollState() {
  const el = navRef.value
  if (!el) return
  scrollAtStart.value = el.scrollLeft <= 0
  scrollAtEnd.value = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1
}

function onScroll() {
  if (rafId) return
  rafId = requestAnimationFrame(() => {
    rafId = null
    updateScrollState()
  })
}

watch(() => [props.tools, props.active, props.activeSub], () => nextTick(() => {
  navRef.value?.querySelector('.active')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  updateScrollState()
}))

onMounted(() => {
  const el = navRef.value
  if (!el) return
  el.addEventListener('scroll', onScroll, { passive: true })
  resizeObserver = new ResizeObserver(updateScrollState)
  resizeObserver.observe(el)
  updateScrollState()
})

onUnmounted(() => {
  const el = navRef.value
  if (el) el.removeEventListener('scroll', onScroll)
  if (resizeObserver) resizeObserver.disconnect()
  if (rafId) cancelAnimationFrame(rafId)
})
</script>

<style scoped>
.context-nav {
  position: relative;
  flex: 0 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  overflow-y: hidden;
  padding-block: 4px;
  scrollbar-width: thin;
  /* context-bar 是窗口拖拽区，交互入口必须显式 no-drag */
  -webkit-app-region: no-drag;
}

.context-nav.fade-left::before,
.context-nav.fade-right::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  width: 24px;
  pointer-events: none;
  z-index: 1;
}

.context-nav.fade-left::before {
  left: 0;
  background: linear-gradient(to right, var(--topbar-bg), transparent);
}

.context-nav.fade-right::after {
  right: 0;
  background: linear-gradient(to left, var(--topbar-bg), transparent);
}

.nav-segment { display: flex; flex: none; gap: 4px; }
.nav-chip {
  min-height: 34px;
  padding: 6px 13px;
  color: var(--text-secondary);
  background: transparent;
  border-color: transparent;
  font-size: 13px;
  font-weight: 550;
  white-space: nowrap;
}
.nav-chip.active {
  background: var(--surface-raised);
  color: var(--text-primary);
  border-color: var(--border-color);
  box-shadow: 0 2px 5px var(--panel-shadow);
  font-weight: 700;
}
.nav-chip.active svg { color: var(--accent); }
@media (max-width: 900px) {
  .nav-chip { padding: 4px 9px; min-height: 31px; }
}
</style>
