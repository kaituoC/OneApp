<template>
  <section v-show="section === 'offset'" class="time-grid offset-grid" aria-label="时间加减">
    <div class="time-card tool-panel">
      <div class="time-title">
        <ClockArrowUp :size="18" />时间推算
        <button v-if="canUndo" class="time-link" @click="undo"><Undo2 :size="14" />撤销</button>
      </div>
      <div class="field-group">
        <div class="time-label">
          起始时间
          <label class="follow"><input v-model="following" type="checkbox" />跟随当前时间</label>
        </div>
        <TimeInput label="起始时间" :model-value="base" @update:model-value="fixed = $event" />
      </div>
      <div class="field-group duration-group" role="group" aria-label="加减时长">
        <div class="time-row duration-row">
          <span class="time-label">加减时长</span>
          <div class="tool-segmented" role="radiogroup" aria-label="加减方向" @keydown="handleSegmentedKeydown">
            <button v-for="op in operations" :key="op.sign" role="radio" :aria-checked="sign === op.sign"
              :class="{ active: sign === op.sign }" @click="sign = op.sign">
              <component :is="op.icon" :size="15" aria-hidden="true" />{{ op.label }}
            </button>
          </div>
          <button class="time-link" :disabled="!hasDuration" @click="replaceDuration({})">清零</button>
        </div>
        <div class="duration-fields">
          <label v-for="field in durationFields" :key="field.key" class="duration-field">
            <input type="text" inputmode="numeric" pattern="[0-9]*" placeholder="0" autocomplete="off"
              :aria-label="field.label" :value="duration[field.key] ?? '0'" spellcheck="false"
              :title="(duration[field.key] || '0') + field.label"
              @focus="$event.target.select()" @paste="pasteDuration"
              @input="duration = { ...duration, [field.key]: $event.target.value }" />
            <span>{{ field.label }}</span>
          </label>
        </div>
        <div class="time-row presets" aria-label="常用时长">
          <button v-for="preset in presets" :key="preset.label" :aria-pressed="activePreset === preset"
            @click="activePreset !== preset && replaceDuration(preset.parts)">{{ preset.label }}</button>
        </div>
      </div>
      <p class="time-note">年月按日历推算，日期超出时取月末。1 天 = 24 小时。</p>
    </div>
    <div class="time-card tool-panel time-result">
      <div class="time-title"><CalendarCheck :size="18" />推算结果
        <span v-if="!offset.error" class="result-tag">{{ hasDuration ? offset.duration + (sign > 0 ? '后' : '前') : '与起点相同' }}</span>
      </div>
      <p v-if="offset.error" class="time-error" role="alert">{{ offset.error }}</p>
      <template v-else>
        <div class="target-date">
          <div>{{ offset.date.slice(0, 10) }} &nbsp; {{ weekday.format(offset.ms) }}</div>
          <time :datetime="offset.date.replace(' ', 'T')">{{ offset.date.slice(11) }}</time>
        </div>
        <div class="value-row"><span>Unix 秒</span><code>{{ offset.seconds }}</code>
          <button class="tool-icon-button" aria-label="复制结果时间戳" title="复制结果时间戳" @click="emit('copy', offset.seconds)"><Copy :size="15" /></button>
        </div>
        <div class="time-row result-actions">
          <button class="primary" @click="emit('copy', offset.date)"><Copy :size="15" />复制日期时间</button>
          <button @click="reuseResult"><CornerUpLeft :size="15" />用作起点</button>
        </div>
      </template>
    </div>
  </section>

  <section v-show="section === 'difference'" class="time-grid" aria-label="时间差">
    <div class="time-card tool-panel">
      <div class="time-title"><Hourglass :size="18" />起止时间
        <button v-if="canUndo" class="time-link" @click="undo"><Undo2 :size="14" />撤销</button>
      </div>
      <div class="field-group">
        <span class="time-label">开始时间</span>
        <div class="time-row">
          <TimeInput v-model="start" label="开始时间" />
          <button @click="useNow('start')">当前</button>
        </div>
      </div>
      <div class="field-group">
        <span class="time-label">结束时间</span>
        <div class="time-row">
          <TimeInput v-model="end" label="结束时间" />
          <button @click="useNow('end')">当前</button>
        </div>
      </div>
      <button class="swap" @click="swap"><ArrowUpDown :size="15" />交换起止时间</button>
    </div>
    <div class="time-card tool-panel time-result">
      <div class="time-title"><Timer :size="18" />时间差<span class="time-note">结束时间 − 开始时间</span></div>
      <p v-if="difference.error" class="time-error" role="alert">{{ difference.error }}</p>
      <template v-else>
        <strong class="elapsed">{{ difference.duration }}</strong>
        <div class="unit-results">
          <div v-for="entry in totals" :key="entry.label" class="value-row">
            <span>{{ entry.label }}</span><code>{{ entry.value }}</code>
            <button class="tool-icon-button" :aria-label="'复制' + entry.label" :title="'复制' + entry.label" @click="emit('copy', entry.value)"><Copy :size="15" /></button>
          </div>
        </div>
        <button class="primary" @click="emit('copy', difference.duration)"><Copy :size="15" />复制时间差</button>
      </template>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowUpDown, ClockArrowUp, CalendarCheck, Copy, CornerUpLeft, Hourglass, Minus, Plus, Timer, Undo2 } from 'lucide-vue-next'
