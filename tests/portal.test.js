import { expect, it } from 'vitest'
import { listLinks, normalizePortal, removeLink, searchLinks, websiteUrl } from '../src/shared/portal.js'
import { fixture as setup } from './portalFixture.js'

it.each(['javascript:alert(1)', 'https://alice:pass@example.org', 'https:///example.org', '//example.org', 'file:///etc', 'data:text/html,text', 'http:foo', 'bad address', 'https://a\n.com', 'ftp://example.com', 'https://', ''])('拒绝无效或非网页地址 %j', input => {
  expect(websiteUrl(input)).toBeNull()
})
it('支持默认 HTTPS、显式 HTTP、端口与查询和锚点', () => {
  expect(websiteUrl(' example.org:8080/page?a=1#b ')).toBe('https://example.org:8080/page?a=1#b')
  expect(websiteUrl('http://intranet:443')).toBe('http://intranet:443/')
})
it('首次启动提供公开搜索、视频与新闻，不会自动访问或覆盖个人目录', async () => {
  const { data, api, open, restart } = setup()
  const dir = await api.read()
  for (const [group, domain] of [['搜索','www.baidu.com'], ['视频','www.bilibili.com'], ['新闻','www.news.cn']]) {
    const matches = dir.sites.filter(site => site.group === group)
    expect(matches.length).toBeGreaterThanOrEqual(3)
    expect(matches.some(site => new URL(site.url).hostname === domain)).toBe(true)
    expect(matches.some(site => dir.favorites.includes(site.id))).toBe(true)
  }
  expect(listLinks(dir).every(link => link.url.startsWith('https://'))).toBe(true)
  expect(data.has('websitePortal')).toBe(false)
  const custom = await api.save({ version: 1, favorites: [], sites: [{ id: 'only', name: '自己的收藏', url: 'https://example.org', group: '阅读', children: [] }] })
  expect(await restart().read()).toEqual(custom)
  expect(open).not.toHaveBeenCalled()
})
it('主进程只打开已保存 ID，并保留主动清空的状态', async () => {
  const { restart, open, api } = setup()
  const dir = await api.read()
  const child = dir.sites[0].children[0]
  child.url = 'http://local.example/app'
  await api.save(dir)
  const restarted = restart()
  await restarted.read()
  await restarted.open(child.id)
  expect(open).toHaveBeenCalledWith(child.url)
  await expect(restarted.open('https://example.org')).rejects.toThrow()
  await api.save({ version: 1, sites: [], favorites: [] })
  expect((await restarted.read()).sites).toEqual([])
  await expect(api.open(child.id)).rejects.toThrow()
  expect(open).toHaveBeenCalledTimes(1)
})
it.each(['google', 'bing'])('网页搜索只向 %s 的固定地址传递一个编码后的关键词', async engine => {
  const { api, open, data } = setup()
  const text = '中文 C++ &q=一 #? / 100% https://example.org/a'
  expect(await api.search(engine, '  ' + text + '  ')).toEqual({ success: true })
  expect(open).toHaveBeenCalledTimes(1)
  const url = new URL(open.mock.calls[0][0])
  expect(url.origin + url.pathname).toBe('https://www.' + engine + '.com/search')
  expect([...url.searchParams]).toEqual([['q', text]])
  expect(url.hash).toBe('')
  expect(data.size).toBe(0)
})
it('拒绝未知引擎、空查询和过长的编码结果，不暴露浏览器失败详情', async () => {
  const { api, open } = setup()
  for (const engine of ['local', 'constructor', 'https://example.org', ['google']]) {
    await expect(api.search(engine, 'test')).rejects.toThrow()
  }
  for (const text of ['  ', null, 123]) await expect(api.search('bing', text)).rejects.toThrow()
  expect(await api.search('google', '字'.repeat(1000))).toMatchObject({ success: false })
  expect(open).not.toHaveBeenCalled()
  open.mockRejectedValueOnce(new Error('browser failed with q=example'))
  const result = await api.search('google', 'example')
  expect(result.success).toBe(false)
  expect(result.error).not.toContain('example')
})
it('不完整的导入不覆盖原数据，ID 唯一且常用引用须存在', async () => {
  const { api } = setup()
  const dir = await api.save(await api.read())
  for (const bad of [{ version: 9 }, { favorites: ['no-such-id'] }, { sites: [...dir.sites,dir.sites[0]] },
    { sites: [{ ...dir.sites[0], name: '' }] }, { sites: [{ ...dir.sites[0], children: [{ id: 'test', name: 'x', url:'file:///tmp' }] }] }]) {
    await expect(api.save({ ...dir, ...bad })).rejects.toThrow()
    expect(await api.read()).toEqual(dir)
  }
})
it('子项命中父站和关键词，删除只清理相应项及引用', async () => {
  const dir = await setup().api.read()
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
