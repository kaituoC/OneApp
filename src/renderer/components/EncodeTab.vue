<template>
  <div class="encode-tab">
    <button v-if="canUndo" @click="undo">撤销输入操作</button>
    <!-- 工作区：子工具切换由左侧 nav 驱动 -->
    <section class="work-area tool-workspace" :style="{ fontSize: fontSize + 'px' }">
      <!-- Base64 -->
      <div v-show="tool === 'base64'" class="pane">
        <div class="pane-toolbar tool-panel">
          <span class="direction-status">{{ b64Dir === 'encode' ? '文本 → Base64' : 'Base64 → 文本' }}</span>
          <button class="dir-btn primary" :aria-label="b64Dir === 'encode' ? '切换为 Base64 解码' : '切换为 Base64 编码'" @click="b64Dir = b64Dir === 'encode' ? 'decode' : 'encode'">
            <ArrowLeftRight :size="14" aria-hidden="true" />切换方向
          </button>
        </div>
        <div class="dual">
          <div class="dual-col tool-panel">
            <div class="col-head tool-panel-header">{{ b64Dir === 'encode' ? '文本' : 'Base64' }}</div>
            <textarea v-model="b64Input" aria-label="Base64 输入" class="io" spellcheck="false" placeholder="输入…"></textarea>
          </div>
          <button class="swap-btn tool-icon-button" title="互换" aria-label="互换" @click="swapB64">
            <ArrowLeftRight :size="15" aria-hidden="true" />
          </button>
          <div class="dual-col tool-panel">
            <div class="col-head tool-panel-header">
              <span>{{ b64Dir === 'encode' ? 'Base64' : '文本' }}</span>
              <button v-if="b64Result.success && b64Result.result" class="copy-btn" @click="copy(b64Result.result)">
                <Copy :size="13" aria-hidden="true" />
                复制
              </button>
              <OverflowMenu v-if="b64Result.success && b64Result.result" label="发送到" :items="sendTargets" @select="handleSendTo" />
            </div>
            <div v-if="!b64Input" class="tool-empty-state encode-empty"><Binary :size="32" :stroke-width="1.5" aria-hidden="true" />输入{{ b64Dir === 'encode' ? '文本' : ' Base64' }}后实时显示结果</div>
            <textarea v-else :value="b64Result.success ? b64Result.result : ''" class="io" aria-label="编码输出结果" readonly spellcheck="false"></textarea>
            <div v-if="!b64Result.success" class="err tool-status-chip error">{{ b64Result.error }}</div>
          </div>
        </div>
      </div>

      <!-- URL -->
      <div v-show="tool === 'url'" class="pane">
        <div class="pane-toolbar tool-panel">
          <span class="direction-status">{{ urlDir === 'encode' ? '文本 → URL 编码' : 'URL 编码 → 文本' }}</span>
          <button class="dir-btn primary" :aria-label="urlDir === 'encode' ? '切换为 URL 解码' : '切换为 URL 编码'" @click="urlDir = urlDir === 'encode' ? 'decode' : 'encode'">
            <ArrowLeftRight :size="14" aria-hidden="true" />切换方向
          </button>
        </div>
        <div class="dual">
          <div class="dual-col tool-panel">
            <div class="col-head tool-panel-header">{{ urlDir === 'encode' ? '文本' : 'URL 编码' }}</div>
            <textarea v-model="urlInput" aria-label="URL 输入" class="io" spellcheck="false" placeholder="输入…"></textarea>
          </div>
          <button class="swap-btn tool-icon-button" title="互换" aria-label="互换" @click="swapUrl">
            <ArrowLeftRight :size="15" aria-hidden="true" />
          </button>
          <div class="dual-col tool-panel">
            <div class="col-head tool-panel-header">
              <span>{{ urlDir === 'encode' ? 'URL 编码' : '文本' }}</span>
              <button v-if="urlResult.success && urlResult.result" class="copy-btn" @click="copy(urlResult.result)">
                <Copy :size="13" aria-hidden="true" />
                复制
              </button>
              <OverflowMenu v-if="urlResult.success && urlResult.result" label="发送到" :items="sendTargets" @select="handleSendTo" />
            </div>
            <div v-if="!urlInput" class="tool-empty-state encode-empty"><Link :size="32" :stroke-width="1.5" aria-hidden="true" />输入{{ urlDir === 'encode' ? '文本' : ' URL 编码' }}后实时显示结果</div>
            <textarea v-else :value="urlResult.success ? urlResult.result : ''" class="io" aria-label="编码输出结果" readonly spellcheck="false"></textarea>
            <div v-if="!urlResult.success" class="err tool-status-chip error">{{ urlResult.error }}</div>
          </div>
        </div>
      </div>

      <!-- Unicode -->
      <div v-show="tool === 'unicode'" class="pane">
        <div class="pane-toolbar tool-panel">
          <span class="direction-status">{{ uniDir === 'encode' ? '原文 → Unicode 转义' : 'Unicode 转义 → 原文' }}</span>
          <button class="dir-btn primary" :aria-label="uniDir === 'encode' ? '切换为 Unicode 反转义' : '切换为 Unicode 转义'" @click="uniDir = uniDir === 'encode' ? 'decode' : 'encode'">
            <ArrowLeftRight :size="14" aria-hidden="true" />切换方向
          </button>
          <label v-if="uniDir === 'encode'" class="fmt-label">
            格式：
            <select v-model="uniFormat" class="fmt-select">
              <option value="u">\u（BMP）</option>
              <option value="u-brace">\u{ }（码点）</option>
              <option value="html">&amp;#x;（HTML 实体）</option>
            </select>
          </label>
        </div>
        <div class="dual">
          <div class="dual-col tool-panel">
            <div class="col-head tool-panel-header">{{ uniDir === 'encode' ? '原文' : '转义文本' }}</div>
            <textarea v-model="uniInput" aria-label="Unicode 输入" class="io" spellcheck="false" placeholder="输入文本…"></textarea>
          </div>
          <button class="swap-btn tool-icon-button" title="互换" aria-label="互换" @click="swapUnicode">
            <ArrowLeftRight :size="15" aria-hidden="true" />
          </button>
          <div class="dual-col tool-panel">
            <div class="col-head tool-panel-header">
              <span>结果</span>
              <button v-if="uniResult.success && uniResult.result" class="copy-btn" @click="copy(uniResult.result)">
                <Copy :size="13" aria-hidden="true" />
                复制
              </button>
            </div>
            <div v-if="!uniInput" class="tool-empty-state encode-empty"><WholeWord :size="32" :stroke-width="1.5" aria-hidden="true" />输入{{ uniDir === 'encode' ? '原文' : '转义文本' }}后实时显示结果</div>
            <textarea v-else :value="uniResult.success ? uniResult.result : ''" class="io" aria-label="编码输出结果" readonly spellcheck="false"></textarea>
            <div v-if="!uniResult.success" class="err tool-status-chip error">{{ uniResult.error }}</div>
          </div>
        </div>
      </div>

      <!-- JWT -->
      <div v-show="tool === 'jwt'" class="pane">
        <div class="jwt-input tool-panel">
          <div class="col-head tool-panel-header">JWT Token</div>
          <textarea v-model="jwtInput" aria-label="JWT 输入" class="io" spellcheck="false" placeholder="粘贴 JWT…"></textarea>
        </div>
        <div v-if="jwtResult && !jwtResult.success" class="err tool-status-chip error">{{ jwtResult.error }}</div>
        <div v-if="jwtResult && jwtResult.success" class="jwt-out">
          <div class="jwt-seg tool-panel">
            <div class="col-head tool-panel-header"><span>Header</span><button class="copy-btn" @click="copy(jwtHeaderText)"><Copy :size="13" aria-hidden="true" />复制</button></div>
            <pre class="jwt-json">{{ jwtHeaderText }}</pre>
          </div>
          <div class="jwt-seg tool-panel">
            <div class="col-head tool-panel-header"><span>Payload</span><button class="copy-btn" @click="copy(jwtPayloadText)"><Copy :size="13" aria-hidden="true" />复制</button></div>
            <pre class="jwt-json">{{ jwtPayloadText }}</pre>
            <ul v-if="jwtTimeList.length" class="jwt-times">
              <li v-for="t in jwtTimeList" :key="t.key"><code>{{ t.key }}</code> = {{ t.human }}</li>
            </ul>
          </div>
          <div class="jwt-seg tool-panel">
            <div class="col-head tool-panel-header">Signature <span class="tool-status-chip warning">未验证</span></div>
            <pre class="jwt-json sig">{{ jwtResult.result.signature }}</pre>
          </div>
        </div>
      </div>

      <!-- Hash -->
      <div v-show="tool === 'hash'" class="pane hash-pane tool-panel">
        <div class="col-head tool-panel-header">输入文本</div>
        <textarea v-model="hashInput" aria-label="Hash 输入" class="io hash-in" spellcheck="false" placeholder="输入待计算文本…"></textarea>
        <div v-if="hashError" class="err tool-status-chip error">{{ hashError }}</div>
        <div v-if="hashResult" class="hash-rows">
          <div v-for="row in HASH_ALGOS" :key="row.key" class="hash-row">
            <span class="hash-name">{{ row.label }}</span>
            <code class="hash-val">{{ hashResult[row.key] }}</code>
            <button class="copy-btn" @click="copy(hashResult[row.key])">
              <Copy :size="13" aria-hidden="true" />
              复制
            </button>
          </div>
        </div>
      </div>

      <!-- 进制 -->
      <div v-show="tool === 'base'" class="pane">
        <div class="base-grid tool-panel">
          <label v-for="b in BASES" :key="b.key" class="base-field">
            <span class="base-name">{{ b.label }}</span>
            <input
              :value="baseVals[b.key]"
              class="base-input"
              spellcheck="false"
              :placeholder="b.placeholder"
              @input="onBaseInput(b.key, $event)"
            />
          </label>
        </div>
        <div v-if="baseError" class="err tool-status-chip error">{{ baseError }}</div>
      </div>
    </section>

    <div v-if="copyMessage" role="status" aria-live="polite" :class="['tool-copy-toast', { error: copyMessage === '复制失败' }]">{{ copyMessage }}</div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, nextTick } from 'vue'
