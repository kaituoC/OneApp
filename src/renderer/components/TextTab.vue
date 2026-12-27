<template>
  <div class="text-tab tool-page">
    <section class="work-area tool-workspace" :style="{ fontSize: fontSize + 'px' }">
      <div class="toolbar tool-command-bar">
        <label class="text-operation">处理方式 <select aria-label="文本处理方式" :value="tool" @change="emit('select-sub-tool', $event.target.value)"><option value="case">大小写 / 命名风格</option><option value="sort">排序</option><option value="dedupe">去重</option></select></label>
        <template v-if="tool === 'case'">
          <button class="primary" @click="runCase('upper')">大写</button>
          <button @click="runCase('lower')">小写</button>
          <button @click="runCase('camel')">camelCase</button>
          <button @click="runCase('snake')">snake_case</button>
          <OverflowMenu label="更多转换" :items="caseSecondaryActions" @select="runCase" />
        </template>
        <template v-else-if="tool === 'sort'">
          <button class="primary" @click="runSort('asc')">A-Z</button>
          <button @click="runSort('desc')">Z-A</button>
        </template>
        <template v-else-if="tool === 'dedupe'">
          <button class="primary" @click="runDedupe">按行去重</button>
        </template>
      </div>

      <div class="content">
        <div class="panel tool-panel">
          <div class="panel-header tool-panel-header">
            <span class="tool-panel-title"><FileInput :size="15" aria-hidden="true" />输入文本</span>
            <span class="tool-panel-actions">
              <span class="tool-panel-meta">{{ stats.characters.toLocaleString() }} 字符 · {{ stats.words.toLocaleString() }} 词 · {{ stats.lines.toLocaleString() }} 行</span>
              <button v-if="canUndo" @click="undo">撤销输入操作</button>
            </span>
          </div>
          <EditorWithLineNumbers
            v-model="input" label="输入文本"
            :font-size="fontSize"
            placeholder="在此粘贴待处理文本..."
          />
        </div>

        <div class="panel tool-panel">
          <div class="panel-header tool-panel-header">
            <span class="tool-panel-title"><FileOutput :size="15" aria-hidden="true" />{{ outputTitle }}</span>
            <span class="tool-panel-actions">
              <span :class="['tool-status-chip', hasError ? 'error' : output ? 'success' : '']" role="status" aria-live="polite">
                {{ resultStale ? '待更新' : statusChip }}
              </span>
              <button v-if="output && !hasError && !resultStale" class="compare-original" @click="compareOriginal(input, output)" title="对比原文" aria-label="对比原文"><GitCompareArrows :size="14" /><span>对比原文</span></button>
            <button @click="copyResult" :disabled="!output || hasError || resultStale">复制</button>
              <OverflowMenu v-if="output && !hasError && !resultStale" label="发送到" :items="sendTargets" @select="handleSendTo" />
              <button @click="clearAll" :disabled="!input && !output">清空</button>
            </span>
          </div>

          <div v-if="hasError" class="tool-error-message" role="alert">{{ statusMessage }}</div>
          <EditorWithLineNumbers
            v-model="output" label="输出结果"
            :font-size="fontSize"
            readonly
            :class="{ 'error-output': hasError }"
          />
          <div v-if="dedupeSummary && tool === 'dedupe'" class="result-summary">
            原始 {{ dedupeSummary.originalLines.toLocaleString() }} 行 ·
            保留 {{ dedupeSummary.remainingLines.toLocaleString() }} 行 ·
            移除 {{ dedupeSummary.removedLines.toLocaleString() }} 行
          </div>
        </div>
      </div>
      <div v-if="input" class="text-metrics">
        <span>UTF-8 &nbsp;{{ stats.bytes.toLocaleString() }} 字节</span>
        <span>非空行 &nbsp;{{ stats.nonEmptyLines.toLocaleString() }}</span>
      </div>
    </section>

    <div v-if="copyMessage" role="status" aria-live="polite" class="tool-copy-toast">{{ copyMessage }}</div>
  </div>
</template>

<script setup>
import { GitCompareArrows } from 'lucide-vue-next'
import { computed, ref, watch, nextTick } from 'vue'
import { FileInput, FileOutput } from 'lucide-vue-next'
import EditorWithLineNumbers from './EditorWithLineNumbers.vue'
import OverflowMenu from './OverflowMenu.vue'
import { useInputUndo } from '../composables/useInputUndo.js'
import { useCopyToast } from '../composables/useCopyToast.js'
import { useToolResult } from '../composables/useToolResult.js'
import { useRegisterInput, useSendTo, getSendTargets, usePendingInput } from '../composables/useSendTo.js'
import {
  getTextStats,
  convertTextCase,
  sortLines,
  dedupeLines
} from '../utils/textHelper.js'

const VALID_TOOLS = ['case', 'sort', 'dedupe']

const props = defineProps({
  fontSize: { type: Number, default: 14 },
  subTool: { type: String, default: 'case' }
})

