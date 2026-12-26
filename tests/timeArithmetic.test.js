import { describe, expect, it } from 'vitest'
import { applyOffset, compareTimes, parseDuration, splitExpression } from '../src/renderer/utils/timeArithmetic.js'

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

  it('不允许结果超出可复用的年份范围', () => {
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
