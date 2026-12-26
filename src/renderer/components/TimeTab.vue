<template>
  <div class="time-tab" :style="{ '--time-size': fontSize + 'px' }">
    <TimeOverview :now="liveTime" @copy="copyToClipboard" />
    <TimeCalculator ref="calculator" :now="liveTime" :section="activeSection" @copy="copyToClipboard" />

    <div v-show="activeSection === 'convert'" class="time-row convert-controls">
      <div class="time-direction tool-segmented" role="radiogroup" aria-label="时间转换方向" @keydown="handleSegmentedKeydown">
        <button role="radio" :aria-checked="direction === 'toDate'" :class="{active:direction === 'toDate'}" @click="direction = 'toDate'">时间戳 → 日期</button>
        <button role="radio" :aria-checked="direction === 'toTimestamp'" :class="{active:direction === 'toTimestamp'}" @click="direction = 'toTimestamp'">日期 → 时间戳</button>
      </div>
      <button v-if="canUndo" class="time-link" @click="undo"><Undo2 :size="14" />撤销输入操作</button>
    </div>

    <section v-show="activeSection === 'convert' && direction === 'toDate'" class="section-convert-ts time-grid">
      <div class="time-card tool-panel">
        <div class="time-title"><Binary :size="18" />时间戳
          <div class="select-unit">
            <label><input type="radio" v-model="tsToDateUnit" value="second" /> 秒</label>
            <label><input type="radio" v-model="tsToDateUnit" value="millisecond" /> 毫秒</label>
          </div>
        </div>
        <div class="time-row">
          <input ref="timestampInput" v-model="tsToDateInput" aria-label="时间戳输入" type="text" placeholder="输入 Unix 时间戳" @keydown.enter="convertTsToDate" />
          <button @click="useCurrentTimestamp">当前</button>
        </div>
        <label class="field-group"><span class="time-label">输出格式</span>
          <select v-model="tsToDateFormat" aria-label="日期输出格式">
            <option v-for="format in formats" :key="format">{{ format }}</option>
          </select>
        </label>
        <button class="primary" @click="convertTsToDate" :disabled="!tsToDateInput"><ArrowRight :size="16" />转换</button>
      </div>
      <div class="time-card tool-panel time-result">
        <div class="time-title"><CalendarDays :size="18" />本地日期</div>
        <p v-if="tsError" class="time-error" role="alert">{{ tsError }}</p>
        <p v-else-if="!tsToDateResult" class="time-note">输入时间戳，或点击「当前」填入此刻的时间戳，再按 Enter 转换。</p>
        <div v-else class="field-group">
          <span class="convert-result">{{ tsToDateResult }}</span>
          <span v-if="tsStale" class="time-note">输入已变更，结果待更新</span>
        </div>
        <button @click="copyTsToDateResult" :disabled="!tsToDateResult || tsStale || !!tsError"><Copy :size="15" />复制</button>
      </div>
    </section>

    <section v-show="activeSection === 'convert' && direction === 'toTimestamp'" class="section-convert-date time-grid">
      <div class="time-card tool-panel">
        <div class="time-title"><CalendarDays :size="18" />本地日期</div>
        <div class="time-row">
          <TimeInput label="日期时间输入" v-model="dateToTsInput" @confirm="convertDateToTs" />
          <button @click="useCurrentDateTime">当前</button>
        </div>
        <button class="primary" @click="convertDateToTs" :disabled="!dateToTsInput"><ArrowRight :size="16" />转换</button>
      </div>
      <div class="time-card tool-panel time-result">
        <div class="time-title"><Binary :size="18" />Unix 时间戳</div>
        <div v-if="dateError" class="time-error" role="alert">{{ dateError }}</div>
        <span v-if="dateStale" class="time-note">输入已变更，结果待更新</span>
        <div class="ts-item value-row">
          <span>秒</span><code class="ts-value">{{ dateToTsResultSecond || '—' }}</code>
          <button @click="copySecondTs" :disabled="!dateToTsResultSecond || dateStale || !!dateError" aria-label="复制秒时间戳">复制</button>
        </div>
        <div class="ts-item value-row">
          <span>毫秒</span><code class="ts-value">{{ dateToTsResultMs || '—' }}</code>
          <button @click="copyMsTs" :disabled="!dateToTsResultMs || dateStale || !!dateError" aria-label="复制毫秒时间戳">复制</button>
        </div>
      </div>
    </section>

    <section v-show="activeSection === 'cron'" class="time-grid">
      <div class="time-card tool-panel">
        <div class="time-title"><CalendarClock :size="18" />Cron 表达式</div>
        <label class="field-group">
          <span class="time-label">分钟　小时　日　月　星期</span>
          <input v-model="cronInput" aria-label="Cron 表达式" type="text" placeholder="*/15 9-18 * * 1-5" @keydown.enter="explainCron" />
        </label>
        <div class="time-row">
          <button class="primary" @click="explainCron">解释</button>
          <button :disabled="cronHasError || cronStale" @click="copyToClipboard(cronInput)"><Copy :size="15" />复制表达式</button>
        </div>
        <p :class="cronHasError ? 'time-error' : 'time-note'">{{ cronStale ? '输入已变更，按 Enter 重新解释' : cronDescription }}</p>
      </div>
      <div class="time-card tool-panel time-result">
        <div class="time-title"><ListOrdered :size="18" />未来 5 次执行<span class="time-note">本地时间</span></div>
        <ol v-if="cronRuns.length && !cronStale" class="runs">
          <li v-for="(run, index) in cronRuns" :key="index" class="value-row">
            <span>{{ index + 1 }}</span><code>{{ run }}</code>
            <button class="tool-icon-button" :aria-label="'复制第' + (index + 1) + '次执行时间'" title="复制执行时间" @click="copyToClipboard(run)"><Copy :size="15" /></button>
          </li>
        </ol>
        <p v-else class="time-note">请先解释有效的 Cron 表达式。</p>
      </div>
    </section>

    <section v-show="activeSection === 'timezone'" class="time-card tool-panel">
      <div class="time-title"><Globe2 :size="18" />多时区对照
        <div class="time-row">
          <select v-model="timezoneToAdd" aria-label="添加时区城市">
            <option value="" disabled>选择城市</option>
            <option v-for="preset in availableTimezones" :key="preset.id" :value="preset.id">{{ preset.label }} · {{ preset.timeZone }}</option>
          </select>
          <button class="primary" @click="addTimezone" :disabled="!timezoneToAdd">添加</button>
        </div>
      </div>
      <table class="timezone-table">
        <thead><tr><th>城市</th><th>日期</th><th>当地时间</th><th>相对本地</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="row in timezoneRows" :key="row.id">
            <td>{{ row.label }}</td><td>{{ row.date }}</td><td><code>{{ row.time }}</code></td><td>{{ row.relation }}</td>
            <td>
              <button class="tool-icon-button" :aria-label="'复制' + row.label + '日期时间'" title="复制日期时间" @click="copyToClipboard(row.date + ' ' + row.time)"><Copy :size="15" /></button>
              <button v-if="!row.pinned" class="tool-icon-button" :aria-label="'移除' + row.label" title="移除城市" @click="removeTimezone(row)"><X :size="15" /></button>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
    <div v-if="copyMessage" role="status" aria-live="polite" :class="['tool-copy-toast', { error: copyMessage === '复制失败' }]">{{ copyMessage }}</div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { ArrowRight, Binary, CalendarClock, CalendarDays, Copy, Globe2, ListOrdered, Undo2, X } from 'lucide-vue-next'
