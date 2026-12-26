<template>
  <div class="generator-tab tool-page">
    <section class="work-area tool-workspace" :style="{ fontSize: fontSize + 'px' }">
      <div class="content tool-grid-config-result">
        <div class="panel tool-panel config-panel">
          <div class="panel-header tool-panel-header">
            <span class="tool-panel-title"><component :is="activeTool.icon" :size="16" aria-hidden="true" />{{ activeTool.label }} 设置</span>
            <span class="tool-panel-meta">{{ activeTool.summary }}</span>
          </div>

          <div v-if="tool === 'uuid'" class="form-grid">
            <label class="field-row">
              <span>生成数量</span>
              <input v-model.number="uuidCount" type="number" min="1" max="1000" />
            </label>
            <p class="field-hint">支持 1-1000 个 UUID v4，批量结果每行一个。</p>
          </div>

          <div v-else-if="tool === 'password'" class="form-grid">
            <label class="field-row">
              <span>密码长度</span>
              <input v-model.number="passwordOptions.length" type="number" min="1" max="128" />
            </label>
            <div class="checkbox-grid">
              <label><input v-model="passwordOptions.useLowercase" type="checkbox" /> 小写字母</label>
              <label><input v-model="passwordOptions.useUppercase" type="checkbox" /> 大写字母</label>
              <label><input v-model="passwordOptions.useDigits" type="checkbox" /> 数字</label>
              <label><input v-model="passwordOptions.useSymbols" type="checkbox" /> 符号</label>
              <label><input v-model="passwordOptions.excludeSimilar" type="checkbox" /> 排除易混字符</label>
            </div>
          </div>

          <div v-else-if="tool === 'lorem'" class="form-grid">
            <label class="field-row">
              <span>生成类型</span>
              <select v-model="loremOptions.mode">
                <option value="words">词</option>
                <option value="sentences">句</option>
                <option value="paragraphs">段</option>
              </select>
            </label>
            <label class="field-row">
              <span>生成数量</span>
              <input v-model.number="loremOptions.count" type="number" min="1" :max="loremLimit" />
            </label>
            <p class="field-hint">{{ loremHint }}</p>
          </div>

          <div v-else class="form-grid">
            <label class="field-stack">
              <span>文本或 URL</span>
              <textarea
                v-model="qrOptions.text"
                rows="5"
                placeholder="输入要编码进二维码的文本或 URL"
              ></textarea>
            </label>
            <label class="field-row">
              <span>尺寸</span>
              <input v-model.number="qrOptions.size" type="number" min="128" max="1024" step="32" />
            </label>
            <label class="field-row">
              <span>纠错级别</span>
              <select v-model="qrOptions.errorCorrectionLevel">
                <option value="L">L</option>
                <option value="M">M</option>
                <option value="Q">Q</option>
                <option value="H">H</option>
              </select>
            </label>
            <p class="field-hint">尺寸范围 128-1024，纠错级别越高越耐遮挡但图案更密。</p>
          </div>
          <button class="primary generate" @click="runGenerate"><WandSparkles :size="16" aria-hidden="true" />生成</button>
        </div>

        <div :class="['panel', 'tool-panel', 'output-panel', { 'has-result': output || qrImage || hasError }]">
          <div class="panel-header tool-panel-header">
            <span class="tool-panel-title">生成结果</span>
            <span class="tool-panel-actions">
              <span :class="['tool-status-chip', hasError ? 'error' : output ? 'success' : '']" role="status" aria-live="polite">
                {{ statusChip }}
              </span>
              <button v-if="tool === 'qr'" @click="downloadQrPng" :disabled="!qrImage || hasError || resultStale">下载 PNG</button>
              <button v-if="tool === 'qr'" @click="copyQrPng" :disabled="!qrImage || hasError || resultStale">复制 PNG</button>
              <button v-else @click="copyResult" :disabled="!output || hasError">复制</button>
              <button @click="clearOutput" :disabled="!output && !statusMessage">清空</button>
            </span>
          </div>
          <div v-if="hasError" class="tool-error-message" role="alert">{{ statusMessage }}</div>
          <p v-if="tool !== 'qr' && output && optionsChanged" class="result-summary">上次生成结果；新配置用于下次生成</p>
          <div v-if="qrImage && !hasError" class="qr-preview">
            <p class="qr-source">已编码：{{ generatedQrSummary }}</p>
            <img :src="qrImage" alt="二维码预览" />
          </div>
          <EditorWithLineNumbers
            v-else-if="output"
            v-model="output"
            :font-size="fontSize"
            readonly
            :class="{ 'error-output': hasError }"
          />
          <div v-else-if="!hasError" class="tool-empty-state generator-empty">
            <component :is="activeTool.icon" :size="36" :stroke-width="1.5" aria-hidden="true" />
            <strong>{{ activeTool.label }} 预览</strong>
            <span>完成配置后点击“生成”，结果会显示在这里。</span>
          </div>
        </div>
      </div>
    </section>

    <div v-if="copyMessage" role="status" aria-live="polite" class="tool-copy-toast">{{ copyMessage }}</div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { FileText, KeyRound, QrCode, Shuffle, WandSparkles } from 'lucide-vue-next'
