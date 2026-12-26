<template>
  <div class="app-container">
    <Header :active-group="activeGroup" :theme="effectiveTheme" @group-change="handleGroupChange" @search="executeCommand('search')" @toggle-theme="currentTheme = effectiveTheme === 'dark' ? 'light' : 'dark'" />
    <ToolSearch ref="searchRef" :directory="directory" @select="handleNavSelect" @visit="visit" />
    <TransferDialog :request="transferRequest" @choose="confirmTransfer" />
    <section class="workbench-shell">
      <section class="workbench-main">
      <div v-if="activeTab !== 'portal'" class="context-bar">
        <ContextNav v-if="activeNavTools.length > 1"
          :tools="activeNavTools"
          :active="activeTab"
          :active-sub="activeSubTool"
          :group-label="activeGroupLabel"
          @select="handleNavSelect"
        />
        <h1 :class="activeNavTools.length > 1 ? 'sr-only' : 'tool-heading'">
          <component :is="activeItem.icon" :size="19" aria-hidden="true" />
          {{ activeToolLabel }}
        </h1>
        <span v-if="activeNavTools.length === 1" class="description">{{ activeItem.description }}</span>
        <button v-if="activeTab === 'settings'" class="settings-back" @click="returnFromSettings">← 返回 {{ TAB_BY_KEY[previousTool]?.label }}</button>
        <span class="heading-shortcut">{{ formatShortcut(activeItem) }}</span>
      </div>
      <div v-if="closeState === 'stopping'" class="close-progress" role="status">正在停止活动调用，请等待完成。<button @click="windowApi.commands.cancelClose()">取消关闭（不会恢复调用）</button></div>
      <main class="content-area">
        <PortalTab v-show="activeTab === 'portal'" :active="activeTab === 'portal'"
          :directory="directory" :load-error="portalError" :start-on-portal="startOnPortal"
          @retry="loadPortal" @saved="directory = $event" @visit="visit" @update:start-on-portal="setPortalStart" />
        <EditorTab
          ref="editorTabRef"
          v-show="activeTab === 'editor'"
          :work-dir="workDir"
          :is-active="activeTab === 'editor'"
          @file-open="onFileOpen"
          @save-status="currentFile = $event"
          :font-size="editorFontSize"
        />
        <JsonTab
          v-show="activeTab === 'json'"
          :font-size="editorFontSize"
          :sub-tool="activeSubToolByTab.json"
        />
        <DiffTab
          v-show="activeTab === 'diff'"
          :work-dir="workDir"
          :font-size="editorFontSize"
        />
        <TextTab
          v-show="activeTab === 'text'"
          :font-size="editorFontSize"
          :sub-tool="activeSubToolByTab.text"
          @select-sub-tool="activeSubToolByTab.text = $event"
        />
        <TimeTab
          ref="timeTabRef"
          v-show="activeTab === 'time'"
          :is-active="activeTab === 'time'"
          :font-size="editorFontSize"
          :sub-tool="activeSubToolByTab.time"
        />
        <RegexTab
          v-show="activeTab === 'regex'"
          :font-size="editorFontSize"
        />
        <EncodeTab
          v-show="activeTab === 'encode'"
          :font-size="editorFontSize"
          :sub-tool="activeSubToolByTab.encode"
        />
        <GeneratorTab
          v-show="activeTab === 'generator'"
          :font-size="editorFontSize"
          :sub-tool="activeSubToolByTab.generator"
        />
        <AgentWorkshopTab
          v-show="activeTab === 'agent'"
          :is-active="activeTab === 'agent'"
          :font-size="editorFontSize"
        />
        <SettingsTab
          v-show="activeTab === 'settings'"
          v-model:work-dir="workDir"
          v-model:theme="currentTheme"
          v-model:font-size="editorFontSize"
          v-model:update-check-on-launch="updateCheckOnLaunch"
          :start-on-portal="startOnPortal"
          @update:start-on-portal="setPortalStart"
          :recent-files="recentFiles"
          @clear-recent="recentFiles = []"
          @remove-recent="recentFiles = recentFiles.filter(p => p !== $event)"
          @open-recent="openRecent"
        />
      </main>

      <StatusBar :current-file="currentFile" :active-tab="activeTab" :task="activeToolLabel" />
      </section>
    </section>
  </div>