import TimeOverview from './TimeOverview.vue'
import TimeCalculator from './TimeCalculator.vue'
import TimeInput from './TimeInput.vue'
import { useInputUndo } from '../composables/useInputUndo.js'
import { useCopyToast } from '../composables/useCopyToast.js'
import { handleSegmentedKeydown } from '../utils/segmentedControl.js'
import {
  timestampToDate,
  dateToTimestamp,
  getCurrentTimestamp,
  getCurrentFormattedDate,
  explainCronExpression,
  buildInitialCronPreview,
  buildTimezoneComparison,
  getAvailableTimezonePresets
} from '../utils/timeHelper.js'

const props = defineProps({
  fontSize: { type: Number, default: 14 },
  isActive: { type: Boolean, default: true },
  subTool: { type: String, default: 'convert' }
})

const calculator = ref(null)
defineExpose({ applySearch: command => calculator.value.applySearch(command) })
const activeSection = computed(() => props.subTool)
const direction = ref('toDate')
const formats = [
  'yyyy-MM-dd HH:mm:ss',
  'yyyy/MM/dd HH:mm:ss',
  'yyyyMMdd',
  'yyyy-MM-dd',
  'yyyy/MM/dd',
  'MM-dd HH:mm:ss',
  'HH:mm:ss',
  'yyyy年MM月dd日HH时mm分ss秒',
  'dd/MM/yyyy HH:mm:ss',
  'MM/dd/yyyy HH:mm:ss'
]
const liveTime = ref(Date.now())
let timer = null