import EditorWithLineNumbers from './EditorWithLineNumbers.vue'
import { useCopyToast } from '../composables/useCopyToast.js'
import { useToolResult } from '../composables/useToolResult.js'
import {
  generateUuidV4,
  generatePassword,
  generateLorem,
  generateQrCode
} from '../utils/generatorHelper.js'

const props = defineProps({
  fontSize: { type: Number, default: 14 },
  // 子工具由左侧 nav 驱动（UUID/随机密码/Lorem/二维码）
  subTool: { type: String, default: 'uuid' }
})

const TOOLS = [
  { key: 'uuid', label: 'UUID', summary: 'v4 / 批量', icon: Shuffle },
  { key: 'password', label: '随机密码', summary: '长度 / 字符集', icon: KeyRound },
  { key: 'lorem', label: 'Lorem', summary: '词 / 句 / 段', icon: FileText },
  { key: 'qr', label: '二维码', summary: '文本 / PNG', icon: QrCode }
]

const LOREM_LIMITS = {
  words: 1000,
  sentences: 200,
  paragraphs: 50
}

const tool = ref(props.subTool)
watch(
  () => props.subTool,
  (next) => {
    if (next && next !== tool.value) setTool(next)
  }
)
const uuidCount = ref(1)
const passwordOptions = reactive({
  length: 16,
  useLowercase: true,
  useUppercase: true,
  useDigits: true,
  useSymbols: true,
  excludeSimilar: true
})
const loremOptions = reactive({
  mode: 'paragraphs',
  count: 1
})
const qrOptions = reactive({
  text: '',
  size: 256,
  errorCorrectionLevel: 'M'
})
const qrImage = ref('')
const { output, statusMessage, hasError, reset, setSuccess, setError } = useToolResult()
const { copyMessage, copyToClipboard, copyPngToClipboard } = useCopyToast()

const activeTool = computed(() => TOOLS.find((item) => item.key === tool.value) || TOOLS[0])
const loremLimit = computed(() => LOREM_LIMITS[loremOptions.mode] || 1)
const loremHint = computed(() => {
  if (loremOptions.mode === 'words') return '词数范围 1-1000。'
  if (loremOptions.mode === 'sentences') return '句数范围 1-200。'
  return '段数范围 1-50，每段包含 3 句。'
})
const generatedOptions = ref('')
const currentOptions = computed(() => JSON.stringify(tool.value === 'uuid' ? uuidCount.value : tool.value === 'password' ? passwordOptions : tool.value === 'qr' ? qrOptions : loremOptions))
const optionsChanged = computed(() => !!output.value && generatedOptions.value !== currentOptions.value)
const generatedQrSummary = computed(() => { try { const value = JSON.parse(generatedOptions.value); return `${value.text} · ${value.size}px · ${value.errorCorrectionLevel}` } catch { return '' } })
const resultStale = computed(() => tool.value === 'qr' && optionsChanged.value)
const statusChip = computed(() => {
  if (resultStale.value) return '待更新'
  if (hasError.value) return '错误'
  if (optionsChanged.value) return '上次成果'
  return output.value ? '就绪' : '待生成'
})

const generatedDrafts = new Map()
let requestId = 0
function setTool(nextTool) {
  requestId++
  generatedDrafts.set(tool.value, { output: output.value, status: statusMessage.value, error: hasError.value, image: qrImage.value, options: generatedOptions.value })
  tool.value = nextTool
  const saved = generatedDrafts.get(nextTool) || {}
  output.value = saved.output || ''; statusMessage.value = saved.status || ''; hasError.value = saved.error || false; qrImage.value = saved.image || ''; generatedOptions.value = saved.options || ''
}

