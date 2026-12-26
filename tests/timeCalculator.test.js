// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import TimeTab from '../src/renderer/components/TimeTab.vue'
import { timeSearchCommand } from '../src/renderer/utils/timeArithmetic.js'

let app, host, writeText, section, active, tab
const find = selector => host.querySelector(selector)
const byLabel = value => find('[aria-label="' + value + '"]')
const click = async element => { element.click(); await nextTick() }
const button = (root, text) => [...root.querySelectorAll('button')].find(b => b.textContent.trim() === text)
async function set(label, text) {
  const field = byLabel(label)
  field.value = text
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
}

beforeEach(async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 30, 10, 0, 0))
  writeText = vi.fn().mockResolvedValue({ success: true })
  window.electronAPI = { clipboard: { writeText } }
  host = document.createElement('div')
  document.body.appendChild(host)
  section = ref('offset')
  active = ref(true)
  tab = ref(null)
  app = createApp({ render: () => h(TimeTab, { ref: tab, subTool: section.value, isActive: active.value }) })
  app.mount(host)
  await nextTick()
})
afterEach(() => {
  app.unmount()
  host.remove()
  delete window.electronAPI
  vi.useRealTimers()
})

it('跟随当前时间，复制完整日期，用作起点后冻结并可撤销', async () => {
  const panel = byLabel('时间加减')
  expect(panel.textContent).toContain('2027-01-02')
  expect(panel.textContent).toContain('09:00:00')
  await vi.advanceTimersByTimeAsync(1000)
  await click(button(panel, '复制日期时间'))
  expect(writeText).toHaveBeenCalledWith('2027-01-02 09:00:01')
  await click(button(panel, '用作起点'))
  await vi.advanceTimersByTimeAsync(2000)
  expect(byLabel('起始时间').value).toBe('2027-01-02 09:00:01')
  expect(find('.follow input').checked).toBe(false)
  await click(button(panel, '撤销'))
  expect(byLabel('起始时间').value).toBe('2026-12-30 10:00:03')
})

it('固定日期、减法和键盘选择，不同子工具间保留草稿', async () => {
  const panel = byLabel('时间加减')
  await set('起始时间', '2024-03-01 00:00:00')
  await set('加减时长', '1秒')
  button(panel, '加').dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowRight' }))
  await nextTick()
  expect(panel.textContent).toContain('2024-02-29')
  section.value = 'cron'
  await nextTick()
  section.value = 'offset'
  await nextTick()
  await click(button(panel, '复制日期时间'))
  expect(writeText).toHaveBeenCalledWith('2024-02-29 23:59:59')
  await set('加减时长', '当前时间+2天23小时')
  expect(find('.follow input').checked).toBe(true)
  expect(panel.textContent).toContain('2027-01-02')
  await set('加减时长', '15m错误')
  expect(panel.querySelector('[role=alert]')).toBeTruthy()
  expect(button(panel, '复制日期时间')).toBeUndefined()
  expect(button(panel, '用作起点')).toBeUndefined()
})

it('搜索命令按当前时间计算，替换可撤销，错误表达式不触发', async () => {
  for (const input of ['--1h', '+-2d', '+1d?', 'now+', '普通搜索', '1s']) {
    expect(timeSearchCommand(input)).toBeNull()
  }
  await set('起始时间', '2024-01-01 00:00:00')
  await set('加减时长', '5分')
  tab.value.applySearch(timeSearchCommand('- 1h 30m'))
  await nextTick()
  const panel = byLabel('时间加减')
  expect(panel.textContent).toContain('08:30:00')
  await click(button(panel, '撤销'))
  expect(byLabel('加减时长').value).toBe('5分')
  expect(panel.textContent).toContain('00:05:00')
  await click(button(panel, '1小时'))
  expect(panel.textContent).toContain('01:00:00')
})

it('时间差交换起止可撤销，负数与零均按原值复制，错误不会显示旧结果', async () => {
  section.value = 'difference'
  await nextTick()
  const panel = byLabel('时间差')
  await set('开始时间', '2025-02-03 00:00:00')
  await set('结束时间', '2025-02-03 00:01:30')
  await click(button(panel, '交换起止时间'))
  await click(byLabel('复制总秒数'))
  expect(writeText).toHaveBeenCalledWith('-90')
  await click(button(panel, '撤销'))
  expect(panel.textContent).toContain('1 分 30 秒')
  await set('结束时间', '2025-02-03 00:00:00')
  await click(byLabel('复制总秒数'))
  expect(writeText).toHaveBeenLastCalledWith('0')
  await set('结束时间', '2025-02-30 00:00:00')
  expect(panel.querySelector('[role=alert]')).toBeTruthy()
  expect(byLabel('复制总秒数')).toBeNull()
})

it('隐藏页面时停表，切回来立即校时', async () => {
  active.value = false
  await nextTick()
  expect(vi.getTimerCount()).toBe(0)
  vi.setSystemTime(new Date(2027, 0, 1, 12, 30, 40))
  active.value = true
  await nextTick()
  expect(byLabel('起始时间').value).toBe('2027-01-01 12:30:40')
})