const CASE_OPTIONS = [
  { key: 'upper', label: '大写' },
  { key: 'lower', label: '小写' },
  { key: 'title', label: '首字母大写' },
  { key: 'camel', label: 'camelCase' },
  { key: 'pascal', label: 'PascalCase' },
  { key: 'snake', label: 'snake_case' },
  { key: 'kebab', label: 'kebab-case' }
]
const caseSecondaryActions = CASE_OPTIONS
  .filter(option => !['upper', 'lower', 'camel', 'snake'].includes(option.key))

const emit = defineEmits(['select-sub-tool'])
const tool = ref(VALID_TOOLS.includes(props.subTool) ? props.subTool : 'case')
watch(
  () => props.subTool,
  (next) => {
    const value = VALID_TOOLS.includes(next) ? next : 'case'
    if (value !== tool.value) setTool(value)
  }
)
const input = ref('')
const inputUndo = useInputUndo([input], tool)
const {canUndo,undo} = inputUndo
const dedupeSummary = ref(null)
const { output, statusMessage, hasError, reset, setSuccess, setError } = useToolResult()
const { copyMessage, copyToClipboard } = useCopyToast()

const { sendTo, compareOriginal } = useSendTo()
const sendTargets = computed(() => getSendTargets('text', tool.value))

function handleSendTo(key) {
  if (hasError.value || resultStale.value) return
  const [tabKey, subKey] = key.split('/')
  sendTo(tabKey, output.value, subKey || undefined)
}

const pendingInput = usePendingInput()
watch(pendingInput, (val) => {
  if (val && val.tabKey === 'text') {
    nextTick(() => {
      inputUndo.replace([input], () => { input.value = val.content })
      pendingInput.value = null
    })
  }
}, { immediate: true })

const stats = ref({ characters: 0, words: 0, lines: 0, nonEmptyLines: 0, bytes: 0 })
let debounceTimer = null
watch(input, (val) => {
  if (!debounceTimer) stats.value = getTextStats(val)
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    stats.value = getTextStats(val)
    debounceTimer = null
  }, 150)
}, { immediate: true })

const outputTitle = '输出结果'
const statusChip = ref('待处理')
watch([hasError, output], () => {
  if (hasError.value) {
    statusChip.value = '错误'
  } else {
    statusChip.value = output.value ? '就绪' : '待处理'
  }
}, { immediate: true })

const resultDrafts = new Map()
const processedInput = ref('')
const resultStale = computed(() => !!output.value && input.value !== processedInput.value)
useRegisterInput('text', () => input.value)
function setTool(nextTool) {
  resultDrafts.set(tool.value, { output: output.value, status: statusMessage.value, error: hasError.value, summary: dedupeSummary.value, input: processedInput.value })
  tool.value = nextTool
  const saved = resultDrafts.get(nextTool) || {}
  output.value = saved.output || ''; statusMessage.value = saved.status || ''; hasError.value = saved.error || false
  dedupeSummary.value = saved.summary || null; processedInput.value = saved.input || ''
}

function runCase(type) {
  const result = convertTextCase(input.value, type)
  handleResult(result, '转换完成')
}

function runSort(direction) {
  const result = sortLines(input.value, direction)
  handleResult(result, direction === 'asc' ? '已按 A-Z 排序' : '已按 Z-A 排序')
}

function runDedupe() {
  const result = dedupeLines(input.value)
  dedupeSummary.value = result.summary
  handleResult(result, `去重完成，移除 ${result.summary.removedLines.toLocaleString()} 行`)
}

function handleResult(result, successMessage) {
  processedInput.value = input.value
  if (result.success) {
    setSuccess(result.result, successMessage)
  } else {
    setError(result.error)
    dedupeSummary.value = null
  }
}

async function copyResult() {
  if (hasError.value || resultStale.value) return
  if (output.value && await copyToClipboard(output.value)) {
    statusMessage.value = '已复制到剪贴板'
  }
}

function clearAll() {
  inputUndo.replace([input], () => { input.value = '' })
  reset()
  dedupeSummary.value = null
}
</script>

<style scoped>
.text-tab {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.work-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
}

.content {
  flex: 1;
  display: flex;
  gap: 12px;
  min-height: 0;
  overflow: hidden;
}

.panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.text-metrics { display: flex; gap: 20px; padding-top: 10px; font-size: 12px; color: var(--text-muted); font-variant-numeric: tabular-nums; }
.result-summary {
  flex: none;
  padding: 8px 10px;
  border-top: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  font-size: 12px;
}

.error-output .editor-textarea {
  color: var(--error) !important;
}

@media (max-width: 900px) {
  .text-tab {
    flex-direction: column;
  }
}

@media (max-width: 760px) {
  .content {
    flex-direction: column;
    overflow: auto;
  }

  .panel {
    flex: 0 0 280px;
  }
}
.compare-original { color: var(--accent); background: var(--accent-soft); border-color: var(--accent-border); }
@media (max-width: 1120px) { .compare-original span { display: none; } }
</style>
