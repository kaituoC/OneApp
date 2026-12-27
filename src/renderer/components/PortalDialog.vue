<template>
  <AppDialog :open="!!dialog" :title="title" :width="dialog === 'favorites' ? '620px' : '550px'" :dismiss-on-backdrop="listing" @close="close">
    <form v-if="editing" id="portal-form" class="edit-link" @submit.prevent="saveLink">
      <label>名称<input v-model="draft.name" maxlength="80" required data-dialog-focus class="portal-focus" :placeholder="parentId ? '例，使用文档' : '例，项目协作'" /></label>
      <label>网址<input v-model="draft.url" maxlength="8192" required placeholder="https://example.com" autocomplete="off" spellcheck="false" /></label>
      <small v-if="draft.url.trim().toLowerCase().startsWith('http:')" class="warning">该网址使用未加密的 HTTP 连接。</small>
      <template v-if="!parentId">
        <label>分类<input v-model="draft.group" list="portal-groups" maxlength="24" placeholder="选择或输入新分类" /></label>
        <datalist id="portal-groups"><option v-for="name in groups" :key="name">{{ name }}</option></datalist>
        <label>简介（选填）<input v-model="draft.description" maxlength="120" placeholder="用于搜索和悬停提示" /></label>
      </template>
      <label class="check"><input type="checkbox" v-model="draft.pinned" />加入常用直达</label>
    </form>
    <template v-else-if="listing">
      <button v-if="dialog === 'children'" class="homepage" @click="emit('visit',current.id)">
        <SiteMark :link="current" />{{ current.name }} 首页<ArrowUpRight :size="15" />
      </button>
      <p v-else-if="entries.length" class="hint">「移出常用」会保留原网址。编辑或删除会同步更新导航首页。</p>
      <p v-if="!entries.length">{{ parentId && dialog === 'children' ? '还没有二级菜单' : '点击网站旁的星标即可加入常用。' }}</p>
      <div v-for="(link, i) in entries" :key="link.id" class="entry">
        <button class="visit" :title="displayUrl(link.url)" @click="emit('visit',link.id)">
          <SiteMark :link="link" />
          <span><strong>{{ link.name }}</strong><small>{{ dialog === 'favorites' && link.parent ? link.parent.name + ' · ' : '' }}{{ displayUrl(link.url) }}</small></span>
        </button>
        <button :aria-label="'上移 ' + link.name" title="上移" :disabled="busy || i === 0" @click="move(i,-1)"><ArrowUp :size="15" /></button>
        <button :aria-label="'下移 ' + link.name" title="下移" :disabled="busy || i === entries.length-1" @click="move(i,1)"><ArrowDown :size="15" /></button>
        <button v-if="dialog === 'favorites'" :disabled="busy" :aria-label="'移出常用 ' + link.name" @click="pin(link)">移出常用</button>
        <button v-else :disabled="busy" :aria-label="(isPinned(link.id) ? '取消常用 ' : '加入常用 ') + link.name"
          :title="isPinned(link.id) ? '取消常用' : '加入常用'" :class="{ pinned: isPinned(link.id) }" @click="pin(link)">
          <Star :size="15" :fill="isPinned(link.id) ? 'currentColor' : 'none'" />
        </button>
        <button :aria-label="'编辑 ' + link.name" :title="link.parent ? '编辑二级菜单' : '编辑网站'"
          :disabled="busy" @click="edit(link)"><Pencil :size="15" /><span v-if="dialog === 'favorites'">编辑</span></button>
        <button class="remove" :aria-label="'删除 ' + link.name" :title="link.parent ? '删除二级菜单' : '删除网站'"
          :disabled="busy" @click="requestDelete(link)"><Trash2 :size="15" /><span v-if="dialog === 'favorites'">删除</span></button>
      </div>
    </template>
    <template v-else-if="dialog === 'delete' && original">
      <p>确认删除「{{ original.name }}」？<template v-if="original.children?.length">所属的 {{ original.children.length }} 个二级菜单也会删除。</template></p>
      <p v-if="isPinned(original.id)" class="hint">该网址会同时从常用直达和网站目录中删除。</p>
    </template>
    <template v-else-if="dialog === 'export'">
      <div class="export-modes">
        <button :aria-pressed="!full" @click="full = false"><Share2 :size="15" />选择分享</button>
        <button :aria-pressed="full" @click="full = true"><Archive :size="15" />完整备份</button>
      </div>
      <template v-if="!full">
        <p class="hint">仅导出勾选的名称和下方展示的网址，移除查询参数和片段。分享前请检查域名、路径和名称。</p>
        <input type="search" class="filter portal-focus" data-dialog-focus v-model="filter" aria-label="筛选分享网址" placeholder="搜索网站或二级菜单" />
        <div class="choices">
          <label v-for="link in choices" :key="link.id" class="choice">
            <input type="checkbox" v-model="selected" :value="link.id" />
            <span><strong>{{ link.name }}</strong> <small v-if="link.parent">来自 {{ link.parent.name }}</small>
              <code>{{ displayUrl(link.url) }}</code></span>
          </label>
          <p v-if="!choices.length" class="hint">没有匹配的网址</p>
        </div>
      </template>
      <template v-else>
        <p>备份全部 {{ sites.length }} 个网站、二级菜单、简介和常用设置。</p>
        <p class="hint">完整网址可能包含私人信息或访问参数。备份文件为明文 JSON，请妥善保管。</p>
      </template>
    </template>
    <template v-else-if="dialog === 'import'">
      <p>将导入 <strong>{{ backup.sites.length }} 个网站、{{ childCount }} 个二级菜单</strong> 和 {{ backup.favorites.length }} 个常用入口。</p>
      <div class="preview">{{ backup.sites.slice(0,6).map(site => site.name).join('、') }}{{ backup.sites.length > 6 ? '…' : '' }}</div>
      <p>合并会保留本地内容，并按同级网址去重。替换会移除当前的 {{ sites.length }} 个网站及其菜单和常用设置。</p>
    </template>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <template #footer>
      <template v-if="editing">
        <button v-if="selectedId" class="delete" :disabled="busy" @click="requestDelete()"><Trash2 :size="15" />删除</button>
        <button :disabled="busy" @click="cancelEdit">取消</button>
        <button form="portal-form" type="submit" class="primary" :disabled="busy">保存</button>
      </template>
      <template v-else-if="dialog === 'delete'">
        <button data-dialog-focus class="portal-focus" :disabled="busy" @click="close">取消</button>
        <button class="confirm-delete" :disabled="busy" @click="deleteLink">确认删除</button>
      </template>
      <template v-else-if="dialog === 'export'">
        <button :disabled="busy" @click="close">取消</button>
        <button v-if="full" class="primary" :disabled="busy" @click="exportBackup()">保存完整备份</button>
        <button v-else class="primary" :disabled="busy || !selected.size" @click="exportBackup(selected)">导出选中网址（{{ selected.size }}）</button>
      </template>
      <template v-else-if="dialog === 'import'">
        <button data-dialog-focus :disabled="busy" @click="close">取消</button>
        <button class="delete-import" :disabled="busy" @click="restore(false)">确认替换并导入</button>
        <button class="primary" :disabled="busy" @click="restore(true)">合并导入</button>
      </template>
      <template v-else>
        <button @click="close" class="portal-focus" data-dialog-focus>完成</button>
        <button v-if="dialog === 'children'" class="primary" @click="edit(null,current)"><Plus :size="15" />添加二级菜单</button>
      </template>
    </template>
  </AppDialog>
