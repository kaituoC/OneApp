<template>
  <AppDialog open :title="title" width="610px" :dismiss-on-backdrop="!preview" @close="close">
    <p v-if="error" role="alert" class="notice">{{ error }}</p>
    <template v-if="preview">
      <p v-if="preview.mode" class="location">{{ preview.folder }}</p>
      <section class="preview">
        <h3><BookMarked :size="17" />{{ preview.mode ? 'bookmarks.json' : format(preview.time) }}</h3>
        <p>{{ counts(preview) }}</p>
        <p v-if="preview.sites" class="muted">{{ preview.names.join('、') }}{{ preview.sites > preview.names.length ? '…' : '' }}</p>
        <p v-else class="notice">此版本为空，没有网站或二级菜单。</p>
      </section>
      <template v-if="preview.mode">
        <p>{{ explanation[preview.mode] }}原位置的文件会保留。</p>
        <p class="muted">文件包含明文完整网址。选择 iCloud Drive 等同步目录时，请确认只有你信任的人能访问。</p>
      </template>
      <p v-else>恢复后将使用此版本的网站、二级菜单和常用排序。{{ protection }}</p>
    </template>
    <template v-else-if="info">
      <section class="storage-card">
        <div class="row">
          <span class="folder"><FolderOpen :size="21" /></span>
          <div class="details">
            <h3>{{ info.custom ? '自定义位置' : '本机默认位置' }}</h3>
            <button class="path" :aria-expanded="expanded" title="查看完整路径" @click="expanded = !expanded">
              bookmarks.json <ChevronDown :size="14" />
            </button>
          </div>
          <button v-if="info.custom" :disabled="busy" @click="choose(true)">恢复默认位置</button>
          <button :disabled="busy" @click="choose(false)">更改位置</button>
        </div>
        <p v-if="expanded" class="location">{{ info.folder }}</p>
      </section>
      <p v-if="warnings[info.state]" class="notice" role="status">{{ warnings[info.state] }}</p>
      <div class="row heading">
        <h3><History :size="17" />本机历史</h3>
        <span class="muted">修改时自动备份，保留最近 {{ info.limit }} 个版本</span>
      </div>
      <p v-if="info.invalid" class="notice">已跳过 {{ info.invalid }} 个无法校验的版本，原文件已保留。</p>
      <p v-if="info.cleanupPending" class="notice">旧版本清理未完成，下次保存时会重试。</p>
      <p v-if="!info.items.length" class="muted">暂无可用版本。</p>
      <article v-for="item in info.items" :key="item.id" class="row revision">
        <span class="dot" :class="{ current: item.current }"></span>
        <div class="details">
          <h4>{{ format(item.time) }} <span>{{ reasons[item.reason] }}</span></h4>
          <p class="muted">{{ counts(item) }}</p>
        </div>
        <span v-if="item.current" class="badge"><Check :size="14" />当前版本</span>
        <button v-else :disabled="busy || info.state === 'unavailable'" @click="inspect(item)">预览恢复</button>
      </article>
    </template>
    <p v-else-if="busy" role="status">正在读取本机历史…</p>
    <template #footer>
      <template v-if="preview">
        <button ref="cancel" :disabled="busy" @click="close">取消</button>
        <button class="primary" :disabled="busy" @click="confirm">{{ preview.mode ? '确认切换' : '确认恢复' }}</button>
      </template>
      <template v-else>
        <button v-if="!info || error" :disabled="busy" @click="refresh">重试</button>
        <button v-if="info" :disabled="busy" title="从磁盘重新读取网址" @click="reload"><RefreshCw :size="14" />重新读取</button>
        <button class="primary" :disabled="busy" @click="close">完成</button>
      </template>
    </template>
  </AppDialog>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { BookMarked, Check, ChevronDown, FolderOpen, History, RefreshCw } from 'lucide-vue-next'
import AppDialog from './AppDialog.vue'
import { publishToolStatus } from '../utils/toolStatus.js'

