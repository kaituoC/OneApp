export async function readFile(filePath) {
  const result = await window.electronAPI.readFile(filePath)
  if (!result.success) throw new Error(result.error)
  return result.content
}

export async function writeFile(filePath, content, expected) {
  const result = await window.electronAPI.writeFile(filePath, content, expected)
  if (!result.success) throw Object.assign(new Error(result.error), { code: result.code })
}

// 读取目录直接子项（懒加载目录树用）：返回 [{ name, path, isDirectory }]
export async function readDir(dirPath) {
  const result = await window.electronAPI.readDir(dirPath)
  if (!result.success) throw new Error(result.error)
  return result.items
}

// 默认隐藏的重目录黑名单（与 dotfiles 一起受「显示隐藏项」开关控制）
export const HIDDEN_DIR_BLACKLIST = ['node_modules']

// 判断某条目在「未开启显示隐藏项」时是否应隐藏（纯函数，便于测试）
export function isHiddenEntry(item) {
  if (!item || !item.name) return false
  if (item.name.startsWith('.')) return true
  if (item.isDirectory && HIDDEN_DIR_BLACKLIST.includes(item.name)) return true
  return false
}

// 过滤目录树条目：文件夹始终保留，文件按可编辑扩展名过滤；隐藏项按开关控制（纯函数）
export function filterTreeItems(items, { editableExtensions = [], showHidden = false } = {}) {
  if (!Array.isArray(items)) return []
  const exts = editableExtensions.map(e => e.toLowerCase())
  return items.filter(item => {
    if (!showHidden && isHiddenEntry(item)) return false
    if (item.isDirectory) return true
    if (exts.length === 0) return true
    const dot = item.name.lastIndexOf('.')
    const ext = dot >= 0 ? item.name.slice(dot + 1).toLowerCase() : ''
    return exts.includes(ext)
  })
}

export async function openFile(defaultDirectory, filters = [{ name: 'Markdown', extensions: ['md'] }]) {
  const result = await window.electronAPI.showOpenDialog({
    defaultPath: defaultDirectory || undefined,
    properties: ['openFile'],
    filters
  })
  if (result.canceled || result.filePaths.length === 0) return null
  return result.filePaths[0]
}

export async function saveFile(content, defaultPath, fileType = { name: 'Markdown', extensions: ['md'] }, defaultDirectory, beforeWrite) {
  const fullPath = defaultDirectory ? `${defaultDirectory}/${defaultPath}` : defaultPath
  const result = await window.electronAPI.showSaveDialog({
    defaultPath: fullPath,
    filters: [fileType]
  })
  if (result.canceled || !result.filePath) return null
  if (beforeWrite && !await beforeWrite(result.filePath)) return null
  await writeFile(result.filePath, content)
  return result.filePath
}

export async function chooseDirectory() {
  const result = await window.electronAPI.showDirectoryDialog()
  if (result.canceled || result.filePaths.length === 0) return null
  return result.filePaths[0]
}