</template>
<script setup>
import { computed, ref, watch } from 'vue'
import { Archive, Share2 } from 'lucide-vue-next'
import { displayUrl, searchLinks } from '../../shared/portal.js'
import { ArrowDown, ArrowUp, ArrowUpRight, Pencil, Plus, Star, Trash2 } from 'lucide-vue-next'
import AppDialog from './AppDialog.vue'
import SiteMark from './SiteMark.vue'

const { state } = defineProps({ state: { type: Object, required: true } })
const emit = defineEmits(['visit'])
const { busy, dialog, draft, parentId, selectedId, groups, sites, current, favorites, backup, error,
  isPinned, close, edit, move, pin, saveLink, deleteLink, requestDelete, cancelEdit, restore, exportBackup } = state
const full = ref(false), filter = ref(''), selected = ref(new Set())
const choices = computed(() => searchLinks({ sites: sites.value }, filter.value))
watch(dialog, () => {
  full.value = false
  filter.value = ''
  selected.value = new Set()
})
const listing = computed(() => ['children', 'favorites'].includes(dialog.value))
const editing = computed(() => ['site','child'].includes(dialog.value))
const entries = computed(() => dialog.value === 'favorites'
  ? favorites.value
  : current.value?.children.map(link => ({ ...link, parent: current.value })) || [])