const api = window.electronAPI.portal
const emit = defineEmits(['saved', 'close'])
const info = ref(null), preview = ref(null), cancel = ref(null)
const busy = ref(false), expanded = ref(false), error = ref('')
const reasons = { initial: '初始目录', migration: '旧版迁移', save: '自动备份', restore: '历史恢复', switch: '切换目录', external: '外部更新' }
const explanation = {
  copy: '将在新位置创建文件，复制当前导航。',
  existing: '目标已有同名文件，将使用上方预览的文件，不合并或覆盖。',
  recovery: '当前文件不可用，将复制最近一次有效的本机备份。'
}
const warnings = {
  unavailable: '无法访问当前位置。请检查同步状态或文件夹权限，也可以更改位置。',
  changed: '磁盘版本与页面不一致，请重新读取后核对。',
  missing: '未找到网址文件。请等待同步完成，或选择历史版本恢复。',
  damaged: '网址文件内容无效。可从历史版本恢复，损坏的文件会另存到本机。'
}
const title = computed(() => !preview.value ? '备份与恢复' : preview.value.mode ? '切换存储位置' : '恢复历史版本')
const protection = computed(() => {
  if (info.value.state === 'damaged') return '会先在本机另存损坏的文件。'
  if (info.value.state === 'missing') return '将在当前位置重新创建文件。'
  return '恢复前的内容会保留在本机历史中。'
})
const format = time => new Date(time).toLocaleString('zh-CN', { hour12: false })
const counts = item => item.sites + ' 个网站 · ' + item.children + ' 个二级菜单 · ' + item.favorites + ' 个常用'

async function run(action) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try { await action() }
  catch (e) {
    preview.value = null
    const messages = ['网址文件已变化', '该版本已变化或损坏', '网址文件内容无效', '这已经是当前存储目录', '请勿选择自动备份目录', '没有可复制的本地版本', '请先重新读取或恢复当前目录']
    const reason = messages.find(message => e?.message?.includes(message))
    error.value = reason ? reason + '。请核对后重试。' : '操作失败，请检查文件、磁盘空间和文件夹权限后重试。'
  } finally { busy.value = false }
}
const refresh = () => run(async () => { info.value = await api.storage() })
onMounted(refresh)
function close() {
  if (busy.value) return
  if (!preview.value) return emit('close')
  preview.value = null
  nextTick(() => document.querySelector('dialog[open] .dialog-dismiss')?.focus())
}
function inspect(item) {
  if (!item) return
  preview.value = item
  nextTick(() => cancel.value?.focus())
}
const choose = useDefault => run(async () => inspect(await api.chooseFolder(useDefault)))
function apply(value, message) {
  emit('saved', value)
  emit('close')
  publishToolStatus(message, 'success')
}
const reload = () => run(async () => apply(await api.read(), '已重新读取网址'))
const confirm = () => run(async () => {
  const item = preview.value
  if (item.mode) apply(await api.switchFolder(item.token), '已切换存储位置')
  else apply(await api.restore(item.id), '已恢复历史版本')
})
</script>

<style scoped>
.row, h3, h4, .folder, .badge { display: flex; align-items: center; gap: 9px; }
h3 { font-size: 15px; }
h4 { font-size: 14px; font-variant-numeric: tabular-nums; }
h4 span, .muted, .location { color: var(--text-muted); font-size: 12px; font-weight: 400; }
p { line-height: 1.65; }
p + p, .location { margin-top: 8px; }
.location { user-select: text; }
.storage-card, .preview {
  padding: 15px; border-radius: 12px; background: linear-gradient(115deg,var(--accent-soft),var(--surface-subtle));
  border: 1px solid var(--accent-border);
}
.preview { margin: 12px 0 16px; }
.preview h3 { margin-bottom: 8px; }
.folder { padding: 10px; border-radius: 11px; background: var(--surface); }
.folder, h3 svg, .badge { color: var(--accent); }
.details { flex: 1; }
.path { padding: 0; min-height: 20px; background: transparent; border: none; color: var(--text-secondary); font-size: 12px; }
.path[aria-expanded=true] svg { transform: rotate(180deg); }
.heading { margin: 24px 0 8px; justify-content: space-between; }
.revision { padding: 13px 0; border-top: 1px solid var(--border-subtle); }
.revision p { margin-top: 4px; }
.dot { width: 8px; height: 8px; border-radius: 50%; margin: 0 7px; background: var(--border-color); }
.current { background: var(--accent); box-shadow: 0 0 0 4px var(--accent-soft); }
.badge { background: var(--accent-soft); border-radius: 8px; font-size: 12px; padding: 5px 9px; gap: 4px; }
.notice { margin: 10px 0; color: var(--warning); }
</style>
