<template>
  <div class="time-field">
    <input type="text" :aria-label="label" :value="text" placeholder="YYYY-MM-DD HH:mm:ss" @keydown.enter="$emit('confirm')"
      spellcheck="false" @input="emit('update:modelValue', $event.target.value)" @focus="$event.target.select()" />
    <button class="tool-icon-button" :title="'选择' + label" :aria-label="'选择' + label" @click="showPicker">
      <CalendarDays :size="16" />
    </button>
    <input ref="picker" class="sr-only" :aria-label="label + '日历'" tabindex="-1" type="datetime-local" step="1"
      @change="pick($event.target.value)" />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { CalendarDays } from 'lucide-vue-next'
import { localDateTime } from '../utils/timeArithmetic.js'
import { parseDate } from '../utils/timeHelper.js'

const props = defineProps({
  label: { type: String, required: true },
  modelValue: { type: [String, Number], required: true }
})
const emit = defineEmits(['update:modelValue', 'confirm'])
const picker = ref(null)
const text = computed(() => typeof props.modelValue === 'number' ? localDateTime(props.modelValue) : props.modelValue)
function showPicker() {
  // 打开时取一次快照，避免实时钟每秒覆盖尚未确认的日历选择。
  picker.value.value = parseDate(text.value) ? text.value.replace(' ', 'T') : ''
  picker.value.showPicker()
}
function pick(value) {
  if (!value) return
  emit('update:modelValue', value.replace('T', ' ') + (value.length === 16 ? ':00' : ''))
}
</script>

<style scoped>
.time-field { flex: 1; display: flex; min-width: 0; position: relative; align-items: center; }
input[type="text"] { width: 100%; min-width: 0; padding-right: 39px; }
.tool-icon-button { position: absolute; right: 5px; background: transparent; border-color: transparent; }
.sr-only { right: 0; bottom: 0; padding: 0; pointer-events: none; }
</style>
