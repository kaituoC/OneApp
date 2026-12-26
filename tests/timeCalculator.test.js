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
const durationValues = () => [...byLabel('加减时长').querySelectorAll('input')].map(field => field.value)
const zeroDuration = ['0', '0', '0', '0', '0', '0']
async function paste(label, text) {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
  byLabel(label).dispatchEvent(event)
  await nextTick()
  return event.defaultPrevented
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

it('首次打开六项均填 0，无默认快捷时长，结果跟随起点', async () => {
  const panel = byLabel('时间加减')
  expect(durationValues()).toEqual(zeroDuration)
  expect(button(panel, '清零').disabled).toBe(true)
  expect(panel.querySelector('.presets [aria-pressed=true]')).toBeNull()
  await vi.advanceTimersByTimeAsync(1000)
  await click(button(panel, '复制日期时间'))
  expect(writeText).toHaveBeenCalledWith('2026-12-30 10:00:01')
  await set('日', '2')
  await set('日', '0')
  expect(button(panel, '清零').disabled).toBe(true)
  await click(button(panel, '减'))
  expect(panel.querySelector('.result-tag').textContent).toBe('与起点相同')
})

it('选择 2天23小时 后跟随当前时间，复制完整日期，用作起点后冻结并可撤销', async () => {
  const panel = byLabel('时间加减')
  await click(button(panel, '2天23小时'))
  expect(durationValues()).toEqual(['0', '0', '2', '23', '0', '0'])
  expect(button(panel, '2天23小时').getAttribute('aria-pressed')).toBe('true')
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
  await set('秒', '1')
  button(panel, '加').dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowRight' }))
  await nextTick()
  expect(panel.textContent).toContain('2024-02-29')
  section.value = 'cron'
  await nextTick()
  section.value = 'offset'
  await nextTick()
  await click(button(panel, '复制日期时间'))
  expect(writeText).toHaveBeenCalledWith('2024-02-29 23:59:59')
  await paste('日', '当前时间+2天23小时')
  expect(find('.follow input').checked).toBe(true)
  expect(panel.textContent).toContain('2027-01-02')
  await set('分', '15m错误')
  expect(panel.querySelector('[role=alert]')).toBeTruthy()
  expect(button(panel, '复制日期时间')).toBeUndefined()
  expect(button(panel, '用作起点')).toBeUndefined()
})

it('按年月日时分秒独立输入，月末推算、清零和快捷时长都可复用', async () => {
  const panel = byLabel('时间加减')
  const labels = ['年', '月', '日', '时', '分', '秒']
  expect([...byLabel('加减时长').querySelectorAll('input')].map(el => el.getAttribute('aria-label'))).toEqual(labels)
  await set('起始时间', '2023-01-31 08:00:00')
  for (const [i, label] of labels.entries()) await set(label, String(i + 1))
  expect(durationValues()).toEqual(['1', '2', '3', '4', '5', '6'])
  await click(button(panel, '复制日期时间'))
  expect(writeText).toHaveBeenLastCalledWith('2024-04-03 12:05:06')
  await click(button(panel, '清零'))
  expect(durationValues()).toEqual(zeroDuration)
  expect(button(panel, '清零').disabled).toBe(true)
  expect(panel.textContent).toContain('2023-01-31')
  await click(button(panel, '撤销'))
  expect(durationValues()).toEqual(['1', '2', '3', '4', '5', '6'])
  await click(button(panel, '1个月'))
  expect(button(panel, '1个月').getAttribute('aria-pressed')).toBe('true')
  expect(panel.textContent).toContain('2023-02-28')
  expect(durationValues()).toEqual(['0', '1', '0', '0', '0', '0'])
  await set('年', '1')
  expect(button(panel, '1个月').getAttribute('aria-pressed')).toBe('false')
  expect(panel.textContent).toContain('2024-02-29')
  expect(button(panel, '撤销')).toBeUndefined()
  await click(button(panel, '1小时'))
  expect(durationValues()).toEqual(['0', '0', '0', '1', '0', '0'])
})

it('重复点击相同快捷时长仍可撤销，错误输入不选中预设或显示旧结果', async () => {
  const panel = byLabel('时间加减')
  await click(button(panel, '1天'))
  await click(button(panel, '1天'))
  await click(button(panel, '撤销'))
  expect(durationValues()).toEqual(zeroDuration)
  await set('时', '-23')
  expect(panel.querySelector('.presets [aria-pressed=true]')).toBeNull()
  expect(panel.querySelector('[role=alert]')).toBeTruthy()
  expect(byLabel('复制结果时间戳')).toBeNull()
})

it('粘贴组合时长可整组撤销，纯数字和错误表达式交给所在输入框', async () => {
  const panel = byLabel('时间加减')
  await set('起始时间', '2024-03-31 00:00:00')
  expect(await paste('时', '90')).toBe(false)
  expect(await paste('时', '1月--2天')).toBe(false)
  expect(await paste('时', '当前时间-1年2个月')).toBe(true)
  expect(durationValues()).toEqual(['1', '2', '0', '0', '0', '0'])
  expect(find('.follow input').checked).toBe(true)
  expect(panel.textContent).toContain('2025-10-30')
  await click(button(panel, '撤销'))
  expect(find('.follow input').checked).toBe(false)
  expect(button(panel, '加').getAttribute('aria-checked')).toBe('true')
  expect(durationValues()).toEqual(zeroDuration)
  expect(await paste('年', '-1mo')).toBe(true)
  expect(panel.textContent).toContain('2024-02-29')
})

it('搜索命令按当前时间计算，替换可撤销，错误表达式不触发', async () => {
  for (const input of ['--1h', '+-2d', '+1d?', 'now+', '普通搜索', '1s']) {
    expect(timeSearchCommand(input)).toBeNull()
  }
  await set('起始时间', '2024-01-01 00:00:00')
  await set('分', '5')
  tab.value.applySearch(timeSearchCommand('- 1h 30m'))
  await nextTick()
  const panel = byLabel('时间加减')
  expect(panel.textContent).toContain('08:30:00')
  await click(button(panel, '撤销'))
  expect(byLabel('分').value).toBe('5')
  expect(panel.textContent).toContain('00:05:00')
  await click(button(panel, '1小时'))
  expect(panel.textContent).toContain('01:00:00')
  tab.value.applySearch(timeSearchCommand('+2年2个月'))
  await nextTick()
  expect(durationValues()).toEqual(['2', '2', '0', '0', '0', '0'])
  expect(panel.textContent).toContain('2029-02-28')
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
