<template>
  <div class="diff-tab tool-page" @keydown="shortcut">
    <div class="toolbar tool-command-bar">
      <button
        v-if="!showDiff && !busy"
        class="primary"
        @click="compare"
        :disabled="!textA && !textB"
      ><GitCompareArrows :size="15" aria-hidden="true" />对比</button>
      <button v-else-if="busy" @click="reset">取消对比</button>
      <button v-else class="primary" @click="editTexts">编辑内容</button>
      <button @click="loadFileA">加载文件A</button>
      <button @click="loadFileB">加载文件B</button>
      <button @click="swapTexts"><ArrowLeftRight :size="15" aria-hidden="true" />交换</button>
      <button v-if="canUndo" @click="undo">撤销输入操作</button>
      <button @click="clearAll">清空全部</button>
      <div class="toolbar-separator"></div>
      <div class="mode-toggle tool-segmented" role="radiogroup" aria-label="差异结果视图" @keydown="handleSegmentedKeydown">
        <button
          role="radio"
          :aria-checked="viewMode === 'split'"
          :class="{ active: viewMode === 'split' }"
          :disabled="!showDiff"
          @click="viewMode = 'split'"
          title="并排对比"
        >并排</button>
        <button
          role="radio"
          :aria-checked="viewMode === 'unified'"
          :class="{ active: viewMode === 'unified' }"
          :disabled="!showDiff"
          @click="viewMode = 'unified'"
          title="统一差异"
        >统一</button>
      </div>
      <span v-if="busy" role="status">正在对比…</span>
      <button v-else-if="!showDiff" :aria-pressed="wrap" @click="wrap = !wrap">{{ wrap ? '自动换行' : '不换行' }}</button>
    </div>

    <div v-if="error" class="tool-error-message" role="alert">{{ error }}</div>
    <div v-if="showDiff" class="diff-summary">
      <span class="tool-status-chip success">新增 +{{ result.stats.added }}</span>
      <span class="tool-status-chip error">删除 -{{ result.stats.removed }}</span>
      <span class="tool-status-chip warning">修改 ~{{ result.stats.modified }}</span>
      <span v-if="result.limited" class="summary-mode">不同内容过多，已合并为一处</span>
      <div v-if="result.changes.length" class="change-nav">
        <button v-if="result.split.length > 10" class="fold" :aria-pressed="fold" @click="fold = !fold">
          <ListCollapse :size="14" />{{ fold ? '展开全部' : '折叠相同行' }}
        </button>
        <button aria-label="上一处差异" title="上一处差异 (Shift+F7)" @click="jump(-1)"><ArrowUp :size="14" /></button>
        <button class="location" title="定位当前差异" aria-live="polite" @click="viewport.reveal()">
          第 {{ active + 1 }} / {{ result.changes.length }} 处
        </button>
        <button aria-label="下一处差异" title="下一处差异 (F7)" @click="jump(1)"><ArrowDown :size="14" /></button>
      </div>
      <span v-else role="status">两侧内容一致</span>
    </div>

    <div class="main-area tool-workspace">
      <!-- 输入区域 -->
      <div v-if="!showDiff" class="input-area">
        <div class="panel tool-panel">
          <div class="panel-header tool-panel-header">
            <span class="tool-panel-title"><FileMinus2 :size="16" aria-hidden="true" />文本 A (原文)</span>
            <button
              class="panel-clear-button"
              title="只清空文本 A"
              aria-label="清空文本 A"
              @click="clearSide('A')"
            >清空此侧</button>
          </div>
          <EditorWithLineNumbers
            ref="editorARef"
            v-model="textA" label="对比文本 A"
            :font-size="fontSize" :wrap="wrap"
            placeholder="输入或加载文本 A..."
          />
        </div>
        <div class="panel tool-panel">
          <div class="panel-header tool-panel-header">
            <span class="tool-panel-title"><FilePlus2 :size="16" aria-hidden="true" />文本 B (新文)</span>
            <button
              class="panel-clear-button"
              title="只清空文本 B"
              aria-label="清空文本 B"
              @click="clearSide('B')"
            >清空此侧</button>
          </div>
          <EditorWithLineNumbers
            ref="editorBRef"
            v-model="textB" label="对比文本 B"
            :font-size="fontSize" :wrap="wrap"
            placeholder="输入或加载文本 B..."
          />
        </div>
      </div>

      <DiffViewport v-else ref="viewport" :result="result" :mode="viewMode" :active="active" :fold="fold" :font-size="fontSize" />
    </div>
  </div>
</template>

<script setup>
import { ArrowDown, ArrowUp, ArrowLeftRight, GitCompareArrows, FileMinus2, FilePlus2, ListCollapse } from 'lucide-vue-next'
import { useInputUndo } from '../composables/useInputUndo.js'
import { computed, nextTick, ref, watch } from 'vue'
import DiffViewport from './DiffViewport.vue'
import { useLineComparison } from '../composables/useLineComparison.js'
import { readFile, openFile } from '../utils/fileHelper.js'
import { handleSegmentedKeydown } from '../utils/segmentedControl.js'
import EditorWithLineNumbers from './EditorWithLineNumbers.vue'
import { useRegisterInput, usePendingInput } from '../composables/useSendTo.js'