// 时间戳转日期
const tsToDateInput = ref('')
const timestampInput = ref(null)
const tsToDateUnit = ref('second')
const tsToDateFormat = ref('yyyy-MM-dd HH:mm:ss')
const tsToDateResult = ref(''), tsError = ref(''), tsSignature = ref('')
const currentTsSignature = computed(() => JSON.stringify([tsToDateInput.value,tsToDateUnit.value,tsToDateFormat.value]))
const tsStale = computed(() => !!tsToDateResult.value && tsSignature.value !== currentTsSignature.value)

function useCurrentTimestamp() {
  inputUndo.replace([tsToDateInput], () => {tsToDateInput.value = getCurrentTimestamp(tsToDateUnit.value).toString()})
  timestampInput.value?.focus()
}

function convertTsToDate() {
  if (!tsToDateInput.value) return

  tsSignature.value = currentTsSignature.value; tsError.value = ''; tsToDateResult.value = ''
  const result = timestampToDate(tsToDateInput.value, tsToDateUnit.value, tsToDateFormat.value)
  if (result.success) {
    tsToDateResult.value = result.result
  } else {
    tsError.value = result.error
  }
}

// 日期转时间戳
const dateToTsInput = ref('')
const dateToTsResultSecond = ref('')
const dateToTsResultMs = ref(''), dateError = ref(''), dateSignature = ref('')
const dateStale = computed(() => !!dateToTsResultSecond.value && dateSignature.value !== dateToTsInput.value)
const inputUndo = useInputUndo([tsToDateInput,dateToTsInput], () => [activeSection.value,direction.value])
const {canUndo,undo} = inputUndo

function useCurrentDateTime() {
  inputUndo.replace([dateToTsInput], () => {dateToTsInput.value = getCurrentFormattedDate('yyyy-MM-dd HH:mm:ss')})
}

function convertDateToTs() {
  if (!dateToTsInput.value) return

  dateSignature.value = dateToTsInput.value; dateError.value = ''; dateToTsResultSecond.value = ''; dateToTsResultMs.value = ''
  const result = dateToTimestamp(dateToTsInput.value)
  if (result.success) {
    dateToTsResultSecond.value = result.second.toString()
    dateToTsResultMs.value = result.millisecond.toString()
  } else {
    dateError.value = result.error
    dateToTsResultMs.value = ''
  }
}

watch([tsToDateInput,tsToDateUnit,tsToDateFormat], () => {tsError.value = ''})
watch(dateToTsInput, () => {dateError.value = ''})

// 复制功能
const { copyMessage, copyToClipboard } = useCopyToast()

function copyTsToDateResult() {
  if (!tsStale.value && !tsError.value) copyToClipboard(tsToDateResult.value)
}

function copySecondTs() {
  if (!dateStale.value && !dateError.value) copyToClipboard(dateToTsResultSecond.value)
}

function copyMsTs() {
  if (!dateStale.value && !dateError.value) copyToClipboard(dateToTsResultMs.value)
}

const initialCron = buildInitialCronPreview()
const cronInput = ref(initialCron.expression)
const cronDescription = ref(''), cronSignature = ref(initialCron.expression)
const cronStale = computed(() => !!cronDescription.value && cronSignature.value !== cronInput.value)
const cronRuns = ref([])
const cronHasError = ref(false)
const selectedTimezoneIds = ref(['local', 'new-york', 'london', 'tokyo'])
const timezoneToAdd = ref('')
const timezoneRows = computed(() => activeSection.value === 'timezone'
  ? buildTimezoneComparison(selectedTimezoneIds.value, liveTime.value).rows || []
  : [])
const availableTimezones = computed(() => getAvailableTimezonePresets(selectedTimezoneIds.value))

function explainCron() {
  cronSignature.value = cronInput.value
  const result = explainCronExpression(cronInput.value)
  if (result.success) {
    cronDescription.value = result.description
    cronRuns.value = result.formattedRuns
    cronHasError.value = false
  } else {
    cronDescription.value = result.displayMessage
    cronRuns.value = []
    cronHasError.value = true
  }
}

function addTimezone() {
  if (!timezoneToAdd.value) return
  selectedTimezoneIds.value = [...selectedTimezoneIds.value, timezoneToAdd.value]
  timezoneToAdd.value = ''
}

function removeTimezone(row) {
  if (row.pinned) return
  selectedTimezoneIds.value = selectedTimezoneIds.value.filter((item) => item !== row.id)
}

// 启动定时器
onMounted(() => {
  if (initialCron.success) {
    cronDescription.value = initialCron.description
    cronRuns.value = initialCron.formattedRuns
  } else {
    cronDescription.value = initialCron.displayMessage
    cronHasError.value = true
  }
})

watch(() => props.isActive, active => {
  clearInterval(timer)
  if (!active) return
  liveTime.value = Date.now()
  timer = setInterval(() => { liveTime.value = Date.now() }, 1000)
}, { immediate: true })