</template>

<script setup>
import { computed, provide, ref, watch, nextTick, onMounted, onUnmounted } from 'vue'
import TransferDialog from './components/TransferDialog.vue'
import ToolSearch from './components/ToolSearch.vue'
import PortalTab from './components/PortalTab.vue'
import { publishToolStatus } from './utils/toolStatus.js'
import Header from './components/Header.vue'
import EditorTab from './components/EditorTab.vue'
import JsonTab from './components/JsonTab.vue'
import DiffTab from './components/DiffTab.vue'
import TextTab from './components/TextTab.vue'
import TimeTab from './components/TimeTab.vue'
import RegexTab from './components/RegexTab.vue'
import EncodeTab from './components/EncodeTab.vue'
import GeneratorTab from './components/GeneratorTab.vue'
import AgentWorkshopTab from './components/AgentWorkshopTab.vue'
import SettingsTab from './components/SettingsTab.vue'
import StatusBar from './components/StatusBar.vue'
import ContextNav from './components/ContextNav.vue'
import {
  getGroupEntries, resolveGroupTab, formatShortcut,
  IS_MAC,
  TAB_BY_KEY,
  TAB_KEYS,
  TAB_TO_GROUP_KEY,
  NAV_GROUPS,
  SUB_TOOLS,
  DEFAULT_SUB_TOOL,
  isCycleNavigationEvent,
  isPortalNavigationEvent,
  isNumericNavigationEvent
} from './utils/navigation.js'
import { SEND_TO_KEY, PENDING_INPUT_KEY, provideSendTo } from './composables/useSendTo.js'

const windowApi = window.electronAPI
const directory = ref(null), portalError = ref(''), startOnPortal = ref(false)
async function loadPortal() {
  portalError.value = ''
  try { directory.value = await windowApi.portal.read() }
  catch { portalError.value = '无法读取本地网址。请重试，原有数据已保留。' }
}
async function visit(id) {
  try { await windowApi.portal.open(id) }
  catch { publishToolStatus('打开网站失败，请检查网址和默认浏览器。', 'error') }
}
async function setPortalStart(enabled) {
  try {
    await windowApi.setStore({ startOnPortal: enabled })
    startOnPortal.value = enabled
    publishToolStatus(enabled ? '启动时显示网址导航' : '启动时显示编辑器', 'success')
  } catch { publishToolStatus('未能保存启动偏好', 'error') }
}
const editorTabRef = ref(null), previousTool = ref('editor'), closeState = ref('idle')
const nativeDark = ref(false)
const effectiveTheme = computed(() => currentTheme.value === 'system' ? (nativeDark.value ? 'dark' : 'light') : currentTheme.value)
let preferencesLoaded = false, lastPreferences = {}, settingsFocus = null
const subscriptions = []
let composing = false
const beginComposition = () => { composing = true }
const endComposition = () => { composing = false }
const activeTab = ref('editor')
const currentFile = ref('')
const workDir = ref('')
const currentTheme = ref('dark')
const editorFontSize = ref(14)
const recentFiles = ref([])
const updateCheckOnLaunch = ref(false)
const recentTabByGroup = ref({})
// 会话级子工具选择，不持久化（与 recentTabByGroup 的持久化范围区分）
const activeSubToolByTab = ref({ ...DEFAULT_SUB_TOOL })

