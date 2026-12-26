import { formatDate, parseDate } from './timeHelper.js'

export const LOCAL_FORMAT = 'yyyy-MM-dd HH:mm:ss'
export const localDateTime = ms => formatDate(ms, LOCAL_FORMAT)

const units = [
  { label: '天', short: 'd', seconds: 86400 },
  { label: '小时', short: 'h', seconds: 3600 },
  { label: '分', short: 'm', seconds: 60 },
  { label: '秒', short: 's', seconds: 1 }
]

// 输入框允许直接粘贴完整表达式，前缀映射到可见的起点与方向控件。
export function splitExpression(text) {
  if (text.length > 100) return { duration: text }
  const prefix = text.match(/^\s*(当前时间|现在|now)?\s*([+＋\-－−])\s*/i)
  if (!prefix || /^[+＋\-－−]|^(?:当前时间|现在|now)/i.test(text.slice(prefix[0].length))) {
    return { duration: text }
  }
  return {
    now: Boolean(prefix[1]),
    sign: '+＋'.includes(prefix[2]) ? 1 : -1,
    duration: text.slice(prefix[0].length)
  }
}

export function parseDuration(text) {
  const input = text.trim().toLowerCase()
  if (!input || input.length > 100) return null
  const segment = /(\d+)\s*(天|小时|分钟?|秒钟?|[dhms])\s*/y
  let total = 0
  while (segment.lastIndex < input.length) {
    const match = segment.exec(input)
    if (!match) return null
    const unit = units.find(u => u.short === match[2] || u.label === match[2].replace('钟', ''))
    total += Number(match[1]) * unit.seconds
    if (!Number.isSafeInteger(total)) return null
  }
  return total
}

export function describeDuration(seconds) {
  let remaining = Math.abs(seconds)
  const parts = []
  for (const unit of units) {
    const count = Math.floor(remaining / unit.seconds)
    if (count) parts.push(count + ' ' + unit.label)
    remaining %= unit.seconds
  }
  return (seconds < 0 ? '−' : '') + (parts.join(' ') || '0 秒')
}

export function timeSearchCommand(query) {
  if (query.length > 100) return null
  const { sign, duration } = splitExpression(query)
  if (!sign || parseDuration(duration) === null) return null
  return { sign, duration }
}

// 数字起点来自实时钟或复用的结果，保留夏令时回拨时重复钟点的实际时间戳。
function asSeconds(value) {
  const ms = typeof value === 'number' ? value : parseDate(value.trim())?.getTime()
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null
}

export function applyOffset(base, duration, sign) {
  const start = asSeconds(base)
  if (start === null) return { error: '起点无效，请输入本地日期和时间，格式为 YYYY-MM-DD HH:mm:ss' }
  const amount = parseDuration(duration)
  if (amount === null) return { error: '请输入整数和单位，例如 2天23小时 或 2d 23h' }
  const seconds = start + sign * amount
  const ms = seconds * 1000
  const year = new Date(ms).getFullYear()
  if (!Number.isFinite(year) || year < 0 || year > 9999) return { error: '结果超出四位年份范围，请缩短时长' }
  return { ms, seconds, date: localDateTime(ms), duration: describeDuration(amount) }
}

export function compareTimes(start, end) {
  const from = asSeconds(start)
  const to = asSeconds(end)
  if (from === null || to === null) {
    return { error: (from === null ? '开始' : '结束') + '时间无效，请使用 YYYY-MM-DD HH:mm:ss' }
  }
  const seconds = to - from
  return { seconds, duration: describeDuration(seconds) }
}