import { applyOffset, compareTimes, durationFields, parseDurationParts, splitExpression } from '../utils/timeArithmetic.js'
import { handleSegmentedKeydown } from '../utils/segmentedControl.js'
import { useInputUndo } from '../composables/useInputUndo.js'
import TimeInput from './TimeInput.vue'

const props = defineProps({ section: { type: String, required: true }, now: { type: Number, required: true } })
const emit = defineEmits(['copy'])
const weekday = new Intl.DateTimeFormat('zh-CN', { weekday: 'long' })
const presets = ['15分钟', '1小时', '1天', '7天', '1个月', '2天23小时']
  .map(label => ({ label, parts: parseDurationParts(label) }))
const operations = [{ sign: 1, label: '加', icon: Plus }, { sign: -1, label: '减', icon: Minus }]
const sign = ref(1)
const duration = ref({})
const hasDuration = computed(() => durationFields.some(({ key }) => /[^0]/.test(duration.value[key] ?? '')))
const activePreset = computed(() => presets.find(preset =>
  durationFields.every(({ key }) => (duration.value[key] || '').replace(/^0+/, '') === (preset.parts[key] || ''))
))
const fixed = ref(null)
const following = computed({
  get: () => fixed.value === null,
  set: value => { fixed.value = value ? null : props.now }
})
const base = computed(() => following.value ? props.now : fixed.value)
const offset = computed(() => applyOffset(base.value, duration.value, sign.value))

const start = ref(''), end = ref('')
let initialized = false
watch(() => props.section, section => {
  if (section !== 'difference' || initialized) return
  initialized = true
  end.value = props.now
  start.value = new Date(props.now).setHours(0, 0, 0, 0)
}, { immediate: true })
const difference = computed(() => compareTimes(start.value, end.value))
const totals = computed(() => {
  const seconds = difference.value.seconds
  return [
    { label: '总小时', value: Number((seconds / 3600).toFixed(6)) },
    { label: '总分钟', value: Number((seconds / 60).toFixed(6)) },
    { label: '总秒数', value: seconds }
  ]
})

const { replace, canUndo, undo } = useInputUndo([start, end, fixed, sign, duration], () => props.section)
function replaceDuration(parts, command = {}) {
  replace([fixed, sign, duration], () => {
    if (command.now) fixed.value = null
    if (command.sign) sign.value = command.sign
    duration.value = parts
  })
}
function pasteDuration(event) {
  // 普通数字仍由当前字段接收，只有完整表达式才替换整组。
  const command = splitExpression(event.clipboardData.getData('text/plain'))
  const parts = parseDurationParts(command.duration)
  if (!parts) return
  event.preventDefault()
  replaceDuration(parts, command)
}
function applySearch(command) {
  replaceDuration(parseDurationParts(command.duration), { now: true, sign: command.sign })
}
defineExpose({ applySearch })
function reuseResult() {
  replace([fixed], () => { fixed.value = offset.value.ms })
}
function useNow(which) {
  const field = which === 'start' ? start : end
  replace([field], () => { field.value = Date.now() })
}
function swap() {
  replace([start, end], () => {
    const previous = start.value
    start.value = end.value
    end.value = previous
  })
}
</script>

<style scoped>
.follow { display: flex; align-items: center; gap: 6px; cursor: pointer; color: var(--text-secondary); font-weight: 400; font-size: 12px; }
.follow input { width: 14px; height: 14px; }
.duration-group { container-type: inline-size; }
.duration-row .tool-segmented button { padding-inline: 12px; gap: 4px; }
.duration-fields { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; }
.duration-field { position: relative; min-width: 0; }
.duration-field input { width: 100%; padding-inline: 6px 24px; text-align: center; }
.duration-field input:invalid { border-color: var(--error); }
.duration-field span {
  position: absolute;
  top: 50%;
  translate: 0 -50%;
  right: 8px;
  color: var(--text-secondary);
  font-size: 12px;
  pointer-events: none;
}
.duration-field:focus-within span { color: var(--accent); }
@container (max-width: 470px) {
  .duration-fields { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
.time-result .time-title { flex-wrap: wrap; }
.result-tag { overflow-wrap: anywhere; }
.presets { flex-wrap: wrap; margin-top: 3px; }
.presets button { background: transparent; padding: 4px 10px; font-size: 12px; min-height: 29px; color: var(--text-secondary); }
.presets [aria-pressed="true"] { color: var(--accent); border-color: var(--accent-border); background: var(--accent-soft); }
.target-date { display: grid; gap: 5px; color: var(--text-secondary); font-size: 16px; font-weight: 500; }
.target-date time { font: 650 clamp(38px, 4.4vw, 60px)/1.15 var(--font-mono); letter-spacing: -2px; color: var(--text-primary); }
.elapsed { font-size: clamp(20px, 2.1vw, 28px); font-variant-numeric: tabular-nums; }
.swap, .time-result > button { align-self: flex-start; }
.unit-results { display: grid; }
@media (max-height: 650px) {
  .offset-grid .time-card { gap: 10px; padding-block: 12px; }
}
@media (max-width: 960px), (max-height: 700px) {
  .duration-row .tool-segmented button { padding-inline: 8px; }
  .presets button { padding: 3px 7px; }
  .presets { gap: 5px; }
  .target-date { font-size: 14px; }
}
</style>
