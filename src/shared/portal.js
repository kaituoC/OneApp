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

// 展示与分享都使用去掉查询和片段的副本。实际打开和编辑仍使用原链接。
export function displayUrl(value) {
  const url = new URL(value)
  url.search = ''
  url.hash = ''
  return url.href
}

// 选中二级菜单不会连带导出父站、同级菜单或用户的分类、收藏与简介。
export function sharePortal(directory, selected) {
  const sites = listLinks(directory).filter(link => selected.has(link.id))
    .map((link, index) => ({
      id: 'shared-' + (index + 1), name: link.name, url: displayUrl(link.url),
      group: '分享', children: [], description: ''
    }))
  if (!sites.length) invalid('请选择需要分享的网址')
  return normalizePortal({ version: 1, sites, favorites: [] })
}

// 按同一层级的完整网址合并，保留本地名称与顺序。外来 ID 不得覆盖本地 ID。
export function mergePortal(current, incoming) {
  const result = normalizePortal(current)
  const ids = new Map()
  function add(items, link) {
    let local = items.find(item => item.url === link.url)
    if (!local) {
      local = { ...link, id: crypto.randomUUID() }
      if (link.children) local.children = []
      items.push(local)
    }
    ids.set(link.id, local.id)
    return local
  }
  for (const site of incoming.sites) {
    const local = add(result.sites, site)
    for (const child of site.children) add(local.children, child)
  }
  result.favorites.push(...incoming.favorites.map(id => ids.get(id)))
  return normalizePortal(result)
}