const props = defineProps({
  fontSize: { type: Number, default: 14 },
  workDir: { type: String, default: '' }
})

const textA = ref('')
const textB = ref('')
const inputUndo = useInputUndo([textA,textB])
const {canUndo,undo:undoInput} = inputUndo
const { result, busy, error, showDiff, reset, compare } = useLineComparison(textA, textB)
const viewMode = ref('split')
const fold = ref(false), wrapOverride = ref(null)
// 长文件默认使用固定行高，跳过逐行换行测量。手动选择始终优先。
const wrap = computed({
  get: () => wrapOverride.value ?? (textA.value.split('\n', 1001).length <= 1000 && textB.value.split('\n', 1001).length <= 1000),
  set: value => { wrapOverride.value = value }
})
const active = ref(0), viewport = ref(null)
const editorARef = ref(null), editorBRef = ref(null)
watch(result, value => {
  active.value = 0
  fold.value = false
  if (value) nextTick(() => viewport.value?.focus())
})
function shortcut(event) {
  if (event.isComposing) return
  if (event.key === 'F7' && result.value?.changes.length) {
    event.preventDefault()
    jump(event.shiftKey ? -1 : 1)
  } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !busy.value && !showDiff.value && (textA.value || textB.value)) {
    event.preventDefault()
    compare()
  }
}
function jump(step) {
  const count = result.value.changes.length
  active.value = (active.value + count + step) % count
  if (count === 1) viewport.value.reveal()
}
function undo() { reset(); undoInput() }

useRegisterInput('diff', side => side === 'right' ? textB.value : textA.value)
const pendingInput = usePendingInput()
watch(pendingInput, val => {
  if (val?.tabKey !== 'diff') return
  reset()
  pendingInput.value = null
  if (val.pair) {
    inputUndo.replace([textA, textB], () => { textA.value = val.content; textB.value = val.right })
    compare()
  } else {
    const right = val.subKey === 'right'
    const field = right ? textB : textA
    inputUndo.replace([field], () => { field.value = val.content })
    nextTick(() => (right ? editorBRef : editorARef).value?.textareaRef?.focus())
  }
}, { immediate: true })

function editTexts() {
  reset()
  nextTick(() => editorARef.value?.textareaRef?.focus())
}

async function loadSide(field) {
  try {
    const before = field.value
    const filePath = await openFile(props.workDir)
    if (!filePath) return
    const content = await readFile(filePath)
    if (field.value !== before) return
    const refresh = showDiff.value
    inputUndo.replace([field], () => { field.value = content })
    if (refresh) compare()
  } catch (cause) { error.value = cause.message }
}
function loadFileA() { return loadSide(textA) }
function loadFileB() { return loadSide(textB) }

function swapTexts() {
  const refresh = showDiff.value
  inputUndo.replace([textA,textB], () => { const temp = textA.value; textA.value = textB.value; textB.value = temp })
  if (refresh) compare()
}

function clearSide(side) {
  const targetEditor = side === 'A' ? editorARef : editorBRef
  const field = side === 'A' ? textA : textB
  inputUndo.replace([field], () => { field.value = '' })
  nextTick(() => targetEditor.value?.textareaRef?.focus())
}

function clearAll() {
  inputUndo.replace([textA,textB], () => { textA.value = ''; textB.value = '' })
  reset()
}
</script>

<style scoped>
.diff-tab {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.toolbar-separator {
  width: 1px;
  height: 20px;
  background: var(--border-color);
  margin: 0 8px;
}

.diff-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 0 0 10px;
  color: var(--text-muted);
}

.summary-mode {
  color: var(--text-muted);
  font-size: 12px;
}

.main-area {
  flex: 1;
  display: flex;
  overflow: hidden;
  min-height: 0;
}

.input-area {
  flex: 1;
  display: flex;
  gap: 12px;
  min-width: 0;
}

.panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.panel-clear-button {
  min-height: 24px;
  padding: 2px 8px;
  color: var(--text-muted);
  background: transparent;
  border-color: var(--border-subtle);
  font-size: 11px;
  font-weight: 600;
}

.panel-clear-button:hover:not(:disabled) {
  color: var(--error);
  border-color: var(--error);
  background: var(--error-soft);
}

.change-nav { display: flex; align-items: center; margin-left: auto; gap: 5px; }
.change-nav button { min-height: 28px; padding: 4px 8px; }
.change-nav .fold { margin-right: 6px; font-size: 12px; }
.change-nav .fold[aria-pressed=true] { background: var(--accent-soft); color: var(--accent); border-color: var(--accent-border); }
.change-nav .location { font-variant-numeric: tabular-nums; font-size: 12px; background: transparent; border-color: transparent; color: var(--accent); }
@media (max-width: 1000px) {
  .toolbar-separator { display: none; }
  .toolbar button { padding-inline: 8px; }
}
@media (max-width: 760px) {
  .input-area { flex-direction: column; }
  .panel { min-height: 0; }
}
</style>