const activeGroup = computed(() => TAB_TO_GROUP_KEY[activeTab.value] || 'workspace')
const searchRef = ref(null)
const timeTabRef = ref(null)
const activeItem = computed(() => TAB_BY_KEY[activeTab.value])
const activeToolLabel = computed(() => {
  const sub = SUB_TOOLS[activeTab.value]?.find(s => s.key === activeSubToolByTab.value[activeTab.value])
  return sub && activeTab.value !== 'text' ? sub.label : activeItem.value.label
})
const activeNavTools = computed(() => getGroupEntries(activeGroup.value))
const activeSubTool = computed(() => activeSubToolByTab.value[activeTab.value] || '')
const activeGroupLabel = computed(() =>
  NAV_GROUPS.find((item) => item.key === activeGroup.value)?.label || ''
)
function setActiveTab(tabKey) {
  const item = TAB_BY_KEY[tabKey]
  if (!item) return
  if (tabKey === 'settings' && activeTab.value !== 'settings') { previousTool.value = activeTab.value; settingsFocus = document.activeElement }
  activeTab.value = tabKey
  const groupKey = TAB_TO_GROUP_KEY[tabKey]
  if (groupKey && groupKey !== 'portal') {
    recentTabByGroup.value = {
      ...recentTabByGroup.value,
      [groupKey]: tabKey
    }
  }
}

const sendToApi = provideSendTo(
  setActiveTab,
  (tabKey, subKey) => {
    activeSubToolByTab.value = { ...activeSubToolByTab.value, [tabKey]: subKey }
  }
)
const { pendingInput, transferRequest, confirmTransfer } = sendToApi
provide(SEND_TO_KEY, sendToApi)
provide(PENDING_INPUT_KEY, pendingInput)

// context-bar 导航条选择负载：{ key, subKey? }；子工具选择同时激活对应一级工具
function handleNavSelect({ key, subKey, command }) {
  setActiveTab(key)
  if (subKey) {
    activeSubToolByTab.value = { ...activeSubToolByTab.value, [key]: subKey }
  }
  if (key === 'time' && subKey === 'offset' && command) {
    nextTick(() => timeTabRef.value?.applySearch(command))
  }
}

function handleGroupChange(groupKey) {
  const next = resolveGroupTab(groupKey, recentTabByGroup.value)
  setActiveTab(next)
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme)
}

function preferences() {
  return { workDir:workDir.value, theme:currentTheme.value, fontSize:editorFontSize.value, recentFiles:[...recentFiles.value], updateCheckOnLaunch:updateCheckOnLaunch.value, recentTabByGroup:{...recentTabByGroup.value} }
}
onMounted(async () => {
  const store = await windowApi.getStore()
  startOnPortal.value = store.startOnPortal === true
  if (startOnPortal.value) activeTab.value = 'portal'
  loadPortal()
  workDir.value = store.workDir || ''
  currentTheme.value = ['dark','light','system'].includes(store.theme) ? store.theme : 'dark'
  editorFontSize.value = Number.isInteger(store.fontSize) && store.fontSize >= 10 && store.fontSize <= 24 ? store.fontSize : 14
  recentFiles.value = Array.isArray(store.recentFiles) ? store.recentFiles : []
  updateCheckOnLaunch.value = store.updateCheckOnLaunch === true
  recentTabByGroup.value = store.recentTabByGroup || {}
  nativeDark.value = !!store.nativeDark
  await nextTick()
  lastPreferences = preferences(); preferencesLoaded = true
  applyTheme(effectiveTheme.value)
})
watch([workDir,currentTheme,editorFontSize,recentFiles,updateCheckOnLaunch,recentTabByGroup], () => {
  if (!preferencesLoaded) return
  const next = preferences(), patch = {}
  for (const [key,value] of Object.entries(next)) if (JSON.stringify(value) !== JSON.stringify(lastPreferences[key])) patch[key] = value
  lastPreferences = next
  if (Object.keys(patch).length) windowApi.setStore(patch)
}, {deep:true})
watch(effectiveTheme, applyTheme)
watch(activeTab, value => windowApi.commands?.setEditorActive(value === 'editor'), {immediate:true})
function returnFromSettings() {
  setActiveTab(previousTool.value)
  nextTick(() => settingsFocus?.isConnected && settingsFocus.focus())
}
async function openRecent(path) {
  try {
  const result = editorTabRef.value?.hasDirtyDraft(path) ? {success:true,filePath:path} : await windowApi.authorizeRecent(path)
  if (!result.success && !result.canceled) throw new Error(result.error || '无法打开最近文件')
  if (result.success && await editorTabRef.value?.openFromPath(result.filePath)) {setActiveTab('editor'); nextTick(() => editorTabRef.value?.focusEditor())}
  } catch (error) { await windowApi.showMessageBox({type:'error',message:'最近文件打开失败',detail:error.message}) }
}
async function executeCommand(id) {
  if (composing) return
  if (document.querySelector('dialog[open]')) return
  if (id === 'settings') setActiveTab('settings')
  else if (id === 'search') searchRef.value.open()
  else if (id === 'open' || id === 'new') {
    const success = await editorTabRef.value?.executeCommand(id)
    if (success) { setActiveTab('editor'); nextTick(() => editorTabRef.value?.focusEditor()) }
  } else if (activeTab.value === 'editor') await editorTabRef.value?.executeCommand(id)
}
onMounted(() => {
  const commands = windowApi.commands
  if (!commands) return
  subscriptions.push(commands.onCommand(executeCommand), commands.onTheme(value => { nativeDark.value = value }), commands.onCloseState(value => { closeState.value = value }), commands.onCheckClose(async ({id,token}) => {
    let approved = false
    try { approved = await editorTabRef.value.prepareClose(token) } finally { commands.replyClose({id,approved}) }
  }))
})
onUnmounted(() => subscriptions.forEach(unsubscribe => unsubscribe()))

