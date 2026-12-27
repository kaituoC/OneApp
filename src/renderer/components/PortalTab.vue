<template>
  <section class="portal" aria-label="网址导航" @keydown.esc="escapeSearch">
    <div class="portal-bar">
      <h1><Compass :size="21" />网址导航</h1>
      <div class="find" role="search" aria-label="导航搜索">
        <div class="engine" :class="{ web: !isLocal }">
          <Search v-if="isLocal" :size="15" /><Globe v-else :size="15" />
          <select v-model="engine" aria-label="搜索引擎" title="选择搜索引擎" @change="search.focus()">
            <option v-for="(name, key) in engines" :key="key" :value="key">{{ name }}</option>
          </select>
          <ChevronDown :size="14" />
        </div>
        <input ref="search" v-model="query" autocomplete="off" spellcheck="false"
          :aria-label="isLocal ? '搜索网站和二级菜单' : '网页搜索关键词'" :placeholder="isLocal ? '搜索网站、域名或二级菜单' : webLabel"
          @keydown.enter="submitSearch" @keydown.down="focusResult($event, 1)" @keydown.up="focusResult($event, -1)" />
        <button v-if="query" class="bare" aria-label="清空搜索" @click="query = ''; search.focus()"><X :size="16" /></button>
        <kbd v-else-if="isLocal">/</kbd>
        <button v-if="!isLocal" class="primary web-submit" :disabled="!keyword || searching"
          :aria-label="webLabel" :title="webLabel + ' (Enter)'" @click="submitSearch">搜索<ArrowUpRight :size="14" /></button>
      </div>
      <button class="bare" :class="{ lit: startOnPortal }" :title="startOnPortal ? '取消导航启动页' : '设为启动页'"
        :aria-pressed="startOnPortal" aria-label="设为启动页" @click="emit('update:startOnPortal', !startOnPortal)">
        <House :size="17" /><span>{{ startOnPortal ? '已设为启动页' : '设为启动页' }}</span>
      </button>
      <button aria-label="导入网址" title="导入网址 (JSON)" :disabled="busy || !directory" @click="chooseBackup"><Import :size="16" /><span>导入</span></button>
      <button aria-label="导出网址" title="导出网址 (JSON)" :disabled="busy || !directory" @click="show('export')"><Download :size="16" /><span>导出</span></button>
      <button aria-label="备份与恢复" title="备份与恢复 · 存储位置" :disabled="busy" @click="storageOpen = true"><History :size="16" /><span>备份与恢复</span></button>
      <button class="primary" :disabled="busy || !directory" @click="edit()"><Plus :size="17" />添加网站</button>
    </div>
    <div v-if="loadError || (error && !dialog)" class="feedback" role="alert">
      {{ loadError || error }}
      <button v-if="loadError" @click="emit('retry')">重试</button>
      <button v-else class="bare" aria-label="关闭提示" @click="error = ''"><X :size="16" /></button>
    </div>
    <div v-if="directory" ref="scroller" class="directory">
      <section v-if="favorites.length && !localQuery" class="favorites" aria-label="常用直达">
        <header><h2><Star :size="16" fill="currentColor" />常用直达</h2>
          <button class="bare" :disabled="busy" @click="show('favorites')"><Pencil :size="14" />编辑常用</button>
        </header>
        <div class="rail" tabindex="0" aria-label="常用网址">
          <button v-for="link in favorites" :key="link.id" class="favorite" :title="tooltip(link)" @click="emit('visit',link.id)">
            <SiteMark :link="link" /><span>{{ link.name }}</span>
          </button>
        </div>
      </section>
      <div class="filters">
        <nav v-if="!localQuery" aria-label="网站分类">
          <button v-for="key in ['', ...groups]" :key="key" :aria-pressed="group === key" @click="group = key">
            {{ key || '全部网站' }} <span>{{ key ? counts.get(key) : sites.length }}</span>
          </button>
        </nav>
        <h2 v-else>搜索结果 <small>{{ matches.length }}</small></h2>
        <div class="layouts" v-if="!localQuery">
          <button aria-label="卡片视图" title="卡片视图" :aria-pressed="!compact" @click="compact = false"><LayoutGrid :size="16" /></button>
          <button aria-label="列表视图" title="列表视图" :aria-pressed="compact" @click="compact = true"><List :size="17" /></button>
        </div>
      </div>
      <div v-if="!matches.length" class="empty">
        <Compass :size="40" />
        <h2>{{ localQuery ? '没有匹配的网址' : '还没有网站' }}</h2>
        <button v-if="localQuery" @click="query = ''">清空搜索</button>
        <button v-else class="primary" @click="edit()"><Plus :size="16" />添加第一个网站</button>
      </div>
      <div v-else class="sites" :class="{ compact: compact || localQuery }">
        <article v-for="link in matches" :key="link.id" class="site">
          <button class="launch" @keydown.down="focusResult($event, 1)" @keydown.up="focusResult($event, -1)" :title="tooltip(link)" @click="emit('visit',link.id)">
            <SiteMark :link="link" />
            <span class="identity">
              <strong>{{ link.name }}</strong>
              <small><b v-if="link.url.startsWith('http:')">HTTP </b>{{ link.parent ? link.parent.name + ' · ' : '' }}{{ host(link) }}</small>
            </span>
          </button>
          <div v-if="!link.parent && !localQuery" class="children">
            <button v-for="child in link.children.slice(0, 2)" :key="child.id" class="child" :title="tooltip(child)"
              :aria-label="link.name + ' · ' + child.name"
              @click="emit('visit', child.id)">{{ child.name }}</button>
            <button class="more" :aria-label="link.name + ' 的二级菜单'" :title="link.children.length ? '查看或编辑全部二级菜单' : '添加二级菜单'"
              @click="link.children.length ? openChildren(link) : edit(null,link)">
              <template v-if="link.children.length">{{ link.children.length }}<ChevronDown :size="14" /></template>
              <template v-else><Plus :size="14" />二级菜单</template>
            </button>
          </div>
          <span v-else class="result-url" :title="displayUrl(link.url)">{{ displayUrl(link.url) }}</span>
          <div class="site-actions">
            <button class="bare" :class="{ starred: isPinned(link.id) }" :disabled="busy"
              :aria-label="(isPinned(link.id) ? '取消常用 ' : '加入常用 ') + link.name" :aria-pressed="isPinned(link.id)"
              :title="isPinned(link.id) ? '取消常用' : '加入常用'" @click="pin(link)">
              <Star :size="15" :fill="isPinned(link.id) ? 'currentColor' : 'none'" />
            </button>
            <button class="bare" :aria-label="'编辑 ' + link.name" :title="link.parent ? '编辑二级菜单' : '编辑网站'"
              :disabled="busy" @click="edit(link)"><Pencil :size="14" /><span>编辑</span></button>
            <button class="bare remove" :aria-label="'删除 ' + link.name" :title="link.parent ? '删除二级菜单' : '删除网站'"
              :disabled="busy" @click="requestDelete(link)"><Trash2 :size="15" /><span>删除</span></button>
          </div>
        </article>
      </div>
    </div>
    <PortalStorageDialog v-if="storageOpen" @close="storageOpen = false" @saved="applyDirectory" />
    <PortalDialog v-if="directory" :state="state" @visit="emit('visit', $event)" />
  </section>
