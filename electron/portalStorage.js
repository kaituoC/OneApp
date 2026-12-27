import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { normalizePortal } from '../src/shared/portal.js'
import {
  BOOKMARKS, CHANGED, HISTORY_LIMIT, PortalError, checkFolder, createHistory,
  decode, digest, readText, summary, writeVerified
} from './portalFiles.js'

const LOCATION = 'portalFolder'
const LEGACY = 'websitePortal'
const unavailable = '无法访问网址目录。请检查磁盘空间、同步状态与文件夹权限。'

export function createPortalStorage(store, userData, examples) {
  let root, history, loaded, inspected, plan
  let cleanupPending = false
  let pending = Promise.resolve()

  // 同一工作台的读取、保存、迁移与恢复依次执行，避免读到中间状态。
  function serialize(action) {
    return (...args) => {
      const run = pending.then(async () => {
        if (!root) {
          root = await fs.realpath(userData)
          history = createHistory(root)
        }
        return action(...args)
      }).catch(error => {
        // 不将包含完整路径或文件内容的系统异常发给渲染进程。
        throw error instanceof PortalError ? error : new PortalError(unavailable)
      })
      pending = run.catch(() => {})
      return run
    }
  }

  function location() {
    const saved = store.get(LOCATION)
    if (saved !== undefined && (typeof saved !== 'string' || (saved && !path.isAbsolute(saved)))) {
      throw new PortalError('存储位置无效，请重新选择。')
    }
    return saved || root
  }

  async function snapshot(folder = location()) {
    await checkFolder(folder)
    const file = path.join(folder, BOOKMARKS)
    return { file, text: await readText(file) }
  }

  async function verify(previous) {
    const now = await snapshot()
    if (!previous || now.file !== previous.file || now.text !== previous.text) throw new PortalError(CHANGED)
    return now
  }

  async function finish(file, text) {
    const value = decode(text)
    loaded = { file, text }
    inspected = plan = null
    try { await history.trim(); cleanupPending = false }
    catch { cleanupPending = true } // 已提交的保存无需回滚，下一次成功写入时重试轮转。
    return value
  }

  async function read() {
    const first = store.get(LOCATION) === undefined
    const legacy = store.get(LEGACY)
    const current = await snapshot()
    let text = current.text
    if (text === null) {
      if (!first || (legacy === undefined && (await history.list()).length)) {
        throw new PortalError('找不到网址文件，请检查同步状态或从历史版本恢复。')
      }
      const value = normalizePortal(legacy === undefined ? examples() : legacy)
      text = JSON.stringify(value)
      await writeVerified(current.file, text)
    }
    if (legacy !== undefined) {
      // 升级被打断时两份数据可能并存。先备份旧配置，即使新文件损坏也可从历史恢复。
      await history.record(normalizePortal(legacy), 'migration')
    }
    const value = decode(text)
    await history.record(value, first ? 'initial' : 'external')
    await verify({ file: current.file, text })
    if (first) store.set(LOCATION, '')
    if (legacy !== undefined && JSON.stringify(store.get(LEGACY)) === JSON.stringify(legacy)) {
      store.delete(LEGACY)
    }
    return finish(current.file, text)
  }

  async function commit(current, value, reason) {
    const text = JSON.stringify(value)
    if (current.text !== null) {
      let before
      try { before = decode(current.text) }
      catch (error) {
        if (reason !== 'restore') throw error
        // 仅在用户明确确认恢复时，先把损坏的原文保存在本机。
        await writeVerified(path.join(history.folder, 'damaged-' + randomUUID() + '.json'), current.text)
      }
      if (before) {
        await history.record(before, 'external')
        if (JSON.stringify(before) === text) return finish(current.file, current.text)
      }
    }
    const id = await history.record(value, reason)
    try {
      await verify(current)
      await writeVerified(current.file, text, current.text)
    } catch (error) {
      // 主文件未变化时清理本次未提交的新版本。写入结果不确定则保留两份以便恢复。
      const after = await snapshot().catch(() => null)
      if (after?.file === current.file && after.text === current.text) await history.discard(id).catch(() => {})
      throw error
    }
    return finish(current.file, text)
  }

  async function save(input) {
    const value = normalizePortal(input)
    const current = await verify(loaded)
    return commit(current, value, 'save')
  }

  async function details() {
    const folder = location()
    const { items, invalid } = await history.entries()
    let state = 'unavailable', currentHash
    inspected = plan = null
    try {
      inspected = await snapshot(folder)
      if (inspected.text === null) state = 'missing'
      else {
        state = 'damaged'
        const value = decode(inspected.text)
        currentHash = digest(JSON.stringify(value))
        state = inspected.file === loaded?.file && inspected.text === loaded.text ? 'ready' : 'changed'
      }
    } catch { /* 历史版本与主目录分离，离线时仍能查看 */ }
    const current = currentHash && items.find(item => item.id.endsWith(currentHash + '.json'))
    return {
      folder, custom: folder !== root, state, invalid, cleanupPending, limit: HISTORY_LIMIT,
      items: items.map(item => ({ ...item, current: item === current }))
    }
  }

  async function restore(id) {
    const current = await verify(inspected)
    const { value } = await history.load(id)
    return commit(current, value, 'restore')
  }

  async function prepareLocation(selected) {
    plan = null
    const folder = selected ? await fs.realpath(selected) : root
    if (folder === location()) throw new PortalError('这已经是当前存储目录。')
    if (folder === history.folder) throw new PortalError('请勿选择自动备份目录。')
    const target = await snapshot(folder)
    let source, mode, value
    if (target.text !== null) {
      mode = 'existing'
      value = decode(target.text)
    } else if (inspected?.text != null && loaded && inspected.file === loaded.file && inspected.text === loaded.text) {
      mode = 'copy'
      source = await verify(loaded)
      value = decode(source.text)
    } else if (!inspected || inspected.text === null) {
      const { items } = await history.entries()
      if (!items.length) throw new PortalError('没有可复制的本地版本，请先重新读取原文件。')
      mode = 'recovery'
      value = (await history.load(items[0].id)).value
    } else {
      throw new PortalError('请先重新读取或恢复当前目录。')
    }
    const token = randomUUID()
    plan = { token, folder, target, value, source, from: location() }
    return { token, folder, mode, ...summary(value) }
  }

  async function switchLocation(token) {
    const choice = plan
    plan = null
    if (!choice || choice.token !== token || choice.from !== location()) throw new PortalError('请选择并确认存储位置。')
    const { source, target, folder, value } = choice
    if (source) await verify(source)
    if ((await snapshot(folder)).text !== target.text) throw new PortalError(CHANGED)
    const text = target.text ?? JSON.stringify(value)
    if (target.text === null) await writeVerified(target.file, text)
    const id = await history.record(value, 'switch')
    try {
      if ((await snapshot(folder)).text !== text) throw new PortalError(CHANGED)
      if (source) await verify(source)
      store.set(LOCATION, folder === root ? '' : folder)
    } catch (error) {
      // 切换失败不能让未启用的目标内容成为离线恢复的首选。
      if (location() === choice.from) await history.discard(id).catch(() => {})
      throw error
    }
    return finish(target.file, text)
  }

  // 系统另存面板返回规范路径后，避免把分享文件另存到当前目录、默认副本或本机历史。
  function isStorageFile(file) {
    const base = root || userData
    const folder = path.dirname(file)
    if (folder === path.join(base, 'bookmarks-history')) return true
    if (path.basename(file).toLowerCase() !== BOOKMARKS) return false
    return folder === base || folder === store.get(LOCATION)
  }

  return {
    isStorageFile,
    read: serialize(read), save: serialize(save), details: serialize(details),
    restore: serialize(restore), prepareLocation: serialize(prepareLocation),
    switchLocation: serialize(switchLocation),
    current: serialize(async () => decode((await verify(loaded)).text))
  }
}
