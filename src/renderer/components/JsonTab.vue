<template>
  <div class="json-tab tool-page">
    <div class="toolbar tool-command-bar">
      <button
        v-for="action in modeActions"
        :key="action.key"
        :class="{ primary: action.primary }"
        @click="runAction(action.key)"
      ><component :is="actionIcon(action.key)" :size="15" aria-hidden="true" />{{ action.label }}</button>
      <button
        v-if="mode === 'json'"
        :aria-expanded="jsonPathOpen"
        aria-controls="jsonpath-bar"
        @click="jsonPathOpen = !jsonPathOpen"
      >JSONPath 查询</button>
      <button class="wrap-toggle" :aria-pressed="wrapLines" @click="wrapLines = !wrapLines" title="仅改变显示，不修改原文"><WrapText :size="15" aria-hidden="true" />自动换行</button>
    </div>
    <div v-if="mode === 'json' && jsonPathOpen" id="jsonpath-bar" class="jsonpath-bar">
      <label for="jsonpath-expression">JSONPath</label>
      <input
        id="jsonpath-expression"
        v-model="jsonPathExpression"
        type="text"
        spellcheck="false"
        placeholder="$.items[0].name 或 $..id"
        @keydown.enter="runAction('jsonpath')"
      />
      <button class="primary" @click="runAction('jsonpath')">查询</button>
    </div>

    <div class="content tool-workspace tool-grid-split">
      <div class="panel tool-panel">
        <div class="panel-header tool-panel-header">
          <span class="tool-panel-title"><FileInput :size="15" aria-hidden="true" />{{ inputTitle }}</span>
          <span class="tool-panel-actions">
            <span class="tool-panel-meta">{{ input.length.toLocaleString() }} 字符</span>
            <button v-if="canUndo" @click="undo">撤销输入操作</button>
          </span>
        </div>
        <EditorWithLineNumbers
          v-model="input"
          :font-size="fontSize"
          :placeholder="inputPlaceholder"
          :label="inputTitle"
          :wrap="wrapLines"
        />
      </div>
      <div class="panel tool-panel">
        <div class="panel-header tool-panel-header">
          <span class="tool-panel-title"><FileOutput :size="15" aria-hidden="true" />{{ outputTitle }}</span>
          <span class="tool-panel-actions">
            <span v-if="input || hasResult" :class="['tool-status-chip', hasError ? 'error' : hasResult ? 'success' : '']" role="status" aria-live="polite">
              {{ resultStatus }}
            </span>
            <button v-if="output && !validationOnly && !hasError && !resultStale" class="compare-original" @click="compareOriginal(input, output)" title="对比原文" aria-label="对比原文"><GitCompareArrows :size="14" /><span>对比原文</span></button>
            <button @click="copyResult" :disabled="!output || hasError || resultStale">复制</button>
            <OverflowMenu v-if="output && !hasError && !resultStale" label="发送到" :items="sendTargets" @select="handleSendTo" />
            <button @click="clearAll" :disabled="!input && !hasResult">清空</button>
          </span>
        </div>
        <div v-if="hasError" class="tool-error-message" role="alert">{{ statusMessage }}</div>
        <div v-if="!input && !hasResult" class="example">
          <component :is="modeIcon" :size="34" :stroke-width="1.5" aria-hidden="true" />
          <strong>{{ modeActions[0].label }}后的内容会显示在这里</strong>
          <button @click="runExample"><Play :size="13" aria-hidden="true" />运行示例</button>
        </div>
        <div v-else-if="tablePreview" class="csv-preview-wrap">
          <table class="csv-preview-table">
            <thead>
              <tr>
                <th v-for="(header, headerIndex) in tablePreview.headers" :key="headerIndex">{{ header }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, rowIndex) in tablePreview.rows" :key="rowIndex">
                <td v-for="(cell, cellIndex) in row" :key="`${rowIndex}-${cellIndex}`">{{ cell }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else-if="jsonPathMatches.length" class="jsonpath-result-layout">
          <div class="jsonpath-result-list" aria-label="JSONPath 查询结果">
            <div
              v-for="(match, matchIndex) in jsonPathMatches"
              :key="`${match.path}-${matchIndex}`"
              class="jsonpath-result-item"
            >
              <span class="jsonpath-result-index">{{ matchIndex + 1 }}</span>
              <span class="jsonpath-result-path">{{ match.path }}</span>
              <span class="jsonpath-result-summary">{{ match.summary }}</span>
            </div>
          </div>
          <EditorWithLineNumbers
            v-model="output"
            :font-size="fontSize"
            :wrap="wrapLines"
            readonly
            :class="{ 'error-output': hasError }"
          />
        </div>
        <EditorWithLineNumbers
          v-else
          :label="outputTitle"
          v-model="output"
          :font-size="fontSize"
          :wrap="wrapLines"
          readonly
          :class="{ 'error-output': hasError }"
        />
      </div>
    </div>

    <div v-if="copyMessage" role="status" aria-live="polite" class="tool-copy-toast">{{ copyMessage }}</div>
  </div>
</template>

<script setup>
import { GitCompareArrows } from 'lucide-vue-next'
import { computed, ref, watch, nextTick } from 'vue'
import { ArrowRightLeft, CheckCheck, FileInput, FileOutput, ListTree, Minimize2, Play, Table2, WrapText, Unlink } from 'lucide-vue-next'
import { SUB_TOOLS } from '../utils/navigation.js'
import {
  formatJSON,
  minifyJSON,
  validateJSON,
  unescapeJSON,
  jsonToYAML,
  yamlToJSON,
  validateYAML
} from '../utils/jsonHelper.js'
import {
  csvToJson,
  jsonToCsv,
  previewCsvTable
} from '../utils/csvHelper.js'
import {
  formatSQL,
  minifySQL,
  formatXML,
  minifyXML
} from '../utils/formatHelper.js'
import { queryJSONPath } from '../utils/jsonPathHelper.js'
import EditorWithLineNumbers from './EditorWithLineNumbers.vue'
import OverflowMenu from './OverflowMenu.vue'
import { useInputUndo } from '../composables/useInputUndo.js'
import { useCopyToast } from '../composables/useCopyToast.js'
import { useToolResult } from '../composables/useToolResult.js'
import { useRegisterInput, useSendTo, getSendTargets, usePendingInput } from '../composables/useSendTo.js'

const props = defineProps({
  fontSize: { type: Number, default: 14 },
  // 子工具由左侧 nav 驱动（JSON/YAML/CSV/SQL/XML）
  subTool: { type: String, default: 'json' }
})

const mode = ref(props.subTool)
watch(
  () => props.subTool,
  (next) => {
    if (next && next !== mode.value) setMode(next)
  }
)

const input = ref('')
const wrapLines = ref(true)
const jsonPathExpression = ref('$')
const inputUndo = useInputUndo([input,jsonPathExpression], mode)
const {canUndo,undo} = inputUndo
const jsonPathOpen = ref(false)
const jsonPathMatches = ref([])
const tablePreview = ref(null)
const { output, statusMessage, hasError, reset, setSuccess, setError } = useToolResult()
const { copyMessage, copyToClipboard } = useCopyToast()

const { sendTo, compareOriginal } = useSendTo()
const sendTargets = computed(() => getSendTargets('json', props.subTool))

function handleSendTo(key) {
  if (hasError.value || resultStale.value) return
  const [tabKey, subKey] = key.split('/')
  sendTo(tabKey, output.value, subKey || undefined)
}

const pendingInput = usePendingInput()
watch(pendingInput, (val) => {
  if (val && val.tabKey === 'json') {
    nextTick(() => {
      inputUndo.replace([input], () => { input.value = val.content })
      pendingInput.value = null
    })
  }
}, { immediate: true })

const ACTIONS = {
  json: [
    { key: 'format', label: '格式化', primary: true },
    { key: 'minify', label: '压缩' },
    { key: 'validate', label: '校验' },
    { key: 'unescape', label: '去除转义' },
    { key: 'to-yaml', label: '转 YAML' }
  ],
  yaml: [
    { key: 'to-json', label: '转 JSON', primary: true },
    { key: 'validate-yaml', label: '校验' }
  ],
  csv: [
    { key: 'csv-to-json', label: 'CSV 转 JSON', primary: true },
    { key: 'json-to-csv', label: 'JSON 转 CSV' },
    { key: 'preview-csv', label: '表格预览' }
  ],
  sql: [
    { key: 'format-sql', label: '格式化', primary: true },
    { key: 'minify-sql', label: '压缩' }
  ],
  xml: [
    { key: 'format-xml', label: '格式化', primary: true },
    { key: 'minify-xml', label: '压缩' }
  ]
}

const examples = {
  json: '{"project":"OneApp","items":[{"name":"Editor","id":1},{"name":"Time","id":2}]}',
  yaml: 'project: OneApp\ntools:\n  - Editor\n  - Time',
  csv: 'id,name\n1,Editor\n2,Time',
  sql: 'select name,count(*) as total from tools group by name order by total desc',
  xml: '<tools><tool id="1">Editor</tool><tool id="2">Time</tool></tools>'
}
const modeIcon = computed(() => SUB_TOOLS.json.find(item => item.key === mode.value)?.icon)
function actionIcon(key) {
  if (key.startsWith('format')) return ListTree
  if (key.startsWith('minify')) return Minimize2
  if (key.startsWith('validate')) return CheckCheck
  if (key === 'unescape') return Unlink
  if (key === 'preview-csv') return Table2
  return ArrowRightLeft
}
function runExample() {
  if (input.value || hasResult.value) return
  inputUndo.replace([input], () => { input.value = examples[mode.value] })
  runAction(modeActions.value[0].key)
}

const inputTitle = computed(() => `${mode.value.toUpperCase()} 输入`)
const outputTitle = computed(() => {
  if (tablePreview.value) return 'CSV 表格预览'
  if (mode.value === 'json') return 'JSON / YAML 输出'
  if (mode.value === 'yaml') return 'YAML / JSON 输出'
  if (mode.value === 'csv') return 'CSV / JSON 输出'
  return `${mode.value.toUpperCase()} 输出`
})
const inputPlaceholder = computed(() =>
  ({
    json: '在此粘贴 JSON 内容...',
    yaml: '在此粘贴 YAML 内容...',
    csv: '在此粘贴 CSV 内容，或粘贴 JSON 对象数组后转 CSV...',
    sql: '在此粘贴 SQL 内容...',
    xml: '在此粘贴 XML 内容...'
  }[mode.value])
)
const modeActions = computed(() => ACTIONS[mode.value])
const hasResult = computed(() => Boolean(output.value || tablePreview.value || jsonPathMatches.value.length || statusMessage.value))
const validationOnly = ref(false)
const resultStatus = computed(() => {
  if (resultStale.value) return '待更新'
  if (hasError.value) return '错误'
  if (hasResult.value) return '就绪'
  return input.value ? '选择操作' : '等待输入'
})

function runAction(action) {
  validationOnly.value = action === 'validate' || action === 'validate-yaml'
  processedInput.value = input.value
  processedExpression.value = action === 'jsonpath' ? jsonPathExpression.value : null
  const handlers = {
    format: doFormat,
    minify: doMinify,
    validate: doValidate,
    unescape: doUnescape,
    'to-yaml': doJsonToYaml,
    jsonpath: doJsonPathQuery,
    'to-json': doYamlToJson,
    'validate-yaml': doValidateYaml,
    'csv-to-json': doCsvToJson,
    'json-to-csv': doJsonToCsv,
    'preview-csv': doPreviewCsv,
    'format-sql': doFormatSql,
    'minify-sql': doMinifySql,
    'format-xml': doFormatXml,
    'minify-xml': doMinifyXml
  }
  handlers[action]?.()
}

const modeDrafts = new Map()
const processedInput = ref('')
const processedExpression = ref(null)
const resultStale = computed(() => hasResult.value && (input.value !== processedInput.value || (processedExpression.value !== null && jsonPathExpression.value !== processedExpression.value)))
function snapshotMode() {
  return { validationOnly: validationOnly.value, input: input.value, output: output.value, wrapLines: wrapLines.value, statusMessage: statusMessage.value, hasError: hasError.value, jsonPathMatches: jsonPathMatches.value, tablePreview: tablePreview.value, expression: jsonPathExpression.value, processedInput: processedInput.value, processedExpression: processedExpression.value }
}
useRegisterInput('json', sub => sub === mode.value ? input.value : modeDrafts.get(sub)?.input || '')
function setMode(nextMode) {
  modeDrafts.set(mode.value, snapshotMode())
  mode.value = nextMode
  const saved = modeDrafts.get(nextMode) || {}
  validationOnly.value = !!saved.validationOnly
  wrapLines.value = saved.wrapLines ?? true
  input.value = saved.input || ''; output.value = saved.output || ''; statusMessage.value = saved.statusMessage || ''; hasError.value = saved.hasError || false
  jsonPathMatches.value = saved.jsonPathMatches || []; tablePreview.value = saved.tablePreview || null
  jsonPathExpression.value = saved.expression || '$'; processedInput.value = saved.processedInput || ''
  processedExpression.value = saved.processedExpression ?? null
}

function doFormat() {
  const result = formatJSON(input.value)
  handleResult(result)
}

function doMinify() {
  const result = minifyJSON(input.value)
  handleResult(result)
}

function doValidate() {
  const result = validateJSON(input.value)
  handleResult(result)
}

function doUnescape() {
  const result = unescapeJSON(input.value)
  handleResult(result)
}

function doJsonToYaml() {
  const result = jsonToYAML(input.value)
  handleResult(result)
}

function doJsonPathQuery() {
  const result = queryJSONPath(input.value, jsonPathExpression.value)
  handleResult(result)
  jsonPathMatches.value = result.success ? result.matches || [] : []
}

function doYamlToJson() {
  const result = yamlToJSON(input.value)
  handleResult(result)
}

function doValidateYaml() {
  const result = validateYAML(input.value)
  handleResult(result)
}

function doCsvToJson() {
  const result = csvToJson(input.value)
  handleResult(result)
}

function doJsonToCsv() {
  const result = jsonToCsv(input.value)
  handleResult(result)
}

function doPreviewCsv() {
  const result = previewCsvTable(input.value)
  if (result.success) {
    tablePreview.value = result.table
    setSuccess('', result.message)
  } else {
    tablePreview.value = null
    setError(result.displayMessage)
  }
}

function doFormatSql() {
  handleResult(formatSQL(input.value))
}

function doMinifySql() {
  handleResult(minifySQL(input.value))
}

function doFormatXml() {
  handleResult(formatXML(input.value))
}

function doMinifyXml() {
  handleResult(minifyXML(input.value))
}

function handleResult(result, successMessage = '处理成功') {
  tablePreview.value = null
  jsonPathMatches.value = []
  if (result.success) {
    setSuccess(result.result || result.message, result.message || successMessage)
  } else {
    setError(result.displayMessage)
  }
}

async function copyResult() {
  if (hasError.value || resultStale.value) return
  if (output.value && await copyToClipboard(output.value)) {
    statusMessage.value = '已复制到剪贴板'
  }
}

function clearAll() {
  inputUndo.replace([input,jsonPathExpression], () => { input.value = ''; jsonPathExpression.value = '$' })
  reset()
  jsonPathMatches.value = []
  tablePreview.value = null
}
</script>

<style scoped>
.wrap-toggle[aria-pressed="true"] {
  color: var(--accent);
  background: var(--accent-soft);
  border-color: var(--accent-border);
}
.json-tab {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.jsonpath-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  margin-bottom: 12px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-secondary);
}
.jsonpath-bar label {
  flex: 0 0 auto;
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 600;
}
.jsonpath-bar input {
  flex: 1;
  min-width: 0;
  padding: 7px 9px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  color: var(--text-primary);
  background: var(--bg-primary);
  font-family: var(--font-mono);
  font-size: 12px;
}
.jsonpath-bar input:focus {
  border-color: var(--accent);
  outline: none;
  box-shadow: var(--focus-ring);
}
.content {
  flex: 1;
  overflow: hidden;
  gap: 14px;
}
.wrap-toggle { margin-left: auto; }
.example {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  color: var(--text-muted);
  background: var(--surface);
  font-size: 13px;
}
.example > svg { color: var(--accent); }
.example strong { font-weight: 500; }
.example button { color: var(--accent); border-color: var(--accent-border); background: var(--accent-soft); }
@media (max-width: 950px) {
  .toolbar button { padding-inline: 8px; }
  .toolbar button svg { display: none; }
}
.panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.error-output .editor-textarea {
  color: var(--error) !important;
}
.csv-preview-wrap {
  flex: 1;
  overflow: auto;
  border-radius: var(--radius-sm);
  background: var(--bg-primary);
}
.jsonpath-result-layout {
  display: flex;
  flex: 1;
  min-height: 0;
  flex-direction: column;
  background: var(--bg-primary);
}
.jsonpath-result-list {
  flex: 0 0 auto;
  max-height: 136px;
  overflow: auto;
  border-bottom: 1px solid var(--border-subtle);
  background: var(--bg-secondary);
}
.jsonpath-result-item {
  display: grid;
  grid-template-columns: 32px minmax(160px, 1fr) minmax(120px, 1fr);
  gap: 8px;
  align-items: center;
  padding: 7px 10px;
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: 12px;
  border-bottom: 1px solid var(--border-subtle);
}
.jsonpath-result-item:last-child {
  border-bottom: none;
}
.jsonpath-result-index {
  color: var(--text-muted);
  text-align: right;
}
.jsonpath-result-path,
.jsonpath-result-summary {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.jsonpath-result-path {
  color: var(--accent);
}
.jsonpath-result-summary {
  color: var(--text-primary);
}
.csv-preview-table {
  width: max-content;
  min-width: 100%;
  border-collapse: collapse;
  font-family: var(--font-mono);
  font-size: 12px;
}
.csv-preview-table th,
.csv-preview-table td {
  max-width: 280px;
  padding: 7px 9px;
  border: 1px solid var(--border-subtle);
  text-align: left;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.csv-preview-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  color: var(--text-primary);
  background: var(--bg-tertiary);
}
@media (max-width: 760px) {
  .content {
    overflow: auto;
  }

  .panel {
    min-height: 280px;
  }
}
.compare-original { color: var(--accent); background: var(--accent-soft); border-color: var(--accent-border); }
@media (max-width: 1120px) { .compare-original span { display: none; } }
</style>
