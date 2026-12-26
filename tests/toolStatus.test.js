// @vitest-environment jsdom

import { describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import StatusBar from '../src/renderer/components/StatusBar.vue'
import { publishToolStatus, TOOL_STATUS_EVENT } from '../src/renderer/utils/toolStatus.js'

describe('tool status event', () => {
  it('切换任务后不保留上一项的成功提示', async () => {
    vi.stubGlobal('__APP_VERSION__', 'test')
    vi.stubGlobal('__BUILD_DATE__', 'test')
    const task = ref('时间转换')
    const host = document.createElement('div')
    const app = createApp({ render: () => h(StatusBar, { activeTab: 'time', task: task.value }) })
    try {
      app.mount(host)
      publishToolStatus('复制成功', 'success')
      await nextTick()
      expect(host.textContent).toContain('复制成功')
      task.value = '时间差'
      await nextTick()
      expect(host.textContent).toContain('时间差')
      expect(host.textContent).not.toContain('复制成功')
    } finally {
      app.unmount()
      vi.unstubAllGlobals()
    }
  })
  it('publishes scoped feedback for the global status bar', () => {
    const listener = vi.fn()
    window.addEventListener(TOOL_STATUS_EVENT, listener, { once: true })

    publishToolStatus('格式化完成', 'success')

    expect(listener).toHaveBeenCalledTimes(1)
    expect(listener.mock.calls[0][0].detail).toEqual({ message: '格式化完成', tone: 'success' })
  })
})
