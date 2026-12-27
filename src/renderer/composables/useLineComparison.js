import { computed, onUnmounted, ref, shallowRef, watch } from 'vue'
import { compareLines } from '../utils/diffHelper.js'

export function useLineComparison(textA, textB) {
  const result = shallowRef(null)
  const busy = ref(false), error = ref('')
  const showDiff = computed(() => !!result.value)
  let worker = null
  function reset() {
    worker?.terminate()
    worker = null
    busy.value = false
    error.value = ''
    result.value = null
  }
  watch([textA, textB], reset, { flush: 'sync' })
  onUnmounted(reset)
  function compare() {
    reset()
    const a = textA.value, b = textB.value
    try {
      if (typeof Worker === 'undefined' || a.length + b.length < 4096) {
        result.value = compareLines(a, b)
        return
      }
      busy.value = true
      const current = new Worker(new URL('../workers/diff.worker.js', import.meta.url), { type: 'module' })
      worker = current
      function finish(data) {
        if (worker !== current) return
        reset()
        if (data.result) result.value = data.result
        else error.value = data.error || '对比失败，请分段重试'
      }
      current.onmessage = ({ data }) => finish(data)
      current.onerror = () => finish({})
      current.postMessage({ a, b })
    } catch (cause) {
      reset()
      error.value = cause.message
    }
  }
  return { result, busy, error, showDiff, reset, compare }
}
