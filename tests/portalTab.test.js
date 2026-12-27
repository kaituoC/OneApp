// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import PortalTab from '../src/renderer/components/PortalTab.vue'
import { fixture } from './portalFixture.js'

let app, directory, visit, api
const select = selector => document.querySelector(selector)
const label = name => select('[aria-label="' + name + '"]')
const button = name => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === name)
const flush = async () => { await nextTick(); await Promise.resolve(); await nextTick(); await nextTick() }
const click = async el => { el.click(); await flush() }
async function fill(input, text) {
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush()
}
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open','') }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
    queueMicrotask(() => this.dispatchEvent(new Event('close')))
  }
})
beforeEach(async () => {
  const service = fixture().api
  api = window.electronAPI = {
    portal: { save: vi.fn(async data => JSON.parse(JSON.stringify(data))) },
    showOpenDialog: vi.fn(async () => ({ filePaths: ['/chosen.json'] })), readFile: vi.fn(),
    showSaveDialog: vi.fn(async () => ({ filePath: '/chosen.json' })), writeFile: vi.fn(async () => ({ success: true }))
  }
  directory = ref(await service.read())
  visit = vi.fn()
  const host = document.createElement('div')
  document.body.append(host)
  app = createApp({ render: () => h(PortalTab, { active: true, directory: directory.value, onVisit: visit, onSaved: data => { directory.value = data } }) })
  app.mount(host)
  await flush()
})
afterEach(() => {
  app.unmount()
  document.body.innerHTML = ''
  delete window.electronAPI
})

it('点击二级菜单外部关闭并恢复焦点，点击弹窗内或编辑时不会误关', async () => {
  const trigger = label('搜狗 的二级菜单')
  trigger.focus()
  await click(trigger)
  const dialog = select('dialog[open]')
  dialog.getBoundingClientRect = () => new DOMRect(100, 100, 550, 380)
  const clickAt = async (clientX, clientY) => {
    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX, clientY }))
    await flush()
  }
  await clickAt(120, 120)
  expect(dialog.open).toBe(true)
  await click(label('编辑 微信'))
  await fill(select('#portal-form input'), '未保存的名称')
  await clickAt(50, 200)
  expect(select('#portal-form input').value).toBe('未保存的名称')
  await click(button('取消'))
  await clickAt(50, 200)
  expect(dialog.open).toBe(false)
  expect(document.activeElement).toBe(trigger)
  expect(visit).not.toHaveBeenCalled()
  expect(api.portal.save).not.toHaveBeenCalled()
})

it('主页和子项独立直达，编辑、常用排序、删除与取消不会打开网页', async () => {
  const github = () => directory.value.sites.find(site => site.id === 'github')
  await click(label('GitHub 的二级菜单').closest('article').querySelector('.launch'))
  await click(label('GitHub · 趋势'))
  expect(visit.mock.calls).toEqual([['github'],['github-0']])
  await click(label('GitHub 的二级菜单'))
  await click(label('加入常用 趋势'))
  await click(label('下移 趋势'))
  expect(github().children[1].name).toBe('趋势')
  await click(label('编辑 趋势'))
  await fill(select('#portal-form input'), '热门仓库')
  await click(button('保存'))
  expect(github().children[1].name).toBe('热门仓库')
  await click(label('删除 热门仓库'))
  await click(button('取消'))
  expect(github().children).toHaveLength(3)
  await click(label('删除 热门仓库'))
  await click(button('确认删除'))
  expect(directory.value.favorites).not.toContain('github-0')
  expect(github().children).toHaveLength(2)
  await click(button('完成'))
  await click(button('整理'))
  await click(label('下移 百度'))
  expect(directory.value.favorites[1]).toBe('baidu')
  expect(visit).toHaveBeenCalledTimes(2)
})

it('新增自定义分类，校验失败或落盘失败保留草稿和原数据', async () => {
  const initialCount = directory.value.sites.length
  await click(button('添加网站'))
  const [name, url, group] = document.querySelectorAll('#portal-form input')
  await fill(name, '工作入口')
  await fill(url, 'javascript:alert(1)')
  await fill(group, '工作')
  await click(button('保存'))
  expect(api.portal.save).not.toHaveBeenCalled()
  expect(select('[role=alert]').textContent).toContain('有效')
  await fill(url, 'work.example.org')
  api.portal.save.mockRejectedValueOnce(Error('磁盘已满'))
  await click(button('保存'))
  expect(directory.value.sites).toHaveLength(initialCount)
  expect(select('#portal-form input').value).toBe('工作入口')
  await click(button('保存'))
  expect(directory.value.sites[0]).toMatchObject({ name: '工作入口', group: '工作', url: 'https://work.example.org/' })
  await click(label('工作入口 的二级菜单'))
  const fields = document.querySelectorAll('#portal-form input')
  await fill(fields[0], '工作台')
  await fill(fields[1], 'work.example.org/app')
  await click(button('保存'))
  expect(directory.value.sites[0].children).toHaveLength(1)
  await click(button('完成'))
  await fill(label('搜索网站和二级菜单'), '工作入口 工作台')
  expect(document.querySelectorAll('.site')).toHaveLength(1)
  await click(select('.launch'))
  expect(visit).toHaveBeenCalledWith(directory.value.sites[0].children[0].id)
  await click(label('清空搜索'))
  await click(label('编辑 工作入口'))
  await click(button('删除'))
  expect(select('dialog[open]').textContent).toContain('1 个二级菜单')
  await click(button('确认删除'))
  expect(directory.value.sites).toHaveLength(initialCount)
})

