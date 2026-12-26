<template>
  <section class="clock-strip" aria-label="当前时间概览">
    <canvas ref="dial" width="240" height="240" aria-hidden="true"></canvas>
    <div class="clock-column">
      <div class="clock-label"><span class="live-dot"></span>本地时间 <span class="zone">{{ zone }}</span></div>
      <div class="clock-value">
        <time>{{ local.slice(11, 16) }}<span>{{ local.slice(16) }}</span></time>
        <button class="tool-icon-button" title="复制当前日期时间" aria-label="复制当前日期时间" @click="emit('copy', local)"><Copy :size="15" /></button>
      </div>
      <div class="clock-detail">{{ local.slice(0, 10) }} &nbsp; {{ weekday.format(now) }}</div>
    </div>
    <div class="clock-column unix">
      <div class="clock-label">Unix 时间戳</div>
      <div class="clock-value">
        <time>{{ timestamp }}</time>
        <button class="tool-icon-button" title="复制当前时间戳" aria-label="复制当前时间戳" @click="emit('copy', timestamp)"><Copy :size="15" /></button>
      </div>
      <div class="tool-segmented" role="radiogroup" aria-label="当前时间戳单位" @keydown="handleSegmentedKeydown">
        <button v-for="(label, key) in { second: '秒', millisecond: '毫秒' }" :key="key"
          role="radio" :aria-checked="mode === key" :class="{ active: mode === key }" @click="mode = key">{{ label }}</button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, watchEffect } from 'vue'
import { Copy } from 'lucide-vue-next'
import { handleSegmentedKeydown } from '../utils/segmentedControl.js'
import { localDateTime } from '../utils/timeArithmetic.js'

const props = defineProps({ now: { type: Number, required: true } })
const emit = defineEmits(['copy'])
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
const weekday = new Intl.DateTimeFormat('zh-CN', { weekday: 'long' })
const mode = ref('second')
const local = computed(() => localDateTime(props.now))
const timestamp = computed(() => mode.value === 'second' ? Math.floor(props.now / 1000) : props.now)
const dial = ref(null)

// 秒刻度随当前秒数点亮。指针与数字显示使用同一时刻，不另启定时器。
watchEffect(() => {
  if (!dial.value || typeof CanvasRenderingContext2D === 'undefined') return
  const ctx = dial.value.getContext('2d')
  if (!ctx) return
  const date = new Date(props.now)
  const minute = date.getMinutes(), second = date.getSeconds()
  ctx.setTransform(2, 0, 0, 2, 120, 120)
  ctx.clearRect(-60, -60, 120, 120)
  ctx.lineCap = 'round'
  function mark(turn, start, end, width, color) {
    ctx.save()
    ctx.rotate(2 * Math.PI * turn)
    ctx.beginPath()
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.moveTo(0, -start)
    ctx.lineTo(0, -end)
    ctx.stroke()
    ctx.restore()
  }
  for (let i = 0; i < 60; i++) {
    const major = i % 5 === 0
    mark(i / 60, major ? 45 : 50, 54, major ? 2.6 : 1.6, i <= second ? '#77f6dc' : major ? '#dfd9ff' : '#938abd')
  }
  mark((date.getHours() + minute / 60) / 12, 0, 23, 4, '#f6f3ff')
  mark((minute + second / 60) / 60, 0, 37, 3, '#f6f3ff')
  mark(second / 60, -9, 43, 1.6, '#77f6dc')
  mark(0, 0, 0, 7, '#77f6dc')
})
</script>

<style scoped>
.clock-strip {
  flex: none;
  display: grid;
  grid-template-columns: auto 1fr 1fr;
  align-items: center;
  gap: clamp(22px, 3vw, 42px);
  padding: 24px clamp(30px, 4vw, 58px);
  color: #f8f8ff;
  border-radius: 18px;
  border: 1px solid #9381ed55;
  background:
    radial-gradient(ellipse at 94% 150%, #26888c77, transparent 55%),
    radial-gradient(ellipse at 20% -35%, #7654ec99, transparent 65%),
    linear-gradient(115deg, #30275e, #1e1d40 62%, #162337);
  position: relative;
  isolation: isolate;
}
.clock-strip::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: radial-gradient(#cdc4ff38 0.8px, transparent 1px) 0 0 / 12px 12px;
  mask-image: linear-gradient(90deg, transparent 20%, black 48%, transparent 75%, #0009);
  border-radius: inherit;
}
canvas { width: 116px; height: 116px; }
.clock-column { display: grid; justify-items: start; gap: 7px; min-width: 0; }
.unix { padding-left: clamp(30px, 5vw, 80px); border-left: 1px solid #ffffff2b; }
.clock-label, .clock-detail { color: #dddaf8; font-size: 13px; display: flex; align-items: center; gap: 9px; }
.clock-label { font-weight: 600; }
.zone { color: #c0bbdf; font-size: 12px; font-weight: 400; }
.live-dot { width: 7px; height: 7px; background: #77f6dc; border-radius: 50%; box-shadow: 0 0 10px #5ffadb88; }
.clock-value { display: flex; gap: 16px; align-items: center; font-variant-numeric: tabular-nums; }
time { font: 600 clamp(36px, 4vw, 52px)/1.1 var(--font-mono); letter-spacing: -2px; }
time span { color: #85f4df; }
.unix time { font-size: clamp(24px, 2.8vw, 34px); letter-spacing: -1px; }
button, .tool-segmented { border-color: #ffffff29; background: #ffffff0a; }
button { color: #e8e5ff; }
button:hover:not(:disabled) { background: #ffffff22; border-color: #ffffff55; }
.tool-segmented button { color: #e8e5ff; font-size: 12px; min-height: 25px; padding: 2px 14px; }
.tool-segmented button.active { background: #edeaff; color: #372972; font-weight: 600; }
.clock-strip button:focus-visible { outline-color: #81f7e4; }
@media (max-width: 960px), (max-height: 700px) {
  .clock-strip { padding: 13px 22px; gap: 19px; border-radius: 13px; }
  canvas { width: 80px; height: 80px; }
  .clock-column { gap: 4px; }
  .clock-value { gap: 10px; }
  time { font-size: 32px; }
  .unix time { font-size: 23px; }
  .unix { padding-left: 24px; }
  .clock-detail, .clock-label { font-size: 12px; }
}
@media (max-width: 680px) {
  canvas, .zone { display: none; }
  .clock-strip { grid-template-columns: 1fr 1.2fr; padding: 12px; }
  .unix { padding-left: 12px; }
}
@media (max-width: 490px) {
  .clock-strip { grid-template-columns: 1fr; }
  .unix { padding: 0; border: none; }
}
</style>
