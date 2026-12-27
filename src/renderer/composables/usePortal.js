import { computed, nextTick, ref } from 'vue'
import { BACKUP_LIMIT, listLinks, mergePortal, sharePortal, normalizePortal, removeLink } from '../../shared/portal.js'
import { publishToolStatus } from '../utils/toolStatus.js'

const filters = [{ name: 'OneApp 网址导航', extensions: ['json'] }]
const copy = value => JSON.parse(JSON.stringify(value))

export function usePortal(props, emit) {
  const api = window.electronAPI
  const busy = ref(false), error = ref(''), dialog = ref(''), draft = ref({})
  const selectedId = ref(''), parentId = ref(''), backup = ref(null)
  let returnTo = '', beforeDelete = ''
  const query = ref(''), group = ref('')
  const sites = computed(() => props.directory?.sites || [])
  const groups = computed(() => [...new Set(sites.value.map(site => site.group))])
  const current = computed(() => sites.value.find(site => site.id === parentId.value))
  const favorites = computed(() => {
    if (!props.directory) return []
    const index = new Map(listLinks(props.directory).map(link => [link.id, link]))
    return props.directory.favorites.map(id => index.get(id)).filter(Boolean)
  })
  const isPinned = id => props.directory.favorites.includes(id)
  const toggle = (dir, id) => {
    if (dir.favorites.includes(id)) dir.favorites = dir.favorites.filter(key => key !== id)
    else dir.favorites.push(id)
  }
  function show(view) {
    error.value = ''
    dialog.value = view
    if (view) nextTick(() => document.querySelector('dialog[open] .portal-focus')?.focus())
  }
  function close() {
    if (busy.value) return
    if (dialog.value === 'delete') return show(beforeDelete)
    show('')
    backup.value = null
  }
  function openChildren(site) {
    parentId.value = site.id
    show('children')
  }
  // 搜索结果、常用列表和二级菜单共用同一份网址，操作后回到发起操作的视图。
  function selectLink(link, parent) {
    returnTo = dialog.value || (parent && !link ? 'children' : '')
    parentId.value = parent?.id || ''
    selectedId.value = link?.id || ''
  }
  function edit(link, parent = link?.parent) {
    selectLink(link, parent)
    draft.value = {
      name: link?.name ?? '', url: link?.url ?? '', description: link?.description ?? '',
      group: link?.group ?? group.value, pinned: !!link && isPinned(link.id)
    }
    show(parent ? 'child' : 'site')
  }
  function requestDelete(link) {
    beforeDelete = dialog.value
    if (link) selectLink(link, link.parent)
    show('delete')
  }

  // 只有 IPC 写入成功才替换主界面的数据，失败时保留正在编辑的草稿。
  async function persist(change, message) {
    if (busy.value) return false
    busy.value = true
    error.value = ''
    try {
      const next = normalizePortal(change(copy(props.directory)))
      const saved = await api.portal.save(next)
      emit('saved', saved)
      if (group.value && !saved.sites.some(site => site.group === group.value)) group.value = ''
      if (message) publishToolStatus(message, 'success')
      return true
    } catch (e) {
      error.value = e?.message?.includes('网址文件已变化')
        ? '网址文件已变化，请在「备份与恢复」中重新读取后再试。'
        : e?.message?.includes('Error invoking') ? '保存失败，请检查本机存储后重试' : e?.message || '保存失败'
      return false
    } finally { busy.value = false }
  }
  function pin(link) {
    return persist(dir => { toggle(dir, link.id); return dir }, isPinned(link.id) ? '已移出常用' : '已加入常用')
  }
  function move(index, offset) {
    return persist(dir => {
      const items = dialog.value === 'favorites' ? dir.favorites : dir.sites.find(s => s.id === parentId.value).children
      if (index + offset >= 0 && index + offset < items.length) items.splice(index + offset, 0, ...items.splice(index, 1))
      return dir
    })
  }
  async function saveLink() {
    const data = draft.value
    const child = !!parentId.value
    const ok = await persist(dir => {
      const items = child ? dir.sites.find(s => s.id === parentId.value).children : dir.sites
      const item = items.find(x => x.id === selectedId.value) || { id: crypto.randomUUID() }
      Object.assign(item, { name: data.name, url: data.url })
      if (!child) Object.assign(item, { group: data.group, description: data.description, children: item.children || [] })
      if (!selectedId.value) items.unshift(item)
      if (dir.favorites.includes(item.id) !== data.pinned) toggle(dir, item.id)
      return dir
    }, child ? '二级菜单已保存' : '网站已保存')
    if (!ok) return
    query.value = ''
    if (!child && group.value && returnTo !== 'favorites') group.value = data.group.trim() || '未分类'
    show(returnTo)
  }
  async function deleteLink() {
    const ok = await persist(dir => removeLink(dir, selectedId.value), '已删除')
    if (ok) show(returnTo)
  }
  async function chooseBackup() {
    if (busy.value) return
    busy.value = true
    error.value = ''
    try {
      const choice = await api.showOpenDialog({ title: '导入网址导航', properties: ['openFile'], filters })
      if (choice.canceled) return
      const file = await api.readFile(choice.filePaths[0])
      if (!file.success) throw new Error('读取失败，请重新选择文件')
      if (file.content.length > BACKUP_LIMIT) throw new Error('导航文件过大')
      backup.value = normalizePortal(JSON.parse(file.content.replace(/^\uFEFF/, '')))
      show('import')
    } catch (e) {
      error.value = e instanceof SyntaxError ? '无法解析 JSON，原有网址已保留' : e.message
    } finally { busy.value = false }
  }
  async function restore(merge = false) {
    if (await persist(dir => merge ? mergePortal(dir, backup.value) : backup.value, '已导入网址导航')) {
      query.value = group.value = ''
      close()
    }
  }
  async function exportBackup(selected) {
    const sharing = !!selected
    if (busy.value) return
    busy.value = true
    error.value = ''
    try {
      const data = sharing ? sharePortal(props.directory, selected) : props.directory
      const result = await api.showSaveDialog({
        title: sharing ? '导出选中网址' : '完整备份',
        defaultPath: sharing ? 'OneApp-分享网址.json' : 'OneApp-网址导航.json', filters
      })
      if (result.canceled) return
      const write = await api.writeFile(result.filePath, JSON.stringify(data))
      if (!write.success) throw new Error()
      show('')
      publishToolStatus(sharing ? '已导出 ' + data.sites.length + ' 个网址' : '已导出完整备份', 'success')
    } catch (e) {
      error.value = e?.message?.includes('不能覆盖导航数据')
        ? '请另选文件，不能覆盖导航数据或历史版本。' : '无法导出网址，请检查目标目录后重试'
    }
    finally { busy.value = false }
  }
  return { busy, error, dialog, draft, selectedId, parentId, backup, query, group, sites, groups, current, favorites,
    isPinned, show, close, openChildren, edit, pin, move, saveLink, deleteLink, requestDelete, cancelEdit: () => show(returnTo),
    chooseBackup, restore, exportBackup }
}