async function runGenerate() {
  if (tool.value === 'uuid') {
    handleResult(generateUuidV4({ count: uuidCount.value }))
    return
  }
  if (tool.value === 'password') {
    handleResult(generatePassword(passwordOptions))
    return
  }
  if (tool.value === 'qr') {
    const id = ++requestId, options = JSON.stringify(qrOptions)
    const result = await generateQrCode({ ...qrOptions })
    if (id === requestId && tool.value === 'qr' && options === JSON.stringify(qrOptions)) handleResult(result)
    return
  }
  handleResult(generateLorem(loremOptions))
}

function handleResult(result) {
  generatedOptions.value = currentOptions.value
  qrImage.value = ''
  if (result.success) {
    setSuccess(result.result, result.message)
    if (tool.value === 'qr') qrImage.value = result.dataUrl
    return
  }
  setError(result.error)
}

async function copyResult() {
  if (!output.value || hasError.value) return
  if (await copyToClipboard(output.value)) {
    statusMessage.value = '已复制到剪贴板'
  }
}

function downloadQrPng() {
  if (!qrImage.value || hasError.value || resultStale.value) return
  const link = document.createElement('a')
  link.href = qrImage.value
  link.download = 'oneapp-qrcode.png'
  link.click()
  statusMessage.value = '已下载 PNG'
}

async function copyQrPng() {
  if (!qrImage.value || hasError.value || resultStale.value) return
  if (await copyPngToClipboard(qrImage.value)) {
    statusMessage.value = '已复制 PNG 到剪贴板'
  } else {
    statusMessage.value = '复制 PNG 失败'
  }
}

function clearOutput() {
  requestId++
  reset()
  qrImage.value = ''
}
</script>

<style scoped>
.generator-tab {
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

.generate { margin: 4px 18px 18px; min-height: 38px; flex: none; }
.generator-empty svg, .tool-panel-title svg { color: var(--accent); }
.content {
  flex: 1;
  display: grid;
  grid-template-columns: minmax(300px, 32%) minmax(0, 1fr);
  gap: 16px;
  min-height: 0;
  overflow: hidden;
}

.panel {
  min-width: 0;
}

.config-panel {
  display: flex;
  flex-direction: column;
  align-self: start;
  max-height: 100%;
  overflow: auto;
}

.output-panel {
  display: flex;
  flex-direction: column;
  min-height: min(320px, 100%);
  background: linear-gradient(135deg, var(--accent-soft), transparent 85%), var(--surface);
  align-self: start;
}

.output-panel.has-result {
  align-self: stretch;
}

.generator-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 14px;
  align-items: center;
  justify-content: center;
  padding: 28px;
  text-align: center;
}

.generator-empty strong {
  color: var(--text-secondary);
  font-size: 13px;
}

.generator-empty span {
  color: var(--text-muted);
  font-size: 12px;
}

.form-grid {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px;
}

.field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--text-secondary);
  font-size: 13px;
}

.field-row input,
.field-row select,
.field-stack textarea {
  min-width: 120px;
  padding: 7px 9px;
  color: var(--text-primary);
  background: var(--surface-raised);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  font: inherit;
}

.field-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: var(--text-secondary);
  font-size: 13px;
}

.field-stack textarea {
  min-width: 0;
  resize: vertical;
  min-height: 112px;
  font: inherit;
  line-height: 1.5;
}

.checkbox-grid {
  display: grid;
  gap: 10px;
}

.checkbox-grid label {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-secondary);
  font-size: 13px;
}

.field-hint {
  color: var(--text-muted);
  font-size: 12px;
  line-height: 1.5;
}

.qr-preview {
  display: grid;
  flex: 1;
  min-height: 0;
  place-items: center;
  padding: 24px;
  background: var(--bg-primary);
}

.qr-preview img {
  width: min(100%, 420px);
  max-height: 100%;
  object-fit: contain;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  background: #fff;
  padding: 12px;
}

.error-output .editor-textarea {
  color: var(--error) !important;
}

@media (max-width: 900px) {
  .generator-tab {
    flex-direction: column;
  }
}

@media (max-width: 760px) {
  .content {
    grid-template-columns: 1fr;
    overflow: auto;
  }

  .config-panel,
  .output-panel {
    min-height: 260px;
  }

  .config-panel {
    width: 100%;
    max-height: none;
    overflow: visible;
  }
}
.qr-source{white-space:pre-wrap;overflow-wrap:anywhere;max-height:80px;overflow:auto;color:var(--text-muted);font-size:12px}
</style>
