import { format as formatSqlText } from 'sql-formatter'
import { XMLValidator } from 'fast-xml-parser'

function formatError(kind, message) {
  return {
    success: false,
    error: message,
    displayMessage: `✗ ${kind} 处理错误：${message}`
  }
}

function validateInput(kind, input) {
  if (!String(input || '').trim()) {
    return formatError(kind, `${kind} 内容不能为空`)
  }
  return null
}

export function formatSQL(input) {
  const inputError = validateInput('SQL', input)
  if (inputError) return inputError

  try {
    return {
      success: true,
      result: formatSqlText(input, { language: 'sql', keywordCase: 'upper' }),
      message: 'SQL 格式化完成'
    }
  } catch (error) {
    return formatError('SQL', error.message || 'SQL 格式化失败')
  }
}

export function minifySQL(input) {
  const inputError = validateInput('SQL', input)
  if (inputError) return inputError

  return {
    success: true,
    result: collapseWhitespaceOutsideQuotes(input),
    message: 'SQL 压缩完成'
  }
}

export function formatXML(input) {
  const inputError = validateInput('XML', input)
  if (inputError) return inputError

  const validation = validateXML(input)
  if (!validation.success) return validation

  return {
    success: true,
    result: layoutXML(input, true),
    message: 'XML 格式化完成'
  }
}

export function minifyXML(input) {
  const inputError = validateInput('XML', input)
  if (inputError) return inputError

  const validation = validateXML(input)
  if (!validation.success) return validation

  return {
    success: true,
    result: layoutXML(input, false),
    message: 'XML 压缩完成'
  }
}

function validateXML(input) {
  const result = XMLValidator.validate(input)
  if (result === true) return { success: true }
  const err = result?.err
  const location = err?.line ? `第${err.line}行，第${err.col || 1}列，` : ''
  return formatError('XML', `${location}${err?.msg || 'XML 结构无效'}`)
}

function collapseWhitespaceOutsideQuotes(input) {
  let result = '', i = 0
  while (i < input.length) {
    const start = i, c = input[i++]
    if (/\s/.test(c)) {
      while (i < input.length && /\s/.test(input[i])) i++
      if (i < input.length && result && !/[\r\n]$/.test(result)) result += ' '
      continue
    }
    if ((c === '-' && input[i] === '-') || c === '#') {
      // 保留终止行注释的换行，包括 CRLF。
      while (i < input.length && !/[\r\n]/.test(input[i])) i++
      if (input[i] === '\r') i++
      if (input[i] === '\n') i++
    } else if (c === '/' && input[i] === '*') {
      i++
      let depth = 1
      while (depth && i < input.length) {
        if (input.startsWith('/*', i)) { depth++; i += 2 }
        else if (input.startsWith('*/', i)) { depth--; i += 2 }
        else i++
      }
    } else if (c === '$') {
      const delimiter = input.slice(start).match(/^\$(?:[A-Za-z_]\w*)?\$/)?.[0]
      if (delimiter) {
        const end = input.indexOf(delimiter, start + delimiter.length)
        i = end === -1 ? input.length : end + delimiter.length
      }
    } else if ("'\"`[".includes(c)) {
      const end = c === '[' ? ']' : c
      while (i < input.length) {
        const next = input[i++]
        if (next === '\\' && c !== '[') i++
        else if (next === end) {
          if (input[i] !== end) break
          i++
        }
      }
    }
    result += input.slice(start, i)
  }
  return result
}

// 只重排元素之间的缩进。文本、混合内容、CDATA 和显式保留空白的子树整体输出。
function layoutXML(input, pretty) {
  const source = input.trim()
  if (source.includes('<!DOCTYPE')) return source
  const tokens = source.match(/<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(?:[^'">]|"[^"]*"|'[^']*')+>|[^<]+/g) || []
  if (tokens.join('') !== source) return source
  const stack = [], protectedEnds = new Map()
  for (const [index, token] of tokens.entries()) {
    if (token.startsWith('</')) {
      const node = stack.pop()
      if (!node) return source
      if (node.preserve || !node.hasElement) protectedEnds.set(node.start, index)
    } else if (token.startsWith('<') && !token.startsWith('<![CDATA[')) {
      if (stack.length) stack.at(-1).hasElement = true
      if (!/^<[!?]/.test(token) && !token.endsWith('/>')) {
        stack.push({ start: index, preserve: /\bxml:space\s*=\s*["']preserve["']/.test(token) })
      }
    } else if (stack.length && (token.trim() || !/[\n\r]/.test(token))) {
      stack.at(-1).preserve = true
    }
  }
  const lines = []
  let depth = 0, padding = 0
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (!token.trim()) continue
    if (token.startsWith('</')) depth--
    if (depth < 0 || (pretty && (padding += depth * 2) > 32 * 1024 * 1024)) return source
    const indent = pretty ? '  '.repeat(depth) : ''
    if (protectedEnds.has(i)) {
      const end = protectedEnds.get(i)
      lines.push(indent + tokens.slice(i, end + 1).join(''))
      i = end
    } else {
      lines.push(indent + token)
      if (!/^<[!?/]/.test(token) && !token.endsWith('/>')) depth++
    }
  }
  return lines.join(pretty ? '\n' : '')
}
