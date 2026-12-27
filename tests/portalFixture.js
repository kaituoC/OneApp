import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, vi } from 'vitest'
import { createPortal } from '../electron/portal.js'

const dirs = []
export function tempFolder() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'oneapp-portal-')))
  dirs.push(dir)
  return dir
}
afterEach(() => dirs.splice(0).forEach(dir => fs.rmSync(dir, { recursive:true, force:true })))

export function fixture() {
  const root = tempFolder(), data = new Map(), open = vi.fn()
  const restart = () => createPortal(data, open, root)
  return {
    root, file: path.join(root, 'bookmarks.json'), history: path.join(root, 'bookmarks-history'),
    data, open, api: restart(), restart
  }
}
