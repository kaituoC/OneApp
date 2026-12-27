import { expect, it, vi } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRecordStore } from '../electron/agentWorkshop/records.js'

it('写入中断时保留上次完整记录，后续可以正常保存', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oneapp-record-'))
  try {
    const store = createRecordStore(dir)
    const before = { id: 'run-1', messages: ['first'] }
    expect(store.save(before)).toEqual({ success:true })
    const rename = vi.spyOn(fs, 'renameSync').mockImplementationOnce(() => { throw new Error('full') })
    expect(store.save({ id:'run-1', messages:['second'] }).success).toBe(false)
    rename.mockRestore()
    expect(store.loadLatest()).toEqual(before)
    expect(fs.readdirSync(store.dir).sort()).toEqual(['last.json','run-1.json'])
    expect(store.save({ id:'run-2', messages:[] }).success).toBe(true)
    expect(store.loadLatest().id).toBe('run-2')
  } finally {
    vi.restoreAllMocks()
    fs.rmSync(dir, {recursive:true, force:true})
  }
})