import { ArrowLeftRight, Copy, Binary, Link, WholeWord } from 'lucide-vue-next'
import OverflowMenu from './OverflowMenu.vue'
import { useInputUndo } from '../composables/useInputUndo.js'
import { useCopyToast } from '../composables/useCopyToast.js'
import { useRegisterInput, useSendTo, getSendTargets, usePendingInput } from '../composables/useSendTo.js'
import {
  base64Encode,
  base64Decode,
  urlEncode,
  urlDecode,
  decodeJWT,
  hashAll,
  convertBase,
  unicodeEscape,
  unicodeUnescape
} from '../utils/encodeHelper.js'

const props = defineProps({
  fontSize: { type: Number, default: 14 },
  // 子工具由左侧 nav 驱动（Base64/URL/JWT/Hash/进制/Unicode）
  subTool: { type: String, default: 'base64' }
})

const tool = ref(props.subTool)
watch(
  () => props.subTool,
  (next) => {
    if (next && next !== tool.value) tool.value = next
  }
)
const { copyMessage, copyToClipboard: copy } = useCopyToast()

const { sendTo } = useSendTo()
const sendTargets = computed(() => getSendTargets('encode', tool.value))

const encodeOutput = computed(() => {
  if (tool.value === 'base64') return b64Result.value.success ? b64Result.value.result : ''
  if (tool.value === 'url') return urlResult.value.success ? urlResult.value.result : ''
  if (tool.value === 'unicode') return uniResult.value.success ? uniResult.value.result : ''
  return ''
})