onUnmounted(() => {
  if (timer) clearInterval(timer)
})
</script>

<style>
/* 时间页的转换、计算与对照共用一套表单和结果面板。 */
.time-tab {
  height: 100%;
  max-width: 1130px;
  margin-inline: auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow-y: auto;
  padding-bottom: 2px;
}
.time-tab .time-grid {
  flex: none;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}
.time-tab .time-card {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 26px;
  border-radius: 16px;
  min-width: 0;
}
.time-tab .time-result {
  background: linear-gradient(135deg, var(--accent-soft), transparent 80%), var(--surface);
  border-color: var(--accent-border);
}
.time-tab .time-title, .time-tab .time-label, .time-tab .time-row, .time-tab .value-row {
  display: flex;
  gap: 10px;
  align-items: center;
}
.time-tab .time-title {
  min-height: 26px;
  font-size: 16px;
  font-weight: 650;
}
.time-tab .time-title > svg { color: var(--accent); flex: none; }
.time-tab .time-title > :last-child:not(svg),
.time-tab .time-link { margin-left: auto; }
.time-tab .time-link { font-size: 12px; color: var(--accent); min-height: 26px; padding: 2px 7px; background: transparent; border-color: transparent; }
.time-tab .field-group { display: grid; gap: 10px; min-width: 0; }
.time-tab .time-label, .time-tab .value-row {
  color: var(--text-secondary);
  font-size: 13px;
  font-weight: 500;
  justify-content: space-between;
}
.time-tab .time-note { font-size: 12px; color: var(--text-muted); line-height: 1.65; font-weight: 400; }
.time-tab .time-error { color: var(--error); font-size: 14px; line-height: 1.6; }
.time-tab .time-card input[type="text"], .time-tab .time-card select {
  min-width: 0;
  flex: 1;
  min-height: 40px;
  font-family: var(--font-mono);
  font-size: var(--time-size);
  background: var(--bg-primary);
}
.time-tab .time-card select { font-size: 14px; }
.time-tab .tool-segmented button.active { font-weight: 650; }
.time-tab .select-unit, .time-tab .select-unit label {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}
.time-tab .select-unit { gap: 16px; }
.time-tab .time-card > button { align-self: flex-start; }
.time-tab .time-card button.primary { min-height: 37px; padding-inline: 18px; }
.time-tab .time-card > .primary, .time-tab .time-card > .result-actions, .time-tab .time-result > button { margin-top: auto; }
.time-tab .result-tag { color: var(--accent); font-size: 13px; font-weight: 550; }
.time-tab .convert-result { font: 600 clamp(19px, 2.1vw, 26px)/1.5 var(--font-mono); overflow-wrap: anywhere; }
.time-tab .value-row { border-top: 1px solid var(--border-subtle); padding: 6px 0; }
.time-tab .value-row code { color: var(--text-primary); font: 550 var(--time-size) var(--font-mono); margin-left: auto; }
.time-tab .runs code { margin: 0; }
.time-tab .tool-icon-button { background: transparent; border-color: transparent; }
.time-tab .time-card .tool-icon-button:hover { color: var(--accent); background: var(--accent-soft); }
.time-tab .timezone-table { width: 100%; text-align: left; font-size: 14px; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.time-tab .timezone-table th { font-size: 12px; color: var(--text-muted); font-weight: 500; }
.time-tab .timezone-table td, .time-tab .timezone-table th { padding: 10px; border-bottom: 1px solid var(--border-subtle); }
.time-tab .timezone-table code { color: var(--signal); font: 600 var(--time-size) var(--font-mono); }
.time-tab .timezone-table td:last-child { width: 96px; }
@media (max-width: 960px), (max-height: 700px) {
  .time-tab { gap: 12px; }
  .time-tab .time-grid { gap: 12px; }
  .time-tab .time-card { padding: 16px; gap: 14px; border-radius: 13px; }
  .time-tab .time-title { font-size: 15px; }
  .time-tab .field-group { gap: 7px; }
  .time-tab .time-card input[type="text"], .time-tab .time-card select {
    min-height: 36px;
    font-size: min(var(--time-size), 15px);
  }
  .time-tab .time-card button.primary { min-height: 34px; }
  .time-tab .value-row { padding-block: 3px; }
  .time-tab .timezone-table td, .time-tab .timezone-table th { padding: 5px; }
}
@media (max-width: 720px) {
  .time-tab .time-grid { grid-template-columns: minmax(0, 1fr); }
  .time-tab .time-title { flex-wrap: wrap; }
  .time-tab .time-card { overflow: auto; }
}
</style>
