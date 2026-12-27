// 只在 JSON.parse 完成语法校验之后使用。保留转义、数字词法、键顺序和重复键。
function tokens(input) {
  return input.matchAll(/"(?:[^"\\]|\\.)*"|[{}\[\],:]|[^\s{}\[\],:"]+/g)
}

function trackKeys(stack, token, previous) {
  if (token === '{') stack.push(new Set())
  if (token === '}') stack.pop()
  if (token !== ':') return false
  const key = JSON.parse(previous)
  const keys = stack.at(-1)
  if (keys.has(key)) return true
  keys.add(key)
  return false
}

export function layoutJSON(input, pretty) {
  JSON.parse(input)
  let result = '', previous = '', depth = 0, message
  const keys = []
  for (const match of tokens(input)) {
    const token = match[0]
    if (!message && trackKeys(keys, token, previous)) {
      const lines = input.slice(0, match.index).split('\n')
      message = '第 ' + lines.length + ' 行发现重复字段，已按原顺序保留'
    }
    if (pretty) {
      const closing = token === '}' || token === ']'
      const opened = previous === '{' || previous === '['
      if (closing) depth--
      if (previous === ':') result += ' '
      else if (previous === ',' || opened !== closing) result += '\n' + '  '.repeat(depth)
      if (token === '{' || token === '[') depth++
      if (result.length > 32 * 1024 * 1024) throw new Error('缩进后内容过大，请尝试压缩或减小嵌套深度')
    }
    result += token
    previous = token
  }
  return { success: true, result, ...(message ? { message } : {}) }
}

// 比较十进制有效数字与指数，允许 1.20、12e-1 等价，拦截截断、溢出和下溢。
function decimalKey(token) {
  const [base, exponent = '0'] = token.split(/e/i)
  const [integer, fraction = ''] = base.replace(/^-/, '').split('.')
  const digits = (integer + fraction).replace(/^0+/, '')
  if (!digits) return '0'
  const significant = digits.replace(/0+$/, '')
  return significant + 'e' + (Number(exponent) - fraction.length + digits.length - significant.length)
}

export function parseStructuredJSON(input) {
  const parsed = JSON.parse(input)
  const keys = []
  let previous
  for (const match of tokens(input)) {
    const token = match[0]
    if (trackKeys(keys, token, previous)) {
      throw Object.assign(new Error('同一对象含重复字段，请先重命名，或使用 JSON 格式化保留原文'), { position: match.index })
    }
    if (/^[-0-9]/.test(token)) {
      const value = Number(token)
      if (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value)) ||
          decimalKey(token) !== decimalKey(String(value))) {
        throw Object.assign(new Error('数字超出安全精度，请用引号包裹该值，或使用 JSON 格式化保留原文'), { position: match.index })
      }
    }
    previous = token
  }
  return parsed
}
