import { computed, reactive, ref, toRefs, watch } from 'vue'
import { publishToolStatus } from '../utils/toolStatus.js'

export function usePreferences(api) {
  const values = reactive({
    workDir: '', theme: 'dark', fontSize: 14, recentFiles: [],
    updateCheckOnLaunch: false, recentTabByGroup: {}
  })
  const startOnPortal = ref(false)
  const nativeDark = ref(false)
  const effectiveTheme = computed(() => values.theme === 'system'
    ? (nativeDark.value ? 'dark' : 'light') : values.theme)
  watch(effectiveTheme, theme => { document.documentElement.dataset.theme = theme }, { immediate: true })

  // 脱离响应式对象再交给 IPC，保存期间的原地修改不能改变已发送的快照。
  const snapshot = () => ({
    ...values,
    recentFiles: [...values.recentFiles],
    recentTabByGroup: { ...values.recentTabByGroup }
  })
  let saved = null
  let writing = false
  let pending = null

  async function loadPreferences() {
    try {
      const store = await api.getStore()
      values.workDir = store.workDir || ''
      values.theme = ['dark', 'light', 'system'].includes(store.theme) ? store.theme : 'dark'
      const size = store.fontSize
      values.fontSize = Number.isInteger(size) && size >= 10 && size <= 24 ? size : 14
      values.recentFiles = Array.isArray(store.recentFiles) ? store.recentFiles : []
      values.updateCheckOnLaunch = store.updateCheckOnLaunch === true
      values.recentTabByGroup = store.recentTabByGroup || {}
      nativeDark.value = !!store.nativeDark
      startOnPortal.value = store.startOnPortal === true
      saved = snapshot()
    } catch {
      publishToolStatus('无法读取偏好设置，本次使用默认设置。', 'error')
    }
  }

  watch(snapshot, async next => {
    if (!saved) return
    pending = next
    if (writing) return
    writing = true
    try {
      while (pending) {
        // 只保留等待中的最新状态。失败时保留上次确认值，下次变更会重试差异。
        const target = pending
        pending = null
        const patch = Object.fromEntries(Object.entries(target).filter(
          ([key, value]) => JSON.stringify(value) !== JSON.stringify(saved[key])
        ))
        if (!Object.keys(patch).length) continue
        try {
          const result = await api.setStore(patch)
          if (result?.success === false) throw new Error()
          saved = target
        } catch {
          publishToolStatus('偏好设置未保存，下次修改时将重试。', 'error')
        }
      }
    } finally {
      writing = false
    }
  })

  async function setPortalStart(enabled) {
    try {
      const result = await api.setStore({ startOnPortal: enabled })
      if (result?.success === false) throw new Error()
      startOnPortal.value = enabled
      publishToolStatus(enabled ? '启动时显示网址导航' : '启动时显示编辑器', 'success')
    } catch {
      publishToolStatus('未能保存启动偏好', 'error')
    }
  }

  return { ...toRefs(values), nativeDark, effectiveTheme, startOnPortal, setPortalStart, loadPreferences }
}
