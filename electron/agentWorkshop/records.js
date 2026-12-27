// 研讨记录的本地 JSON 持久化，存于 app userData 下。
// 支持创建/增量保存/读取最近一条；读失败容错返回 null，绝不抛出阻断主流程。
import fs from 'fs'
import path from 'path'
import { randomUUID } from 'node:crypto'

// 先在同目录完整写入，再替换当前版本，避免写入中断清空原记录。
function writeSnapshot(file, data) {
  const temp = file + '.' + randomUUID() + '.tmp'
  try {
    fs.writeFileSync(temp, JSON.stringify(data, null, 2), { mode: 0o600, flag: 'wx' })
    fs.renameSync(temp, file)
  } catch (error) {
    if (error.code !== 'EEXIST') {
      try { fs.unlinkSync(temp) } catch { /* 写入前可能已经失败 */ }
    }
    throw error
  }
}

export function createRecordStore(baseDir) {
  const dir = path.join(baseDir, 'agent-workshop-records')
  const lastPtr = path.join(dir, 'last.json')
  const ensure = () => { try { fs.mkdirSync(dir, { recursive: true }) } catch { /* noop */ } }

  return {
    dir,

    /** 全量写入（增量保存即重复调用，覆盖同一文件） */
    save(record) {
      ensure()
      try {
        writeSnapshot(path.join(dir, `${record.id}.json`), record)
        writeSnapshot(lastPtr, { id: record.id })
        return { success: true }
      } catch (e) {
        return { success: false, error: e.message }
      }
    },

    /** 读取最近一条记录，损坏/缺失返回 null */
    loadLatest() {
      try {
        const { id } = JSON.parse(fs.readFileSync(lastPtr, 'utf-8'))
        return JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`), 'utf-8'))
      } catch {
        return null
      }
    }
  }
}
