// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PENDING_INPUT_KEY } from '../src/renderer/composables/useSendTo.js'
import { createApp, nextTick, ref } from 'vue'

const fileMocks = vi.hoisted(() => ({
  openFile: vi.fn(),
  readFile: vi.fn()
}))

const diffCalls = vi.hoisted(() => vi.fn())
vi.mock('../src/renderer/utils/fileHelper.js', () => fileMocks)
vi.mock('../src/renderer/utils/diffHelper.js', async () => {
  const actual = await vi.importActual('../src/renderer/utils/diffHelper.js')
  return {
    ...actual,
    compareLines: (...args) => {
      diffCalls(...args)
      return actual.compareLines(...args)
    }
  }
})

const { default: DiffTab } = await import('../src/renderer/components/DiffTab.vue')

const mountedApps = []

function mountDiffTab(pending) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const app = createApp(DiffTab, { fontSize: 14, workDir: '/workspace' })
  if (pending) app.provide(PENDING_INPUT_KEY, pending)
  app.mount(host)
  mountedApps.push(app)
  return host
}

function findButton(host, label) {
  return [...host.querySelectorAll('button')]
    .find(button => button.textContent.trim() === label)
}

async function setTextarea(textarea, value) {
  textarea.value = value
  textarea.dispatchEvent(new Event('input', { bubbles: true }))
  await nextTick()
}

async function click(element) {
  element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  await nextTick()
}

async function flushAsyncUi() {
  await Promise.resolve()
  await Promise.resolve()
  await nextTick()
}

describe('DiffTab edit and result workflow', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fileMocks.openFile.mockResolvedValue('')
    fileMocks.readFile.mockResolvedValue('')
  })

  afterEach(() => {
    while (mountedApps.length) mountedApps.pop().unmount()
    document.body.innerHTML = ''
  })

  it('preserves inputs when editing again and clears only the selected side', async () => {
    const host = mountDiffTab()
    let [textA, textB] = host.querySelectorAll('textarea')
    await setTextarea(textA, 'line 1\nold value')
    await setTextarea(textB, 'line 1\nnew value')

    await click(findButton(host, '对比'))
    expect(host.querySelectorAll('textarea')).toHaveLength(0)
    expect(findButton(host, '编辑内容')).toBeTruthy()

    await click(findButton(host, '编辑内容'))
    ;[textA, textB] = host.querySelectorAll('textarea')
    expect(textA.value).toBe('line 1\nold value')
    expect(textB.value).toBe('line 1\nnew value')

    await setTextarea(textA, 'replacement')
    await click(host.querySelector('[aria-label="清空文本 B"]'))
    ;[textA, textB] = host.querySelectorAll('textarea')
    expect(textA.value).toBe('replacement')
    expect(textB.value).toBe('')
    expect(document.activeElement).toBe(textB)

    await setTextarea(textB, 'next comparison')
    await click(findButton(host, '对比'))
    expect(host.textContent).toContain('replacement')
    expect(host.textContent).toContain('next comparison')

    await click(findButton(host, '清空全部'))
    ;[textA, textB] = host.querySelectorAll('textarea')
    expect(textA.value).toBe('')
    expect(textB.value).toBe('')
    expect(host.querySelector('.diff-summary')).toBeNull()
  })

  it('refreshes once for result-side file loading and swapping but not view changes', async () => {
    const host = mountDiffTab()
    const [textA, textB] = host.querySelectorAll('textarea')
    await setTextarea(textA, 'base text')
    await setTextarea(textB, 'changed text')

    expect(diffCalls).not.toHaveBeenCalled()
    await click(findButton(host, '对比'))

    expect(diffCalls).toHaveBeenCalledTimes(1)

    await click(findButton(host, '统一'))
    await click(findButton(host, '并排'))
    expect(diffCalls).toHaveBeenCalledTimes(1)

    fileMocks.openFile.mockResolvedValueOnce('/workspace/loaded.txt')
    fileMocks.readFile.mockResolvedValueOnce('loaded text')
    await click(findButton(host, '加载文件A'))
    await flushAsyncUi()
    expect(diffCalls).toHaveBeenCalledTimes(2)
    expect(host.querySelector('.left .remove .line-text')?.textContent).toBe('loaded text')

    await click(findButton(host, '交换'))
    expect(diffCalls).toHaveBeenCalledTimes(3)
    expect(host.querySelector('.left .remove .line-text')?.textContent).toBe('changed text')
    expect(host.querySelector('.right .add .line-text')?.textContent).toBe('loaded text')
  })

  it('对比原文只渲染视窗，单侧传入时清掉旧结果，支持撤销', async () => {
    const pending = ref(null), host = mountDiffTab(pending)
    const a = 'a\n'.repeat(2000)
    pending.value = { tabKey:'diff', pair:true, content:a, right:a+'end' }
    await flushAsyncUi()
    expect(host.querySelector('.diff-summary')).toBeTruthy()
    expect(host.querySelectorAll('.diff-line').length).toBeLessThan(120)
    pending.value = { tabKey:'diff', content:'new' }
    await flushAsyncUi()
    expect(host.querySelector('.diff-summary')).toBeNull()
    expect(host.querySelector('textarea').value).toBe('new')
    await click(findButton(host,'撤销输入操作'))
    expect(host.querySelector('textarea').value).toBe(a)
  })
})