function onFileOpen(filePath) {
  currentFile.value = filePath
  if (!recentFiles.value.includes(filePath)) {
    recentFiles.value.unshift(filePath)
    if (recentFiles.value.length > 10) recentFiles.value.pop()
  }
}

function onKeydown(e) {
  if (e.isComposing) return
  if (document.querySelector('dialog[open]')) return
  if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
    if (windowApi.commands) return
    e.preventDefault()
    searchRef.value.open()
    return
  }
  const num = Number(e.key)
  if (isPortalNavigationEvent(e)) {
    e.preventDefault()
    setActiveTab('portal')
    return
  }
  if (isNumericNavigationEvent(e, IS_MAC)) {
    const index = e.key === '0' ? 9 : num - 1
    if (!TAB_KEYS[index]) return
    e.preventDefault()
    setActiveTab(TAB_KEYS[index])
  }
  if (isCycleNavigationEvent(e)) {
    e.preventDefault()
    const n = TAB_KEYS.length
    const idx = TAB_KEYS.indexOf(activeTab.value)
    const nextTab = e.shiftKey
      ? TAB_KEYS[(idx - 1 + n) % n]
      : TAB_KEYS[(idx + 1) % n]
    setActiveTab(nextTab)
  }
  if (e.key === 'F12') {
    e.preventDefault()
    window.electronAPI.toggleDevTools()
  }
}

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
  document.addEventListener('compositionstart',beginComposition)
  document.addEventListener('compositionend',endComposition)
})

onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
  document.removeEventListener('compositionstart',beginComposition)
  document.removeEventListener('compositionend',endComposition)
})
</script>

<style scoped>
.app-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--bg-primary);
  color: var(--text-primary);
}

.workbench-shell {
  flex: 1;
  display: flex;
  min-height: 0;
}

.workbench-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, var(--app-bg-glow), transparent 240px), var(--bg-primary);
}
.context-bar {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: 0 0 62px;
  padding: 0 var(--page-gap);
  -webkit-app-region: drag;
}
.tool-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 17px;
  font-weight: 650;
}
.tool-heading svg { color: var(--accent); }
.description { color: var(--text-muted); font-size: 12px; }
.heading-shortcut {
  margin-left: auto;
  color: var(--text-muted);
  font: 11px var(--font-mono);
}
.content-area {
  flex: 1;
  min-height: 0;
  margin: 0 var(--page-gap) 14px;
  overflow: hidden;
}
@media (max-width: 900px), (max-height: 680px) {
  .context-bar { flex-basis: 50px; }
  .content-area { margin-bottom: 10px; }
}
.settings-back { margin-left: auto; -webkit-app-region: no-drag; }
.settings-back + .heading-shortcut { margin-left: 0; }
.close-progress { padding: 8px 16px; background: var(--accent-soft); }
</style>