</template>

<script setup>
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'
import {
  Compass, Search, Globe, ArrowUpRight, Star, History, Trash2, Import, Download, Plus, House, X,
  List, LayoutGrid, Pencil, ChevronDown
} from 'lucide-vue-next'
import SiteMark from './SiteMark.vue'
import PortalStorageDialog from './PortalStorageDialog.vue'
import PortalDialog from './PortalDialog.vue'
import { displayUrl, searchLinks } from '../../shared/portal.js'
import { usePortal } from '../composables/usePortal.js'
import { publishToolStatus } from '../utils/toolStatus.js'

const props = defineProps({ active: Boolean, directory: Object, loadError: String, startOnPortal: Boolean })
const emit = defineEmits(['saved','visit','retry','update:startOnPortal'])
const state = usePortal(props, emit)
const { busy, error, dialog, query, group, sites, groups, favorites, isPinned, show, openChildren, edit, requestDelete, pin, chooseBackup } = state
const compact = ref(false), search = ref(null), scroller = ref(null)
const storageOpen = ref(false)
const engines = { local: '本地', google: 'Google', bing: '必应' }
const engine = ref('local'), searching = ref(false)
const isLocal = computed(() => engine.value === 'local')
const keyword = computed(() => query.value.trim())
const localQuery = computed(() => isLocal.value ? keyword.value : '')
const webLabel = computed(() => engine.value === 'google' ? '使用 Google 搜索' : '使用必应搜索')
function applyDirectory(directory) {
  query.value = group.value = error.value = ''
  emit('saved', directory)
}
const counts = computed(() => {
  const counts = new Map()
  for (const site of sites.value) counts.set(site.group, (counts.get(site.group) || 0) + 1)
  return counts
})
const matches = computed(() => {
  if (!props.directory) return []
  if (localQuery.value) return searchLinks(props.directory, localQuery.value)
  return group.value ? sites.value.filter(s => s.group === group.value) : sites.value
})
const host = link => new URL(link.url).host.replace(/^www\./, '')
const tooltip = link => [link.name, link.description, displayUrl(link.url)].filter(Boolean).join('\n')
async function submitSearch(event) {
  if (event.isComposing || event.repeat || !keyword.value) return
  event.preventDefault()
  if (isLocal.value) {
    if (matches.value.length) emit('visit', matches.value[0].id)
    return
  }
  if (searching.value) return
  searching.value = true
  try {
    const result = await window.electronAPI.portal.search(engine.value, keyword.value)
    if (!result.success) publishToolStatus(result.error, 'error')
  } catch {
    publishToolStatus('网页搜索失败，请稍后重试', 'error')
  } finally { searching.value = false }
}
function focusResult(event, step) {
  if (event.isComposing || (!isLocal.value && event.currentTarget === search.value)) return
  event.preventDefault()
  const buttons = [...(scroller.value?.querySelectorAll('.launch') || [])]
  const index = buttons.indexOf(event.currentTarget)
  if (!buttons.length) return
  if (index === 0 && step < 0) search.value?.focus()
  else if (index < 0) buttons.at(step > 0 ? 0 : -1).focus()
  else buttons[Math.min(index + step, buttons.length - 1)].focus()
}
function escapeSearch(event) {
  if (event.isComposing || dialog.value || event.target.closest('dialog, select')) return
  engine.value = 'local'
  query.value = ''
  search.value?.focus()
}
function shortcut(event) {
  if (!props.active || event.isComposing || event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey ||
    document.querySelector('dialog[open]') || event.target === search.value) return
  event.preventDefault()
  engine.value = 'local'
  search.value?.focus()
}
watch(() => props.active, active => { if (!active) engine.value = 'local' })
watch([localQuery, group], () => { if (scroller.value) scroller.value.scrollTop = 0 })
onMounted(() => document.addEventListener('keydown', shortcut))
onUnmounted(() => document.removeEventListener('keydown', shortcut))
</script>

<style scoped src="../styles/portal.css"></style>
