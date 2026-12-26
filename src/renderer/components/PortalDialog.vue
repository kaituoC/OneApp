<template>
  <AppDialog :open="!!dialog" :title="title" width="550px" :dismiss-on-backdrop="dialog === 'children'" @close="close">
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
    <template v-else-if="dialog === 'children' || dialog === 'favorites'">
      <button v-if="dialog === 'children'" class="homepage" @click="emit('visit',current.id)">
        <SiteMark :link="current" />{{ current.name }} 首页<ArrowUpRight :size="15" />
      </button>
      <p v-if="!entries.length">{{ parentId && dialog === 'children' ? '还没有二级菜单' : '点击网站旁的星标即可加入常用。' }}</p>
      <div v-for="(link, i) in entries" :key="link.id" class="entry">
        <button class="visit" :title="link.url" @click="emit('visit',link.id)">
          <SiteMark :link="link" />
          <span><strong>{{ link.name }}</strong><small>{{ link.parent?.name }} {{ link.url }}</small></span>
        </button>
        <button :aria-label="'上移 ' + link.name" title="上移" :disabled="busy || i === 0" @click="move(i,-1)"><ArrowUp :size="15" /></button>
        <button :aria-label="'下移 ' + link.name" title="下移" :disabled="busy || i === entries.length-1" @click="move(i,1)"><ArrowDown :size="15" /></button>
        <button :disabled="busy" :aria-label="(isPinned(link.id) ? '取消常用 ' : '加入常用 ') + link.name"
          :title="isPinned(link.id) ? '取消常用' : '加入常用'" :class="{ pinned: isPinned(link.id) }" @click="pin(link)">
          <Star :size="15" :fill="isPinned(link.id) ? 'currentColor' : 'none'" />
        </button>
        <button v-if="dialog === 'children'" :aria-label="'编辑 ' + link.name" title="编辑二级菜单" @click="edit(link,current)"><Pencil :size="15" /></button>
        <button v-if="dialog === 'children'" :aria-label="'删除 ' + link.name" title="删除二级菜单" :disabled="busy" @click="confirmDelete(link)"><Trash2 :size="15" /></button>
      </div>
    </template>
    <template v-else-if="dialog === 'delete' && original">
      <p>确认删除「{{ original.name }}」？<template v-if="original.children?.length">所属的 {{ original.children.length }} 个二级菜单也会删除。</template></p>
    </template>
    <template v-else-if="dialog === 'import'">
      <p>将导入 <strong>{{ backup.sites.length }} 个网站、{{ childCount }} 个二级菜单</strong> 和 {{ backup.favorites.length }} 个常用入口。</p>
      <div class="preview">{{ backup.sites.slice(0,6).map(site => site.name).join('、') }}{{ backup.sites.length > 6 ? '…' : '' }}</div>
      <p>确认后会替换当前的 {{ sites.length }} 个网站及其菜单和常用设置。需要保留原目录时，请先导出备份。</p>
    </template>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <template #footer>
      <template v-if="editing">
        <button v-if="selectedId" class="delete" :disabled="busy" @click="confirmDelete()"><Trash2 :size="15" />删除</button>
        <button :disabled="busy" @click="cancelEdit">取消</button>
        <button form="portal-form" type="submit" class="primary" :disabled="busy">保存</button>
      </template>
      <template v-else-if="dialog === 'delete'">
        <button data-dialog-focus class="portal-focus" :disabled="busy" @click="show(previous)">取消</button>
        <button class="confirm-delete" :disabled="busy" @click="deleteLink">确认删除</button>
      </template>
      <template v-else-if="dialog === 'import'">
        <button data-dialog-focus :disabled="busy" @click="close">取消</button>
        <button class="primary" :disabled="busy" @click="restore">确认替换并导入</button>
      </template>
      <template v-else>
        <button @click="close" class="portal-focus" data-dialog-focus>完成</button>
        <button v-if="dialog === 'children'" class="primary" @click="edit(null,current)"><Plus :size="15" />添加二级菜单</button>
      </template>
    </template>
  </AppDialog>
</template>
<script setup>
import { computed } from 'vue'
import { ArrowDown, ArrowUp, ArrowUpRight, Pencil, Plus, Star, Trash2 } from 'lucide-vue-next'
import AppDialog from './AppDialog.vue'
import SiteMark from './SiteMark.vue'

const { state } = defineProps({ state: { type: Object, required: true } })
const emit = defineEmits(['visit'])
const { busy, dialog, draft, parentId, selectedId, groups, sites, current, favorites, backup, error,
  isPinned, show, close, edit, move, pin, saveLink, deleteLink, requestDelete, cancelEdit, restore } = state
let previous = ''
function confirmDelete(link) {
  previous = dialog.value
  requestDelete(link)
}
const editing = computed(() => ['site','child'].includes(dialog.value))
const entries = computed(() => dialog.value === 'favorites' ? favorites.value : current.value?.children || [])
const original = computed(() => (current.value?.children || sites.value).find(x => x.id === selectedId.value))
const childCount = computed(() => backup.value.sites.reduce((n, site) => n + site.children.length, 0))
const title = computed(() => {
  if (editing.value) return (selectedId.value ? '编辑' : '添加') + (parentId.value ? '二级菜单 · ' + current.value.name : '网站')
  return { children: current.value?.name + ' · 二级菜单', favorites: '整理常用', import: '导入网址导航', delete: parentId.value ? '删除二级菜单' : '删除网站' }[dialog.value] || '网址导航'
})
</script>
<style scoped>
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
