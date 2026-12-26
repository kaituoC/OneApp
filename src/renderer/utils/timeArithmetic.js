import { formatDate, parseDate } from './timeHelper.js'

export const LOCAL_FORMAT = 'yyyy-MM-dd HH:mm:ss'
export const localDateTime = ms => formatDate(ms, LOCAL_FORMAT)

export const durationFields = [
  { key: 'years', label: '年', aliases: ['y'] },
  { key: 'months', label: '月', aliases: ['个月', 'mo'] },
  { key: 'days', label: '日', aliases: ['天', 'd'], seconds: 86400, display: '天' },
  { key: 'hours', label: '时', aliases: ['小时', 'h'], seconds: 3600, display: '小时' },
  { key: 'minutes', label: '分', aliases: ['分钟', 'm'], seconds: 60 },
  { key: 'seconds', label: '秒', aliases: ['秒钟', 's'], seconds: 1 }
]
const fixedUnits = durationFields.filter(unit => unit.seconds)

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

// 和输入框共用字符串值。未指定的项留空，重复单位合并，不提前折算年月。
export function parseDurationParts(text) {
  const input = text.trim().toLowerCase()
  if (!input || input.length > 100) return null
  const segment = /(\d+)\s*([a-z]+|[\u4e00-\u9fff]+)\s*/y
  const parts = {}
  while (segment.lastIndex < input.length) {
    const match = segment.exec(input)
    if (!match) return null
    const unit = durationFields.find(u => u.label === match[2] || u.aliases.includes(match[2]))
    if (!unit) return null
    const count = Number(parts[unit.key] ?? 0) + Number(match[1])
    if (!Number.isSafeInteger(count)) return null
    parts[unit.key] = String(count)
  }
  return parts
}

function readDuration(input) {
  const parts = typeof input === 'string' ? parseDurationParts(input) : input
  if (!parts || durationFields.some(({ key }) => !/^\d*$/.test(parts[key] ?? ''))) return null
  const years = Number(parts.years || 0)
  const months = Number(parts.months || 0)
  const seconds = fixedUnits.reduce((sum, unit) => sum + Number(parts[unit.key] || 0) * unit.seconds, 0)
  if (!Number.isSafeInteger(years * 12 + months) || !Number.isSafeInteger(seconds)) return null
  return { years, months, seconds }
}

// 仅固定时长能在未指定起点时换算成秒。
export function parseDuration(text) {
  const amount = readDuration(text)
  return amount && !amount.years && !amount.months ? amount.seconds : null
}

export function describeDuration(seconds) {
  let remaining = Math.abs(seconds)
  const parts = []
  for (const unit of fixedUnits) {
    const count = Math.floor(remaining / unit.seconds)
    if (count) parts.push(count + ' ' + (unit.display || unit.label))
    remaining %= unit.seconds
  }
  return (seconds < 0 ? '−' : '') + (parts.join(' ') || '0 秒')
}

export function timeSearchCommand(query) {
  if (query.length > 100) return null
  const { sign, duration } = splitExpression(query)
  if (!sign || !readDuration(duration)) return null
  return { sign, duration }
}

// 数字起点来自实时钟或复用的结果，保留夏令时回拨时重复钟点的实际时间戳。
function asSeconds(value) {
  const ms = typeof value === 'number' ? value : parseDate(value.trim())?.getTime()
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : null
}

function shiftMonths(start, delta) {
  if (!delta) return start
  const date = new Date(start * 1000)
  const target = date.getFullYear() * 12 + date.getMonth() + delta
  if (target < 0 || target >= 10000 * 12) return NaN
  const year = Math.floor(target / 12), month = target % 12
  // UTC 只用于求目标月天数。一次设置本地年月日，避免 31 日溢出或 00–99 年被补成 19xx。
  const last = new Date(0)
  last.setUTCFullYear(year, month + 1, 0)
  return date.setFullYear(year, month, Math.min(date.getDate(), last.getUTCDate())) / 1000
}

export function applyOffset(base, duration, sign) {
  const start = asSeconds(base)
  if (start === null) return { error: '起点无效，请输入本地日期和时间，格式为 YYYY-MM-DD HH:mm:ss' }
  const amount = readDuration(duration)
  if (!amount) return { error: '请在各项中填写非负整数，留空按 0 计算' }
  const { years, months, seconds: elapsed } = amount
  const seconds = shiftMonths(start, sign * (years * 12 + months)) + sign * elapsed
  const ms = seconds * 1000
  const year = new Date(ms).getFullYear()
  if (!Number.isFinite(year) || year < 0 || year > 9999) return { error: '结果超出四位年份范围，请缩短时长' }
  const parts = []
  if (years) parts.push(years + ' 年')
  if (months) parts.push(months + ' 个月')
  if (elapsed || !parts.length) parts.push(describeDuration(elapsed))
  return { ms, seconds, date: localDateTime(ms), duration: parts.join(' ') }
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