const original = computed(() => (current.value?.children || sites.value).find(x => x.id === selectedId.value))
const childCount = computed(() => backup.value.sites.reduce((n, site) => n + site.children.length, 0))
const title = computed(() => {
  if (dialog.value === 'export') return '导出网址'
  if (editing.value) return (selectedId.value ? '编辑' : '添加') + (parentId.value ? '二级菜单 · ' + current.value.name : '网站')
  return { children: current.value?.name + ' · 二级菜单', favorites: '编辑常用', import: '导入网址导航', delete: parentId.value ? '删除二级菜单' : '删除网站' }[dialog.value] || '网址导航'
})
</script>
<style scoped>
.export-modes { display: flex; gap: 4px; padding: 4px; background: var(--surface-subtle); border-radius: 10px; margin-bottom: 14px; }
.export-modes button { flex: 1; background: transparent; border-color: transparent; color: var(--text-muted); }
.export-modes [aria-pressed=true] { color: var(--accent); background: var(--surface); border-color: var(--border-color); }
.filter { width: 100%; padding: 9px 12px; margin: 12px 0 4px; }
.hint, .choice small, .choice code { color: var(--text-muted); font-size: 12px; }
.choices { max-height: min(33vh, 320px); overflow: auto; }
.choice { display: flex; align-items: center; gap: 12px; padding: 10px; cursor: pointer; border-bottom: 1px solid var(--border-subtle); }
.choice:hover, .choice:has(:checked) { background: var(--accent-soft); }
.choice input { flex: none; accent-color: var(--accent); width: 16px; height: 16px; }
.choice span { min-width: 0; overflow-wrap: anywhere; }
.choice code { display: block; margin-top: 4px; }
.delete-import { color: var(--error); }
.edit-link, .edit-link label { display: grid; gap: 8px; }
.edit-link { gap: 16px; }
.edit-link :is(label, input) { font: 14px var(--font-ui); min-width: 0; }
.edit-link input { padding: 10px 12px; }
.edit-link .check { display: flex; align-items: center; }
.check input { accent-color: var(--action); width: 16px; height: 16px; }
.warning, .pinned { color: var(--warning); }
.delete { margin-right: auto; color: var(--error); background: transparent; border-color: transparent; }
.confirm-delete, .confirm-delete:hover:not(:disabled) { color: white; background: #c13149; }
.entry { display: flex; align-items: center; gap: 3px; padding: 7px 0; border-bottom: 1px solid var(--border-subtle); }
.entry button { padding: 5px; min-width: 30px; border-color: transparent; background: transparent; }
.entry button:disabled { opacity: .27; }
.entry .remove:hover:not(:disabled) { color: var(--error); background: var(--error-soft); }
.entry .visit { flex: 1; justify-content: flex-start; text-align: left; gap: 10px; }
.visit span, .visit strong, .visit small { min-width: 0; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.visit .site-mark { display: grid; min-width: 38px; }
.visit small { margin-top: 4px; color: var(--text-muted); font-size: 12px; }
.homepage { width: 100%; margin-bottom: 10px; padding: 9px; justify-content: flex-start; color: var(--accent); }
.homepage svg { flex: none; margin-left: auto; }
p, .preview { font-size: 14px; line-height: 1.7; }
.preview { color: var(--text-muted); margin: 10px 0; }
.error { margin-top: 14px; color: var(--error); }
</style>
