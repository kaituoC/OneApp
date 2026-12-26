import { describe, expect, it } from 'vitest'
import { applyOffset, compareTimes, parseDuration, parseDurationParts, splitExpression, timeSearchCommand } from '../src/renderer/utils/timeArithmetic.js'

describe('本地时刻推算', () => {
  it.each(['当前时间+2天23小时', '现在 ＋ 2天 23小时', 'now + 2D 23h'])('识别 %s 并跨年', expression => {
    const parts = splitExpression(expression)
    expect(parts).toMatchObject({ now: true, sign: 1 })
    const result = applyOffset(new Date(2026, 11, 30, 10, 0, 0, 999).getTime(), parts.duration, parts.sign)
    expect(result.date).toBe('2027-01-02 09:00:00')
    expect(result.ms).toBe(result.seconds * 1000)
  })

  it('从指定日期倒推到闰日，允许零和超出单个钟面的时长', () => {
    const base = '2024-03-01 00:00:00'
    expect(splitExpression('-1s')).toEqual({ now: false, sign: -1, duration: '1s' })
    expect(applyOffset(base, '1秒', -1).date).toBe('2024-02-29 23:59:59')
    expect(applyOffset(base, '0h', 1).date).toBe(base)
    expect(parseDuration('1天 29h 1分钟 60秒钟')).toBe(190920)
    expect(parseDuration('10分5秒')).toBe(605)
    expect(applyOffset('2025-02-29 00:00:00', '1d', 1).error).toBeTruthy()
  })

  it.each(['', '10', '1.5h', '1M1x', '2天-1h', '3小时abc', '1天 2', '9'.repeat(90)+'d'])('拒绝不完整或越界的时长 %s', input => {
    expect(parseDuration(input)).toBeNull()
    expect(applyOffset(0, input, 1)).not.toHaveProperty('ms')
  })

  it.each([
    ['2024-01-31', '1个月', 1, '2024-02-29'],
    ['2025-03-31', '1月', -1, '2025-02-28'],
    ['2024-02-29', '1年', 1, '2025-02-28'],
    ['2024-02-29', '1年1个月', 1, '2025-03-29'],
    ['2024-01-31', '1mo1日', 1, '2024-03-01'],
    ['2024-03-31', '1个月1天', -1, '2024-02-28'],
    ['2025-01-31', '13个月', -1, '2023-12-31'],
    ['0099-01-31', '1年1个月', 1, '0100-02-28'],
    ['0000-01-31', '1月', 1, '0000-02-29']
  ])('从 %s 按日历推算 %s，方向 %i，得到 %s', (from, duration, sign, expected) => {
    expect(applyOffset(from + ' 14:35:06', duration, sign).date).toBe(expected + ' 14:35:06')
  })

  it('年月先定位到目标月，再加实际经过秒数，允许分项留空和进位', () => {
    const base = '2024-01-31 23:59:59'
    const parts = parseDurationParts('1y 1mo 1日 2时 60M 30秒30s')
    expect(parts).toEqual({ years: '1', months: '1', days: '1', hours: '2', minutes: '60', seconds: '60' })
    expect(applyOffset(base, parts, 1)).toMatchObject({
      date: '2025-03-02 03:00:59', duration: '1 年 1 个月 1 天 3 小时 1 分'
    })
    expect(applyOffset(base, { months: '1', days: '' }, 1).duration).toBe('1 个月')
    expect(applyOffset(base, {}, -1)).toMatchObject({ date: base, duration: '0 秒' })
    expect(timeSearchCommand('当前时间-1年2个月')).toEqual({ sign: -1, duration: '1年2个月' })
    expect(parseDuration('1月')).toBeNull()
    expect(parseDuration('1M')).toBe(60)
  })

  it.each(['-1', '1.5', '1e2', '1a', '9'.repeat(25)])('分项拒绝无效数值 %s', value => {
    expect(applyOffset(0, { years: value }, 1)).toHaveProperty('error')
    expect(applyOffset(0, { hours: value }, -1)).not.toHaveProperty('ms')
  })

  it('不允许结果超出可复用的年份范围', () => {
    expect(applyOffset('0000-01-01 00:00:00', '1月', -1).error).toBeTruthy()
    expect(applyOffset('9999-02-01 00:00:00', '1年', 1).error).toBeTruthy()
    expect(applyOffset('9999-12-31 23:59:59', '1s', 1).error).toBeTruthy()
    expect(applyOffset(0, '1000000000d', -1).error).toBeTruthy()
  })

  it('按经过秒数相加，保留时间戳精度', () => {
    const start = Date.parse('2026-03-08T01:30:00-05:00')
    expect(applyOffset(start, '1天', 1).ms).toBe(start + 86400000)
    expect(applyOffset(start, '1h', 1).ms).toBe(Date.parse('2026-03-08T03:30:00-04:00'))
  })

  it('计算有方向的时差，保留零和负数并拒绝无效日期', () => {
    const a = '2026-01-01 23:59:00', b = '2026-01-02 00:00:30'
    expect(compareTimes(a, b)).toEqual({ duration: '1 分 30 秒', seconds: 90 })
    expect(compareTimes(b, a)).toEqual({ duration: '−1 分 30 秒', seconds: -90 })
    expect(compareTimes(a, a)).toEqual({ duration: '0 秒', seconds: 0 })
    expect(compareTimes(a, '')).toHaveProperty('error')
  })
})
