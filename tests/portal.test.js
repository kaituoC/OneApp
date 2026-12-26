import { expect, it, vi } from 'vitest'
import { listLinks, normalizePortal, removeLink, searchLinks, websiteUrl } from '../src/shared/portal.js'
import { createPortal } from '../electron/portal.js'

function setup() {
  const data = new Map()
  const open = vi.fn()
  return { data, open, api: createPortal(data, open) }
}
it.each(['javascript:alert(1)', 'https://alice:pass@example.org', 'https:///example.org', '//example.org', 'file:///etc', 'data:text/html,text', 'http:foo', 'bad address', 'https://a\n.com', 'ftp://example.com', 'https://', ''])('拒绝无效或非网页地址 %j', input => {
  expect(websiteUrl(input)).toBeNull()
})
it('支持默认 HTTPS、显式 HTTP、端口与查询和锚点', () => {
  expect(websiteUrl(' example.org:8080/page?a=1#b ')).toBe('https://example.org:8080/page?a=1#b')
  expect(websiteUrl('http://intranet:443')).toBe('http://intranet:443/')
})
it('首次启动提供公开搜索、视频与新闻，不会自动访问或覆盖个人目录', () => {
  const { data, api, open } = setup()
  const dir = api.read()
  for (const [group, domain] of [['搜索','www.baidu.com'], ['视频','www.bilibili.com'], ['新闻','www.news.cn']]) {
    const matches = dir.sites.filter(site => site.group === group)
    expect(matches.length).toBeGreaterThanOrEqual(3)
    expect(matches.some(site => new URL(site.url).hostname === domain)).toBe(true)
    expect(matches.some(site => dir.favorites.includes(site.id))).toBe(true)
  }
  expect(listLinks(dir).every(link => link.url.startsWith('https://'))).toBe(true)
  expect(data.size).toBe(0)
  const custom = api.save({ version: 1, favorites: [], sites: [{ id: 'only', name: '自己的收藏', url: 'https://example.org', group: '阅读', children: [] }] })
  expect(createPortal(data,open).read()).toEqual(custom)
  expect(open).not.toHaveBeenCalled()
})
it('主进程只打开已保存 ID，并保留主动清空的状态', async () => {
  const { data, open, api } = setup()
  const dir = api.read()
  const child = dir.sites[0].children[0]
  child.url = 'http://local.example/app'
  api.save(dir)
  const restarted = createPortal(data, open)
  await restarted.open(child.id)
  expect(open).toHaveBeenCalledWith(child.url)
  await expect(restarted.open('https://example.org')).rejects.toThrow()
  api.save({ version: 1, sites: [], favorites: [] })
  expect(restarted.read().sites).toEqual([])
  await expect(api.open(child.id)).rejects.toThrow()
  expect(open).toHaveBeenCalledTimes(1)
})
it('不完整的导入不覆盖原数据，ID 唯一且常用引用须存在', () => {
  const { api } = setup()
  const dir = api.save(api.read())
  for (const bad of [{ version: 9 }, { favorites: ['no-such-id'] }, { sites: [...dir.sites,dir.sites[0]] },
    { sites: [{ ...dir.sites[0], name: '' }] }, { sites: [{ ...dir.sites[0], children: [{ id: 'test', name: 'x', url:'file:///tmp' }] }] }]) {
    expect(() => api.save({ ...dir, ...bad })).toThrow()
    expect(api.read()).toEqual(dir)
  }
})
it('子项命中父站和关键词，删除只清理相应项及引用', () => {
  const dir = setup().api.read()
  const parent = dir.sites.find(site => site.id === 'github'), [child, sibling] = parent.children
  dir.favorites.push(child.id, sibling.id)
  expect(searchLinks(dir, 'github TrenDing')[0].id).toBe(child.id)
  const next = normalizePortal(removeLink(dir, child.id))
  expect(next.sites.find(site => site.id === parent.id).children).toContainEqual(sibling)
  expect(next.favorites).not.toContain(child.id)
  const removed = removeLink(next, parent.id)
  expect(removed.favorites).not.toContain(parent.id)
  expect(removed.favorites).not.toContain(sibling.id)
  expect(listLinks(removed).some(x => x.id === sibling.id)).toBe(false)
})