function handleSendTo(key) {
  const [tabKey, subKey] = key.split('/')
  if (encodeOutput.value) sendTo(tabKey, encodeOutput.value, subKey || undefined)
}

const pendingInput = usePendingInput()
watch(pendingInput, (val) => {
  if (val && val.tabKey === 'encode') {
    nextTick(() => {
      const field = {base64:b64Input,url:urlInput,unicode:uniInput}[val.subKey]
      if (field) inputUndo.replace([field], () => {field.value = val.content})
      pendingInput.value = null
    })
  }
}, { immediate: true })
// 把当前结果搬入输入框并翻转方向（自然完成往返），3 个编解码工具共用
function makeSwap(inputRef, dirRef, resultRef) {
  return () => {
    if (resultRef.value.success) {
      inputUndo.replace([inputRef,dirRef], () => {inputRef.value = resultRef.value.result; dirRef.value = dirRef.value === 'encode' ? 'decode' : 'encode'})
    }
  }
}

// ── Base64 ──
const b64Input = ref('')
const b64Dir = ref('encode')
const b64Result = computed(() =>
  b64Dir.value === 'encode' ? base64Encode(b64Input.value) : base64Decode(b64Input.value)
)
const swapB64 = makeSwap(b64Input, b64Dir, b64Result)