it('导入必须先预览，非法文件、取消均不写入，导出可以恢复', async () => {
  await click(label('导出网址'))
  await click(button('完整备份'))
  await click(button('保存完整备份'))
  const saved = api.writeFile.mock.calls[0][1]
  expect(JSON.parse(saved)).toEqual(directory.value)
  api.readFile.mockResolvedValueOnce({ success: true, content: '{' })
  await click(label('导入网址'))
  expect(select('[role=alert]').textContent).toContain('JSON')
  api.readFile.mockResolvedValue({ success: true, content: saved })
  await click(label('导入网址'))
  await click(button('取消'))
  expect(api.portal.save).not.toHaveBeenCalled()
  await click(label('导入网址'))
  await click(button('确认替换并导入'))
  expect(api.portal.save).toHaveBeenCalledOnce()
  expect(directory.value).toEqual(JSON.parse(saved))
})

it('只分享勾选的二级入口，隐藏查询与片段，完整原址仍保留', async () => {
  const parent = directory.value.sites.find(s => s.children.length)
  const link = parent.children[0]
  link.url = 'https://example.org/selected?private=hidden#detail'
  await fill(label('搜索网站和二级菜单'), 'selected')
  expect(select('.launch').title).not.toContain('hidden')
  expect(select('.result-url').textContent).toBe('https://example.org/selected')
  await click(label('导出网址'))
  expect(button('导出选中网址（0）').disabled).toBe(true)
  await fill(label('筛选分享网址'), 'selected')
  await click(select('.choices input'))
  await click(button('导出选中网址（1）'))
  const result = JSON.parse(api.writeFile.mock.calls[0][1])
  expect(result.sites).toEqual([{ id:'shared-1', name:link.name, url:'https://example.org/selected', group:'分享', description:'', children:[] }])
  expect(result.favorites).toEqual([])
  expect(link.url).toContain('hidden')
})

it('查找结果上下移动并可按 Esc 回到搜索框', async () => {
  const input = label('搜索网站和二级菜单')
  const press = key => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles:true }))
  input.focus()
  press('ArrowDown')
  press('ArrowDown')
  expect(document.activeElement).toBe(document.querySelectorAll('.launch')[1])
  press('ArrowUp')
  expect(document.activeElement).toBe(select('.launch'))
  press('Escape')
  expect(document.activeElement).toBe(input)
})

it('合并导入保留本地内容，重复导入不产生重复项', async () => {
  const before = directory.value.sites.length
  const data = { version:1, favorites:['x'], sites:[{ id:'x', group:'测试', name:'示例', url:'https://example.org/new', children:[] }] }
  api.readFile.mockResolvedValue({ success:true, content:JSON.stringify(data) })
  for (let i = 0; i < 2; i++) {
    await click(label('导入网址'))
    await click(button('合并导入'))
    expect(directory.value.sites).toHaveLength(before + 1)
    expect(directory.value.favorites.at(-1)).toBe(directory.value.sites.at(-1).id)
  }
})

const snapshot = { id:'history-id', time:1700000000000, reason:'save', sites:1, names:['示例站点'], children:2, favorites:1 }
const info = { state:'ready', folder:'/sample', limit:30, items:[snapshot] }
const empty = { version:1, sites:[], favorites:[] }
it('主文件丢失时仍可查看历史，取消不写入，确认恢复时只传版本 ID', async () => {
  directory.value = null
  api.portal.storage = vi.fn().mockResolvedValue({ ...info, state:'missing' })
  api.portal.restore = vi.fn().mockResolvedValue(empty)
  await flush()
  await click(label('备份与恢复'))
  expect(select('dialog[open]').textContent).toContain('未找到网址文件')
  await click(button('预览恢复'))
  expect(select('dialog[open]').textContent).toContain('示例站点')
  await click(button('取消'))
  expect(api.portal.restore).not.toHaveBeenCalled()
  await click(button('预览恢复'))
  await click(button('确认恢复'))
  expect(api.portal.restore).toHaveBeenCalledWith(snapshot.id)
  expect(directory.value).toEqual(empty)
  expect(select('dialog[open]')).toBeNull()
})

it('切换前展示同名文件、同步提示和目标摘要，确认后更新导航并清空搜索', async () => {
  api.portal.storage = vi.fn().mockResolvedValue(info)
  api.portal.chooseFolder = vi.fn().mockResolvedValue({ ...snapshot, token:'choice', mode:'existing', folder:'/sample-sync' })
  api.portal.switchFolder = vi.fn().mockResolvedValue(empty)
  const search = label('搜索网站和二级菜单')
  await fill(search, 'abc')
  await click(label('备份与恢复'))
  await click(button('更改位置'))
  expect(api.portal.chooseFolder).toHaveBeenCalledWith(false)
  expect(select('dialog[open]').textContent).toContain('同名文件')
  expect(select('dialog[open]').textContent).toContain('明文')
  expect(api.portal.switchFolder).not.toHaveBeenCalled()
  await click(button('确认切换'))
  expect(api.portal.switchFolder).toHaveBeenCalledWith('choice')
  expect(directory.value).toEqual(empty)
  expect(search.value).toBe('')
})

it('同步冲突后原界面可用，重新读取磁盘后更新显示，错误不回显异常路径', async () => {
  api.portal.storage = vi.fn().mockResolvedValue({ ...info, state:'changed' })
  api.portal.read = vi.fn().mockRejectedValueOnce(Error('private path')).mockResolvedValueOnce(empty)
  await click(label('备份与恢复'))
  await click(button('重新读取'))
  expect(select('dialog[open] [role=alert]').textContent).not.toContain('private path')
  expect(directory.value.sites.length).toBeGreaterThan(0)
  await click(button('重新读取'))
  expect(directory.value).toEqual(empty)
})
