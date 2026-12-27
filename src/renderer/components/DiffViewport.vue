<template>
  <section ref="view" class="diff-results" :class="mode === 'split' ? 'split-view' : 'unified-view'"
    :style="{ '--row-height': rowHeight + 'px', '--diff-font': fontSize + 'px' }">
    <div v-for="side in sides" :key="side.key" class="diff-panel tool-panel" :class="side.key">
      <div class="diff-panel-header tool-panel-header">
        <span>{{ side.label }}</span>
        <span class="line-count">{{ side.count.toLocaleString() }} 行</span>
      </div>
      <div class="diff-panel-content" tabindex="0" :aria-label="side.label" @scroll="syncScroll">
        <div :style="{ paddingTop: start * rowHeight + 'px', paddingBottom: (rows.length - end) * rowHeight + 'px' }">
          <div v-for="(line, i) in side.lines" :key="start + i"
            :class="['diff-line', line.type, { current: activeRow === start + i }]">
            <span class="line-num">{{ line.lineNum || '' }}</span>
            <span class="line-prefix">{{ line.type === 'add' ? '+' : line.type === 'remove' ? '−' : ' ' }}</span>
            <span v-if="line.parts" class="line-text">{{ line.parts[0] }}<mark>{{ line.parts[1] }}</mark>{{ line.parts[2] }}</span>
            <span v-else class="line-text">{{ line.text || ' ' }}</span>
            <span v-if="line.trailing" class="trailing">末尾换行</span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { projectView, highlightLine } from '../utils/diffHelper.js'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps({
  result: { type: Object, required: true },
  mode: { type: String, required: true },
  fold: Boolean,
  active: { type: Number, required: true },
  fontSize: { type: Number, required: true }
})
const view = ref(null)
const scrollTop = ref(0), height = ref(720)
const rowHeight = computed(() => Math.ceil(props.fontSize * 1.6) + 4)
const projection = computed(() => projectView(props.result, props.mode, props.fold))
const rows = computed(() => projection.value.rows)
const activeRow = computed(() => projection.value.offsets[props.active])
const start = computed(() => Math.max(0, Math.floor(scrollTop.value / rowHeight.value) - 8))
const end = computed(() => Math.min(rows.value.length, Math.ceil((scrollTop.value + height.value) / rowHeight.value) + 8))
const sides = computed(() => {
  const slice = rows.value.slice(start.value, end.value)
  if (props.mode === 'unified') return [{ key: 'unified', label: '统一差异', count: rows.value.length, lines: slice }]
  return [
    { key: 'left', label: '原文', count: props.result.leftCount, lines: slice.map(row => highlightLine(row.left, row.right)) },
    { key: 'right', label: '新文', count: props.result.rightCount, lines: slice.map(row => highlightLine(row.right, row.left)) }
  ]
})
function panels() { return view.value.querySelectorAll('.diff-panel-content') }
const programmatic = new WeakMap()
function syncScroll({ currentTarget }) {
  const expected = programmatic.get(currentTarget)
  programmatic.delete(currentTarget)
  if (expected && expected.top === currentTarget.scrollTop && expected.left === currentTarget.scrollLeft) return
  scrollTop.value = currentTarget.scrollTop
  for (const other of panels()) {
    if (other === currentTarget) continue
    if (other.scrollTop !== currentTarget.scrollTop) other.scrollTop = currentTarget.scrollTop
    if (other.scrollLeft !== currentTarget.scrollLeft) other.scrollLeft = currentTarget.scrollLeft
    programmatic.set(other, { top: other.scrollTop, left: other.scrollLeft })
  }
}
function reveal() {
  const top = Math.max(0, ((activeRow.value ?? 0) - 4) * rowHeight.value)
  const contents = panels()
  contents.forEach(panel => { panel.scrollTop = top })
  scrollTop.value = contents[0]?.scrollTop || 0
}
watch([() => props.result, () => props.active, () => props.mode, () => props.fold, rowHeight], reveal, { flush: 'post' })
defineExpose({ reveal, focus: () => panels()[0]?.focus({ preventScroll: true }) })
let observer
onMounted(() => {
  reveal()
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.height) height.value = entry.contentRect.height
    })
    observer.observe(view.value)
  }
})
onUnmounted(() => observer?.disconnect())
</script>

<style scoped>
.diff-results { flex: 1; min-width: 0; display: flex; gap: 12px; overflow: hidden; }
.diff-panel { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.line-count { color: var(--text-muted); font-size: 12px; font-variant-numeric: tabular-nums; }
.diff-panel-content { flex: 1; overflow: auto; overflow-anchor: none; font: var(--diff-font)/var(--row-height) var(--font-mono); }
.diff-line { display: flex; height: var(--row-height); min-width: max-content; white-space: pre; }
.line-num, .line-prefix, .trailing { user-select: none; }
.line-num { width: 7ch; text-align: right; color: var(--text-muted); font-size: 12px; }
.line-prefix { width: 3ch; text-align: center; font-weight: 700; }
.line-text { padding-right: 16px; tab-size: 8; }
.trailing { font-size: 11px; opacity: .8; }
.add { background: var(--diff-add); color: var(--success); }
.remove { background: var(--diff-remove); color: var(--error); }
.gap { user-select: none; color: var(--text-muted); background: var(--surface-subtle); font: 12px/var(--row-height) var(--font-ui); }
.line-text mark { color: inherit; background: color-mix(in srgb, currentColor 16%, transparent); border-radius: 3px; }
.empty { background: var(--surface-subtle); }
.current { box-shadow: inset 3px 0 var(--accent); }
@media (max-width: 760px) {
  .diff-results { flex-direction: column; }
  .diff-panel { min-height: 0; }
}
</style>