// ── URL ──
const urlInput = ref('')
const urlDir = ref('encode')
const urlResult = computed(() =>
  urlDir.value === 'encode' ? urlEncode(urlInput.value) : urlDecode(urlInput.value)
)
const swapUrl = makeSwap(urlInput, urlDir, urlResult)

// ── Unicode ──
const uniInput = ref('')
const uniDir = ref('encode')
const uniFormat = ref('u-brace')
const uniResult = computed(() =>
  uniDir.value === 'encode'
    ? unicodeEscape(uniInput.value, uniFormat.value)
    : unicodeUnescape(uniInput.value)
)
const swapUnicode = makeSwap(uniInput, uniDir, uniResult)

const inputUndo = useInputUndo([b64Input,urlInput,uniInput,b64Dir,urlDir,uniDir,uniFormat],tool)
const {canUndo,undo} = inputUndo

// ── JWT ──
const jwtInput = ref('')
const jwtResult = computed(() => (jwtInput.value.trim() ? decodeJWT(jwtInput.value) : null))
const jwtHeaderText = computed(() =>
  jwtResult.value?.success ? JSON.stringify(jwtResult.value.result.header, null, 2) : ''
)
const jwtPayloadText = computed(() =>
  jwtResult.value?.success ? JSON.stringify(jwtResult.value.result.payload, null, 2) : ''
)
const jwtTimeList = computed(() => {
  if (!jwtResult.value?.success) return []
  return Object.entries(jwtResult.value.result.timeFields).map(([key, human]) => ({ key, human }))
})

// ── Hash ──
const HASH_ALGOS = [
  { key: 'md5', label: 'MD5' },
  { key: 'sha1', label: 'SHA-1' },
  { key: 'sha256', label: 'SHA-256' },
  { key: 'sha512', label: 'SHA-512' }
]
const hashInput = ref('')
const hashResult = ref(null)
const hashError = ref('')
let hashGen = 0
let hashTimer = null
watch(hashInput, (val) => {
  clearTimeout(hashTimer)
  ++hashGen // 作废任何仍在途的旧请求
  hashResult.value = null
  hashError.value = ''
  if (val === '') {
    hashResult.value = null
    hashError.value = ''
    return
  }
  hashTimer = setTimeout(async () => {
    const g = ++hashGen
    const r = await hashAll(val)
    if (g !== hashGen) return // 丢弃过期响应
    if (r.success) {
      hashResult.value = r.result
      hashError.value = ''
    } else {
      hashResult.value = null
      hashError.value = r.error
    }
  }, 300)
})

// ── 进制 ──
const BASES = [
  { key: 'dec', label: 'DEC（十进制）', placeholder: '255' },
  { key: 'hex', label: 'HEX（十六进制）', placeholder: 'ff' },
  { key: 'oct', label: 'OCT（八进制）', placeholder: '377' },
  { key: 'bin', label: 'BIN（二进制）', placeholder: '11111111' }
]
const baseVals = reactive({ dec: '', hex: '', oct: '', bin: '' })
const baseError = ref('')
function onBaseInput(key, e) {
  baseVals[key] = e.target.value
  const r = convertBase(e.target.value, key)
  if (r.success) {
    Object.assign(baseVals, r.result) // 覆盖全部四个字段（含当前输入框，幂等）
  } else {
    for (const k of Object.keys(baseVals)) if (k !== key) baseVals[k] = ''
  }
  baseError.value = r.success ? '' : r.error
}
useRegisterInput('encode', sub => ({ base64: b64Input.value, url: urlInput.value, unicode: uniInput.value })[sub] || '')
</script>

