// 主进程和渲染进程共用同一目录格式。只输出已知字段，拒绝不完整的备份。
const idPattern = /^[\w-]{1,80}$/
export const BACKUP_LIMIT = 4 * 1024 * 1024
const invalid = message => { throw new Error(message) }

export function websiteUrl(input) {
  if (typeof input !== 'string') return null
  const raw = input.trim()
  if (!raw || raw.length > 8192 || /[\s\\\u0000-\u001f\u007f]/.test(raw) || raw.startsWith('/')) return null
  const explicit = /^https?:\/\/[^/]/i.test(raw)
  if (!explicit && (/^[a-z][\w+.-]*:/i.test(raw) && !/^(?:localhost|[\w-]+\.[\w.-]+):\d+(?:[/?#]|$)/i.test(raw))) return null
  try {
    const url = new URL(explicit ? raw : 'https://' + raw)
    if (!url.hostname || url.username || url.password || url.href.length > 8192) return null
    if (!explicit && !url.hostname.includes('.') && url.hostname !== 'localhost' && !url.hostname.startsWith('[')) return null
    return url.href
  } catch { return null }
}

function field(value, limit, label) {
  if (typeof value !== 'string' || value.length > limit || /[\u0000-\u001f]/.test(value)) invalid(label + '格式不正确')
  return value.trim()
}

export function normalizePortal(input) {
  if (input?.version !== 1 || !Array.isArray(input.sites) || !Array.isArray(input.favorites)) invalid('请选择 OneApp 导出的网址导航文件')
  const ids = new Set()
  function link(item) {
    if (typeof item?.id !== 'string' || !idPattern.test(item.id) || ids.has(item.id)) invalid('网址标识无效或重复')
    ids.add(item.id)
    const name = field(item.name, 80, '名称')
    if (!name) invalid('请填写名称')
    const url = websiteUrl(item.url)
    if (!url) invalid('请填写有效的 HTTP 或 HTTPS 网址，不含账号密码')
    return { id: item.id, name, url }
  }
  const sites = input.sites.map(site => {
    const base = link(site)
    if (!Array.isArray(site.children)) invalid('缺少二级菜单列表')
    const children = site.children.map(child => {
      if (child?.children !== undefined) invalid('只支持两级网址')
      return link(child)
    })
    return { ...base, group: field(site.group, 24, '分类') || '未分类',
      description: field(site.description ?? '', 120, '简介'), children }
  })
  const favorites = [...new Set(input.favorites)]
  if (favorites.some(id => !ids.has(id))) invalid('常用网址指向了不存在的入口')
  const result = { version: 1, sites, favorites }
  if (JSON.stringify(result).length > BACKUP_LIMIT) invalid('目录过大，请减少网址数量')
  return result
}

export function listLinks(directory) {
  return directory.sites.flatMap(site => [site, ...site.children.map(child => ({ ...child, parent: site }))])
}

export function searchLinks(directory, query) {
  const words = query.trim().toLowerCase().split(/\s+/)
  return listLinks(directory).filter(link => {
    const text = [link.name, link.url, link.description, link.group, link.parent?.name, link.parent?.group].join(' ').toLowerCase()
    return words.every(word => text.includes(word))
  })
}

export function removeLink(directory, id) {
  const removed = new Set([id])
  const parent = directory.sites.find(site => site.id === id)
  parent?.children.forEach(child => removed.add(child.id))
  return {
    ...directory,
    sites: directory.sites.filter(site => site.id !== id).map(site => ({
      ...site, children: site.children.filter(child => child.id !== id)
    })),
    favorites: directory.favorites.filter(key => !removed.has(key))
  }
}
