// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { usePreferences } from '../src/renderer/composables/usePreferences.js'
import { TOOL_STATUS_EVENT } from '../src/renderer/utils/toolStatus.js'

let scope, api, prefs, status
const flush = async () => { await nextTick(); await Promise.resolve() }

beforeEach(() => {
  scope = effectScope()
  api = { getStore: vi.fn(async () => ({ theme: 'light', fontSize: 16 })), setStore: vi.fn(async () => ({ success: true })) }
  status = vi.fn()
  window.addEventListener(TOOL_STATUS_EVENT, status)
  prefs = scope.run(() => usePreferences(api))
})

afterEach(() => {
  scope.stop()
  window.removeEventListener(TOOL_STATUS_EVENT, status)
})

it('写入中再次修改会合并待写状态，原地更新最近文件不会污染在途快照', async () => {
  await prefs.loadPreferences()
  let finish
  api.setStore.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  prefs.recentFiles.value.push('/tmp/first')
  await flush()
  prefs.recentFiles.value.unshift('/tmp/last')
  prefs.theme.value = 'dark'
  await flush()
  prefs.theme.value = 'system'
  await flush()
  expect(api.setStore.mock.calls).toEqual([[{ recentFiles: ['/tmp/first'] }]])
  finish({ success: true })
  await flush()
  expect(api.setStore.mock.calls[1][0]).toEqual({ recentFiles: ['/tmp/last','/tmp/first'], theme: 'system' })
  expect(api.setStore).toHaveBeenCalledTimes(2)
})

it('失败提示不暴露异常内容，下一次变更自动重试差异，恢复成功后不再重复写入', async () => {
  await prefs.loadPreferences()
  api.setStore.mockRejectedValueOnce(new Error('private error detail'))
  prefs.fontSize.value = 18
  await flush()
  expect(status.mock.calls[0][0].detail).toEqual({ tone: 'error', message: '偏好设置未保存，下次修改时将重试。' })
  prefs.theme.value = 'dark'
  await flush()
  expect(api.setStore).toHaveBeenLastCalledWith({ theme: 'dark', fontSize: 18 })
  prefs.theme.value = 'light'
  await flush()
  expect(api.setStore).toHaveBeenLastCalledWith({ theme: 'light' })
})

it('读取失败时不以默认偏好覆盖原配置，启动页只在写入确认后切换', async () => {
  api.getStore.mockRejectedValueOnce(new Error('read'))
  await prefs.loadPreferences()
  prefs.fontSize.value = 20
  await flush()
  expect(api.setStore).not.toHaveBeenCalled()
  api.setStore.mockResolvedValueOnce({ success: false })
  await prefs.setPortalStart(true)
  expect(prefs.startOnPortal.value).toBe(false)
  await prefs.setPortalStart(true)
  expect(prefs.startOnPortal.value).toBe(true)
})

it('兼容旧导航启动页，支持直接打开时间加减，失败保留原值', async () => {
  api.getStore.mockResolvedValueOnce({startOnPortal:true})
  await prefs.loadPreferences()
  expect(prefs.startupTool.value).toBe('portal')
  await prefs.setStartupTool('time/offset')
  expect(api.setStore).toHaveBeenCalledWith({ startupTool: 'time/offset', startOnPortal:false })
  api.setStore.mockResolvedValueOnce({ success:false })
  await prefs.setStartupTool('diff')
  expect(prefs.startupTool.value).toBe('time/offset')
})