<style scoped>
.encode-tab {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.work-area {
  flex: 1;
  overflow: auto;
  min-width: 0;
}
.pane {
  height: 100%;
  display: flex;
  flex-direction: column;
}
.pane-toolbar {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 12px;
  padding: 0;
  border: 0;
  border-radius: 0;
  box-shadow: none;
  background: transparent;
  flex-wrap: wrap;
}
.dir-btn {
  padding: 5px 14px;
  font-size: 13px;
  cursor: pointer;
}
.direction-status {
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 700;
}
.fmt-label {
  font-size: 13px;
  color: var(--text-secondary);
}
.fmt-select {
  font-size: 13px;
  padding: 3px 6px;
}
.dual {
  display: flex;
  align-items: stretch;
  gap: 12px;
  flex: 1;
  min-height: 0;
}
.dual-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.col-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-secondary);
  min-height: 46px;
  font-weight: 600;
}
.io {
  flex: 1;
  width: 100%;
  resize: none;
  background: var(--surface);
  border: none;
  border-radius: 0;
  color: var(--text-primary);
  font-family: var(--font-mono);
  font-size: inherit;
  padding: 10px;
  line-height: 1.5;
  box-sizing: border-box;
}
.io[readonly] { background: var(--surface); }
.encode-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  justify-content: center;
}
.encode-empty svg { color: var(--accent); }
.swap-btn {
  align-self: center;
}
.copy-btn {
  font-size: 11px;
  padding: 1px 8px;
}
.copy-btn:hover {
  color: var(--text-primary);
  border-color: var(--accent);
}
.err {
  align-self: flex-start;
  margin: 8px 10px;
}
/* JWT */
.jwt-input {
  display: flex;
  flex-direction: column;
  height: 110px;
  margin-bottom: 12px;
}
.jwt-out {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.jwt-json {
  padding: 8px;
  margin: 0;
  font-family: var(--font-mono);
  font-size: inherit;
  white-space: pre-wrap;
  word-break: break-all;
  color: var(--text-primary);
}
.jwt-json.sig {
  color: var(--text-secondary);
}
.jwt-times {
  list-style: none;
  margin: 6px 0 0;
  padding: 0;
  font-size: 12px;
  color: var(--text-secondary);
}
.jwt-times code {
  color: var(--accent);
  margin-right: 4px;
}
/* Hash */
.hash-in {
  height: 100px;
  flex: none;
  border-bottom: 1px solid var(--border-subtle);
}
.hash-rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
}
.hash-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.hash-name {
  width: 80px;
  flex-shrink: 0;
  font-size: 12px;
  color: var(--text-secondary);
}
.hash-val {
  flex: 1;
  font-family: var(--font-mono);
  font-size: inherit;
  word-break: break-all;
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  padding: 6px 8px;
  color: var(--text-primary);
}
/* 进制 */
.base-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 760px;
  padding: 16px;
}
.base-field {
  display: flex;
  align-items: center;
  gap: 12px;
}
.base-name {
  width: 130px;
  flex-shrink: 0;
  font-size: 13px;
  color: var(--text-secondary);
}
.base-input {
  flex: 1;
  font-family: var(--font-mono);
  font-size: inherit;
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 4px;
  padding: 8px;
  color: var(--text-primary);
}

@media (max-width: 900px) {
  .encode-tab {
    flex-direction: column;
  }

  .work-area {
    overflow: hidden;
  }
}

@media (max-width: 760px) {
  .dual {
    flex-direction: column;
    overflow: auto;
  }

  .work-area {
    overflow: auto;
  }

  .dual-col {
    flex: 0 0 260px;
  }

  .swap-btn {
    align-self: flex-start;
    transform: rotate(90deg);
  }

  .base-field,
  .hash-row {
    align-items: stretch;
    flex-direction: column;
    gap: 6px;
  }

  .base-name,
  .hash-name {
    width: auto;
  }
}
</style>
