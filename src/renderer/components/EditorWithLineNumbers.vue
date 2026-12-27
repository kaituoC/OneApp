<template>
  <div class="editor-wrapper" :class="{ 'wrap-lines': wrap }" :style="{ fontSize: fontSize + 'px' }">
    <div class="line-numbers" ref="lineNumbersRef" :style="{ paddingBottom: 16 + horizontalScrollbarHeight + 'px' }">
      <div
        v-for="line in visibleNumbers"
        :key="line"
        class="line-number" :style="{height:(lineHeights[line-1] || fontSize*1.6) + 'px'}"
      >{{ line }}</div>
    </div>
    <textarea
      ref="textareaRef"
      v-model="content"
      class="editor-textarea"
      :placeholder="placeholder"
      :aria-label="label || (readonly ? '输出结果' : placeholder || '文本输入')"
      :wrap="wrap ? 'soft' : 'off'"
      :readonly="readonly"
      :style="{ fontSize: fontSize + 'px' }"
      @scroll="onScroll"
      @input="emit('update:modelValue', content)"
      spellcheck="false"
    ></textarea>
    <div v-if="wrap" ref="mirrorRef" class="line-mirror" aria-hidden="true" :style="{ width: mirrorWidth + 'px' }"><div v-for="(line, index) in lines" :key="index">{{ line || '\u200b' }}</div></div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'

const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: '' },
  readonly: { type: Boolean, default: false },
  label: {type:String,default:''},
  wrap: {type:Boolean,default:true},
  fontSize: { type: Number, default: 14 }
})

const emit = defineEmits(['update:modelValue', 'scroll'])

const content = ref(props.modelValue)
const textareaRef = ref(null)
const lineNumbersRef = ref(null)
const mirrorRef = ref(null)
const mirrorWidth = ref(0)
const lineHeights = ref([])
const horizontalScrollbarHeight = ref(0)
const lines = computed(() => content.value.split('\n'))
const lineCount = computed(() => lines.value.length)
const firstLine = ref(0), pageLines = ref(80)
const visibleNumbers = computed(() => {
  if (props.wrap) return lineCount.value
  const count = Math.max(0, Math.min(pageLines.value, lineCount.value - firstLine.value))
  return Array.from({ length: count }, (_, i) => firstLine.value + i + 1)
})
const requestMeasure = globalThis.requestAnimationFrame ?? (callback => setTimeout(callback, 0))
const cancelMeasure = globalThis.cancelAnimationFrame ?? clearTimeout
let resizeObserver
let measureFrame = null
let disposed = false

function scheduleMeasure() {
  if (disposed || measureFrame !== null) return
  measureFrame = requestMeasure(async () => {
    measureFrame = null
    const textarea = textareaRef.value
    if (disposed || !textarea) return
    const style = getComputedStyle(textarea)
    horizontalScrollbarHeight.value = Math.max(0, textarea.offsetHeight - textarea.clientHeight - parseFloat(style.borderTopWidth || 0) - parseFloat(style.borderBottomWidth || 0))
    if (!props.wrap || !textarea.clientWidth) {
      lineHeights.value = []
    } else {
      mirrorWidth.value = Math.max(1, textarea.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight))
      await nextTick()
      if (disposed || !mirrorRef.value) return
      lineHeights.value = [...mirrorRef.value.children].map(el => el.getBoundingClientRect().height)
    }
    await nextTick()
    if (!disposed) syncLineScroll()
  })
}
watch([content, () => props.fontSize, () => props.wrap], scheduleMeasure, { flush: 'post' })
onMounted(() => {
  scheduleMeasure()
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(scheduleMeasure)
    resizeObserver.observe(textareaRef.value)
  }
})
onUnmounted(() => {
  disposed = true
  resizeObserver?.disconnect()
  if (measureFrame !== null) cancelMeasure(measureFrame)
})

// 同步滚动
function syncLineScroll() {
  if (lineNumbersRef.value && textareaRef.value) {
    const top = textareaRef.value.scrollTop
    if (props.wrap) {
      lineNumbersRef.value.scrollTop = top
      lineNumbersRef.value.style.paddingTop = ''
    } else {
      const height = parseFloat(getComputedStyle(textareaRef.value).lineHeight) || props.fontSize * 1.6
      firstLine.value = Math.max(0, Math.floor(top / height) - 2)
      pageLines.value = Math.ceil(textareaRef.value.clientHeight / height) + 6
      lineNumbersRef.value.style.paddingTop = (16 + firstLine.value * height) + 'px'
      nextTick(() => { if (lineNumbersRef.value) lineNumbersRef.value.scrollTop = top })
    }
  }
}
function onScroll() {
  syncLineScroll()
  emit('scroll')
}

// 监听外部值变化
watch(() => props.modelValue, (val) => {
  content.value = val
})

// 暴露 textarea 引用给父组件
defineExpose({ textareaRef })
</script>

<style scoped>
.editor-wrapper {
  position: relative;
  min-width:0;
  min-height:0;
  display: flex;
  flex: 1;
  overflow: hidden;
  background: var(--surface);
}

.line-numbers {
  width: 48px;
  min-width: 48px;
  background: var(--surface-subtle);
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: inherit;
  line-height: 1.6;
  padding: 16px 0;
  overflow: hidden;
  text-align: right;
  user-select: none;
  border-right: 1px solid var(--border-subtle);
}

.line-number {
  padding-right: 12px;
  opacity: 0.85;
}

.editor-textarea {
  flex: 1;
  min-width:0;
  background: var(--surface);
  color: var(--text-primary);
  border: none;
  resize: none;
  padding: 16px;
  outline: none;
  overflow: auto;
}

.editor-textarea, .line-mirror {
  font-family: var(--font-mono);
  font-size: inherit;
  line-height: 1.6;
  letter-spacing: normal;
  word-spacing: normal;
  tab-size: 8;
  white-space: pre;
  overflow-wrap: normal;
  word-break: normal;
}

.wrap-lines .editor-textarea, .wrap-lines .line-mirror {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.editor-textarea::placeholder {
  color: var(--text-faint);
}

.editor-textarea[readonly] {
  background: var(--bg-secondary);
}
.line-mirror { position: absolute; visibility: hidden; pointer-events: none; left: 0; top: 0; }
.line-mirror > div { min-height: 1.6em; }
.editor-textarea:focus-visible{box-shadow:inset 0 0 0 2px var(--accent-border)}
</style>
