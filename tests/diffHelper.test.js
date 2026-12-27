import { describe, it, expect } from 'vitest'
import { compareLines } from '../src/renderer/utils/diffHelper.js'

describe('diffHelper', () => {
  describe('diffTextUnified', () => {
    it('should detect added lines', () => {
      const textA = 'line1'
      const textB = 'line1\nline2'
      const result = compareLines(textA, textB).unified
      expect(result.some(item => item.type === 'add')).toBe(true)
      expect(result.some(item => item.text === 'line2')).toBe(true)
    })

    it('should detect removed lines', () => {
      const textA = 'line1\nline2'
      const textB = 'line1'
      const result = compareLines(textA, textB).unified
      expect(result.some(item => item.type === 'remove')).toBe(true)
      expect(result.some(item => item.text === 'line2')).toBe(true)
    })

    it('should handle identical texts', () => {
      const textA = 'line1\nline2'
      const textB = 'line1\nline2'
      const result = compareLines(textA, textB).unified
      expect(result.every(item => item.type === 'equal')).toBe(true)
    })

    it('should handle completely different texts', () => {
      const textA = 'abc'
      const textB = 'xyz'
      const result = compareLines(textA, textB).unified
      expect(result.some(item => item.type === 'remove')).toBe(true)
      expect(result.some(item => item.type === 'add')).toBe(true)
    })

    it('should handle empty texts', () => {
      const textA = ''
      const textB = 'line1'
      const result = compareLines(textA, textB).unified
      expect(result.length).toBe(1)
      expect(result[0].type).toBe('add')
    })

    it('should handle multiline changes', () => {
      const textA = 'line1\nline2\nline3'
      const textB = 'line1\nmodified\nline3'
      const result = compareLines(textA, textB).unified
      expect(result.some(item => item.type === 'remove')).toBe(true)
      expect(result.some(item => item.type === 'add')).toBe(true)
    })
  })

  describe('diffTextSplit', () => {
    it('should produce split view with left and right', () => {
      const textA = 'line1\nline2'
      const textB = 'line1\nline3'
      const result = compareLines(textA, textB).split
      expect(result.length).toBe(2)
      expect(result[0].left.type).toBe('equal')
      expect(result[0].right.type).toBe('equal')
    })

    it('should show removed line on left with empty right', () => {
      const textA = 'line1\nline2'
      const textB = 'line1'
      const result = compareLines(textA, textB).split
      const removedItem = result.find(item => item.left.type === 'remove')
      expect(removedItem).toBeDefined()
      expect(removedItem.right.type).toBe('empty')
    })

    it('should show added line on right with empty left', () => {
      const textA = 'line1'
      const textB = 'line1\nline2'
      const result = compareLines(textA, textB).split
      const addedItem = result.find(item => item.right.type === 'add')
      expect(addedItem).toBeDefined()
      expect(addedItem.left.type).toBe('empty')
    })

    it('should preserve line numbers', () => {
      const textA = 'line1\nline2\nline3'
      const textB = 'line1\nline2\nline3'
      const result = compareLines(textA, textB).split
      expect(result[0].left.lineNum).toBe(1)
      expect(result[1].left.lineNum).toBe(2)
      expect(result[2].left.lineNum).toBe(3)
    })

    it('should handle identical texts', () => {
      const textA = 'line1\nline2'
      const textB = 'line1\nline2'
      const result = compareLines(textA, textB).split
      expect(result.every(item => item.left.type === 'equal' && item.right.type === 'equal')).toBe(true)
    })
  })


  it('仅在相邻变更内配对，两种视图的定位一致', () => {
    const model = compareLines('old\nsame\nv1\nend','same\nv2\nend\nnew')
    expect(model.stats).toEqual({modified:1, added:1, removed:1})
    expect(model.changes).toEqual([{split:0, unified:0},{split:2, unified:2},{split:4, unified:5}])
    expect(model.split[2].left.text).toBe('v1')
    expect(model.split[2].right.text).toBe('v2')
    expect(model.split[1].right.lineNum).toBe(1)
  })

  it('计入空行和末尾换行，统一 LF 与 CRLF', () => {
    const model = compareLines('1\n\n3','1\r\n\r\n3\r\n')
    expect(model.stats).toEqual({modified:0, added:1, removed:0})
    expect(model.unified.at(-1).trailing).toBe(true)
    expect(model.rightCount).toBe(4)
  })

  it('大片相同首尾无需构造二维矩阵', () => {
    const a = Array.from({ length: 20000 }, (_, i) => 'row ' + i).join('\n')
    const model = compareLines(a, a.replace('row 9999','change'))
    expect(model.changes).toEqual([{ split:9999, unified:9999 }])
    expect(model.stats).toEqual({modified:1, added:0, removed:0})
  })
})

it('折叠长段相同内容后仍能正确定位每一处，行内高亮不切开 emoji', async () => {
  const { projectView, highlightLine } = await import('../src/renderer/utils/diffHelper.js')
  const common = 'equal\n'.repeat(20)
  const model = compareLines(common + 'a\n' + common + 'b',''+common+'x\n'+common+'y')
  for (const mode of ['split', 'unified']) {
    const { rows, offsets } = projectView(model, mode, true)
    expect(rows.length).toBeLessThan(14)
    const values = offsets.map(i => (rows[i].left || rows[i]).text)
    expect(values).toEqual(['a', 'b'])
  }
  expect(highlightLine({ type:'add', text:'a😀b' }, {text:'a😐b'}).parts).toEqual(['a','😀','b'])
})
