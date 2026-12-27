import { inject, ref, onUnmounted } from 'vue'
import { publishToolStatus } from '../utils/toolStatus.js'

export const TRANSFER_LIMIT = 512 * 1024
function fits(text) {
  if (text.length <= TRANSFER_LIMIT) return true
  publishToolStatus(`当前 ${text.length.toLocaleString()} 字符，超过每侧 ${TRANSFER_LIMIT.toLocaleString()} 字符上限，请分段处理或加载文件。`, 'error')
  return false
}

// 可接收文本输入的目标工具
export const SEND_TARGETS = [
  { tabKey: 'json', subKey: 'json', label: 'JSON 格式化' },
  { tabKey: 'json', subKey: 'yaml', label: 'YAML' },
  { tabKey: 'json', subKey: 'csv', label: 'CSV' },
  { tabKey: 'json', subKey: 'sql', label: 'SQL' },
  { tabKey: 'json', subKey: 'xml', label: 'XML' },
  { tabKey: 'text', subKey: 'case', label: '大小写转换' },
  { tabKey: 'text', subKey: 'sort', label: '排序' },
  { tabKey: 'text', subKey: 'dedupe', label: '去重' },
  { tabKey: 'diff', label: '文本对比 · 原文 A' },
  { tabKey: 'diff', subKey: 'right', label: '文本对比 · 新文 B' },
  { tabKey: 'regex', label: '正则测试' },
  { tabKey: 'encode', subKey: 'base64', label: 'Base64' },
  { tabKey: 'encode', subKey: 'url', label: 'URL 编码' }
]

export const SEND_TO_KEY = Symbol('sendTo')
export const PENDING_INPUT_KEY = Symbol('pendingInput')

export function provideSendTo(setActiveTab, setSubTool) {
  const pendingInput = ref(null)
  const transferRequest = ref(null)
  const inputReaders = new Map()
  function registerInput(tabKey, read) {
    inputReaders.set(tabKey, read)
    return () => { if (inputReaders.get(tabKey) === read) inputReaders.delete(tabKey) }
  }
  function deliver(target, content) {
    if (!fits(content)) return false
    setActiveTab(target.tabKey)
    if (target.subKey && target.tabKey !== 'diff') setSubTool(target.tabKey, target.subKey)
    pendingInput.value = { tabKey: target.tabKey, subKey: target.subKey, content,
      ...(target.pair ? { pair: true, right: target.right } : {}) }
    return true
  }
  function sendTo(tabKey, content, subKey) {
    if (!content || !fits(content) || !SEND_TARGETS.some(t => t.tabKey === tabKey && (t.subKey || null) === (subKey || null))) return false
    const target = { tabKey, subKey: subKey || null }
    const existing = inputReaders.get(tabKey)?.(subKey) || ''
    if (existing) {
      transferRequest.value = { ...target, content, existing, label: SEND_TARGETS.find(t => t.tabKey === tabKey && (t.subKey || null) === (subKey || null))?.label }
      return true
    }
    return deliver(target, content)
  }
  function compareOriginal(content, right) {
    if (!fits(content) || !fits(right)) return false
    const read = inputReaders.get('diff')
    const existing = read?.() || '', existingRight = read?.('right') || ''
    const target = { tabKey: 'diff', pair: true, right }
    if (!existing && !existingRight) return deliver(target, content)
    transferRequest.value = { ...target, label: '文本对比', content, existing, existingRight }
    return true
  }
  function confirmTransfer(action) {
    const request = transferRequest.value
    if (!request) return false
    if (action === 'cancel') { transferRequest.value = null; return true }
    if (!['replace', 'append'].includes(action) || (request.pair && action === 'append')) return false
    const existing = inputReaders.get(request.tabKey)?.(request.subKey) || ''
    const content = action === 'append' ? existing + (existing ? '\n' : '') + request.content : request.content
    if (!deliver(request, content)) return false
    transferRequest.value = null
    return true
  }
  return { sendTo, compareOriginal, pendingInput, registerInput, transferRequest, confirmTransfer }
}

export function useRegisterInput(tabKey, read) {
  const api = inject(SEND_TO_KEY, null)
  const unregister = api?.registerInput?.(tabKey, read)
  onUnmounted(() => unregister?.())
}

export function useSendTo() {
  return inject(SEND_TO_KEY, { sendTo: () => false })
}

export function usePendingInput() {
  return inject(PENDING_INPUT_KEY, ref(null))
}

export function getSendTargets(currentTabKey, currentSubKey) {
  return SEND_TARGETS
    .filter(t => !(t.tabKey === currentTabKey && (t.subKey || null) === (currentSubKey || null)))
    .map(t => ({ key: `${t.tabKey}/${t.subKey || ''}`, label: t.label }))
}
