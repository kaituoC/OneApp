import fs from 'node:fs/promises'
import { constants } from 'node:fs'
import path from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { BACKUP_LIMIT, normalizePortal } from '../src/shared/portal.js'

export const HISTORY_LIMIT = 30
export const CHANGED = '网址文件已变化，请在「备份与恢复」中重新读取后再试。'
export const BOOKMARKS = 'bookmarks.json'
export const digest = text => createHash('sha256').update(text).digest('hex')
export class PortalError extends Error {}

export function summary(value) {
  return {
    sites: value.sites.length,
    children: value.sites.reduce((sum, item) => sum + item.children.length, 0),
    favorites: value.favorites.length,
    names: value.sites.slice(0, 5).map(item => item.name)
  }
}

// 不跟随文件链接，也不把权限、未下载、目录或读取异常当作空文件。
export async function readText(file) {
  let stat
  try { stat = await fs.lstat(file) }
  catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
  if (!stat.isFile() || stat.size > 4 * BACKUP_LIMIT) throw new PortalError('网址文件不可用，请检查文件类型和大小。')
  const handle = await fs.open(file, constants.O_RDONLY | (constants.O_NOFOLLOW || 0))
  try {
    const bytes = await handle.readFile()
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
  } finally { await handle.close() }
}

export function decode(text) {
  try {
    if (text.length > BACKUP_LIMIT) throw new Error()
    return normalizePortal(JSON.parse(text.replace(/^\uFEFF/, '')))
  } catch {
    throw new PortalError('网址文件内容无效，原文件已保留。请检查文件或从历史版本恢复。')
  }
}

export async function checkFolder(folder) {
  if (!path.isAbsolute(folder) || await fs.realpath(folder) !== folder || !(await fs.stat(folder)).isDirectory()) {
    throw new PortalError('存储目录不可用，请检查同步与访问权限。')
  }
}

// 新文件用独占创建，已存在的文件只在写前复核通过后替换。
// 先将完整内容刷到同目录临时文件，回读成功后才向上层报告保存成功。
export async function writeVerified(file, text, expected = null) {
  const folder = path.dirname(file)
  await checkFolder(folder)
  const temp = path.join(folder, '.oneapp-' + randomUUID() + '.tmp')
  const handle = await fs.open(temp, 'wx', 0o600)
  try {
    try {
      await handle.writeFile(text, 'utf8')
      await handle.sync()
    } finally { await handle.close() }
    await checkFolder(folder)
    if (await readText(file) !== expected) throw new PortalError(CHANGED)
    if (expected === null) {
      try { await fs.link(temp, file) }
      catch (error) {
        if (error.code === 'EEXIST') throw new PortalError(CHANGED)
        if (!['ENOTSUP', 'EOPNOTSUPP', 'EPERM', 'ENOSYS', 'EXDEV'].includes(error.code)) throw error
        // 部分同步盘不支持硬链接。仅允许创建新文件，不能替换已同步的同名文件。
        await fs.copyFile(temp, file, constants.COPYFILE_EXCL)
      }
    } else {
      await fs.rename(temp, file)
    }
    if (await readText(file) !== text) throw new PortalError('写入后校验失败，请重新读取并核对目录。')
  } finally {
    await fs.unlink(temp).catch(() => {})
  }
}

const versionName = /^(\d{13})-(initial|migration|save|restore|switch|external)-([a-f0-9]{64})\.json$/

export function createHistory(root) {
  const folder = path.join(root, 'bookmarks-history')
  async function list() {
    await fs.mkdir(folder, { mode: 0o700 }).catch(error => {
      if (error.code !== 'EEXIST') throw error
    })
    await checkFolder(folder)
    const names = await fs.readdir(folder)
    return names.filter(name => versionName.test(name)).sort().reverse()
  }

  async function load(id) {
    const match = versionName.exec(id)
    if (!match) throw new PortalError('无效的历史版本。')
    await checkFolder(folder)
    const text = await readText(path.join(folder, id))
    if (text === null || digest(text) !== match[3]) throw new PortalError('该版本已变化或损坏，请选择其他版本。')
    return { value: decode(text), time: Number(match[1]), reason: match[2], id }
  }

  async function entries() {
    const items = []
    let invalid = 0
    for (const name of await list()) {
      try {
        const { value, ...meta } = await load(name)
        items.push({ ...meta, ...summary(value) })
      } catch { invalid++ }
    }
    return { items, invalid }
  }

  async function record(value, reason) {
    const text = JSON.stringify(value)
    const hash = digest(text)
    const [latest] = await list()
    if (latest?.endsWith(hash + '.json')) {
      try { await load(latest); return null } catch { /* 重新保存已损坏的快照 */ }
    }
    const time = Math.max(Date.now(), latest ? Number(latest.slice(0, 13)) + 1 : 0)
    const id = time + '-' + reason + '-' + hash + '.json'
    await writeVerified(path.join(folder, id), text)
    return id
  }

  async function discard(id) {
    if (!id) return
    await load(id)
    await fs.unlink(path.join(folder, id))
  }

  // 只轮转本应用生成且校验完整的快照，损坏与无关文件留在原处。
  async function trim() {
    const names = await list()
    if (names.length <= HISTORY_LIMIT) return
    const { items } = await entries()
    for (const item of items.slice(HISTORY_LIMIT)) await discard(item.id)
  }

  return { folder, list, load, entries, record, discard, trim }
}
