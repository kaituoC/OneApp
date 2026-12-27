import DiffMatchPatch from 'diff-match-patch'

export function textLines(text) {
  return text ? text.split(/\r\n?|\n/) : []
}

// 每个不同的逻辑行编码为一个 UTF-16 单元。先跳过公共首尾，避免为未变内容分配字典。
function lineEdits(left, right) {
  let head = 0, tail = 0
  const shorter = Math.min(left.length, right.length)
  while (head < shorter && left[head] === right[head]) head++
  while (head + tail < shorter && left.at(-1 - tail) === right.at(-1 - tail)) tail++
  const ids = new Map()
  function encode(lines) {
    let result = ''
    for (let i = head; i < lines.length - tail; i++) {
      if (!ids.has(lines[i])) ids.set(lines[i], ids.size)
      if (ids.size > 65536) return null
      result += String.fromCharCode(ids.get(lines[i]))
    }
    return result
  }
  const a = encode(left), b = encode(right)
  const dmp = new DiffMatchPatch()
  dmp.Diff_Timeout = 1
  const limited = a === null || b === null
  const middle = limited
    ? [[-1, left.length - head - tail], [1, right.length - head - tail]]
    : dmp.diff_main(a, b, false).map(([kind, text]) => [kind, text.length])
  return { edits: [[0, head], ...middle, [0, tail]], limited }
}

export function compareLines(textA, textB) {
  const left = textLines(textA), right = textLines(textB)
  if (left.length + right.length > 500000) throw new Error('两侧合计超过 50 万行，请分段对比')
  const { edits, limited } = lineEdits(left, right)
  const split = [], unified = [], changes = []
  const stats = { added: 0, removed: 0, modified: 0 }
  let a = 0, b = 0
  function line(type, lines, index) {
    return { type, text: lines[index], lineNum: index + 1, trailing: !lines[index] && index === lines.length - 1 }
  }
  const empty = { type: 'empty', text: '' }
  for (let i = 0; i < edits.length;) {
    if (edits[i][0] === 0) {
      const count = edits[i++][1]
      for (let j = 0; j < count; j++) {
        const before = line('equal', left, a++)
        split.push({ left: before, right: line('equal', right, b++) })
        unified.push(before)
      }
      continue
    }
    let removed = 0, added = 0
    while (i < edits.length && edits[i][0] !== 0) {
      const [kind, count] = edits[i++]
      if (kind < 0) removed += count
      else added += count
    }
    const modified = Math.min(removed, added)
    stats.modified += modified
    stats.added += added - modified
    stats.removed += removed - modified
    const change = { split: split.length, unified: unified.length }
    changes.push(change)
    for (let j = 0; j < removed; j++) unified.push(line('remove', left, a++))
    for (let j = 0; j < added; j++) unified.push(line('add', right, b++))
    for (let j = 0; j < Math.max(removed, added); j++) {
      split.push({
        left: j < removed ? unified[change.unified + j] : empty,
        right: j < added ? unified[change.unified + removed + j] : empty
      })
    }
  }
  return { split, unified, changes, stats, limited, leftCount: a, rightCount: b }
}

// 保持原始行号。折叠只改变显示坐标，不影响行配对、统计或输入。
export function projectView(result, mode, fold) {
  const source = result[mode]
  const offsets = result.changes.map(change => change[mode])
  if (!fold || !offsets.length) return { rows: source, offsets }
  const rows = []
  const equal = item => (mode === 'split' ? item.left : item).type === 'equal'
  let change = 0
  for (let i = 0; i < source.length;) {
    if (!equal(source[i])) {
      if (offsets[change] === i) offsets[change++] = rows.length
      rows.push(source[i++])
      continue
    }
    const start = i
    while (i < source.length && equal(source[i])) i++
    const before = start === 0 ? 0 : 2
    const after = i === source.length ? 0 : 2
    const count = i - start - before - after
    if (count <= 1) {
      rows.push(...source.slice(start, i))
      continue
    }
    const gap = { type: 'gap', text: '已折叠 ' + count.toLocaleString() + ' 行相同内容' }
    rows.push(...source.slice(start, start + before), mode === 'split' ? {left:gap, right:gap} : gap, ...source.slice(i - after, i))
  }
  return { rows, offsets }
}

// 仅对视口内的配对行计算共同前后缀，按 Unicode 码点处理，保留原文。
export function highlightLine(line, other) {
  if (line.type === 'equal' || line.type === 'gap' || !line.text || !other.text ||
      line.text.length + other.text.length > 8192) return line
  const a = [...line.text], b = [...other.text]
  let start = 0, end = 0
  const limit = Math.min(a.length, b.length)
  while (start < limit && a[start] === b[start]) start++
  while (start + end < limit && a.at(-1 - end) === b.at(-1 - end)) end++
  if (start + end === 0 || start + end === a.length) return line
  return { ...line, parts: [
    a.slice(0, start).join(''), a.slice(start, a.length - end).join(''), a.slice(a.length - end).join('')
  ] }
}
