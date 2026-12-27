<template>
  <div class="settings-tab tool-page-scroll">
    <div class="settings-navigation tool-segmented" role="radiogroup" aria-label="设置分区" @keydown="handleSegmentedKeydown">
      <button
        v-for="section in SETTING_SECTIONS"
        :key="section.key"
        role="radio"
        :aria-checked="activeSection === section.key"
        :class="{ active: activeSection === section.key }"
        @click="activeSection = section.key"
      >{{ section.label }}</button>
    </div>

    <section v-show="activeSection === 'general'" class="setting-section">
      <h3 class="section-title"><FolderOpen :size="16" aria-hidden="true" />工作目录</h3>
      <div class="setting-row">
        <span class="current-dir">当前：{{ workDir || '未设置' }}</span>
        <button @click="chooseDir">选择目录</button>
      </div>
    </section>

    <section v-show="activeSection === 'general'" class="setting-section">
      <h3 class="section-title"><Palette :size="16" aria-hidden="true" />界面设置</h3>
      <div class="setting-row">
        <label for="startup-page">启动页</label>
        <select id="startup-page" v-model="startupTool">
          <option v-for="item in STARTUP_TOOLS" :key="item.id" :value="item.id">
            {{ item.subKey ? item.groupLabel + ' · ' : '' }}{{ item.label }}
          </option>
        </select>
      </div>
      <div class="setting-row">
        <label>主题：</label>
        <div class="btn-group" role="radiogroup" aria-label="主题" @keydown="handleSegmentedKeydown">
          <button role="radio" :aria-checked="theme === 'dark'" :class="{ active: theme === 'dark' }" @click="theme = 'dark'"><Moon :size="15" aria-hidden="true" />深色</button>
          <button role="radio" :aria-checked="theme === 'system'" :class="{ active: theme === 'system' }" @click="theme = 'system'"><Monitor :size="15" aria-hidden="true" />跟随系统</button>
          <button role="radio" :aria-checked="theme === 'light'" :class="{ active: theme === 'light' }" @click="theme = 'light'"><Sun :size="15" aria-hidden="true" />浅色</button>
        </div>
      </div>
      <div class="setting-row">
        <label>字体大小：</label>
        <div class="btn-group" role="radiogroup" aria-label="编辑字号" @keydown="handleSegmentedKeydown">
          <button
            v-for="size in [12, 14, 16, 18]"
            :key="size"
            role="radio"
            :aria-checked="fontSize === size"
            :class="{ active: fontSize === size }"
            @click="fontSize = size"
          >
            {{ size }}px
          </button>
        </div>
      </div>
    </section>

    <section v-show="activeSection === 'recent'" class="setting-section">
      <h3 class="section-title">最近文件</h3>
      <div class="recent-files">
        <span v-if="recentFiles.length === 0" class="empty-hint">无最近文件</span>
        <div v-else v-for="item in recentFileItems" :key="item.path" class="file-name" :title="item.path">
          <button class="file-title" @click="$emit('open-recent', item.path)">{{ item.name }}</button>
          <span class="file-path">{{ item.dir }}</span>
          <button @click="$emit('remove-recent', item.path)" :aria-label="`移除记录 ${item.name}`">移除</button>
        </div>
      </div>
      <button @click="$emit('clear-recent')" :disabled="recentFiles.length === 0">清除记录</button>
    </section>

    <section v-show="activeSection === 'shortcuts'" class="setting-section">
      <h3 class="section-title">快捷键说明</h3>
      <table class="shortcut-table">
        <tbody>
          <tr><td>{{ SHORTCUT_MODIFIER }}+K</td><td>搜索工具</td></tr>
          <tr><td>{{ SHORTCUT_MODIFIER }}+N</td><td>新建文件</td></tr>
          <tr><td>{{ SHORTCUT_MODIFIER }}+O</td><td>打开文件</td></tr>
          <tr><td>{{ SHORTCUT_MODIFIER }}+S</td><td>保存文件</td></tr>
          <tr><td>{{ SHORTCUT_MODIFIER }}+W</td><td>关闭窗口</td></tr>
          <tr><td>Shift+{{ SHORTCUT_MODIFIER }}+S</td><td>另存为</td></tr>
          <tr v-if="isMac"><td>Cmd+, / Cmd+Q</td><td>设置 / 退出应用</td></tr>
          <tr><td>{{ CYCLE_SHORTCUTS.next }}</td><td>切换下一个工具</td></tr>
          <tr><td>{{ CYCLE_SHORTCUTS.previous }}</td><td>切换上一个工具</td></tr>
          <tr><td>{{ SHORTCUT_MODIFIER }}+1~9 / 0</td><td>切换到指定工具</td></tr>
          <tr><td>{{ formatShortcut(TAB_BY_KEY.portal) }}</td><td>网址导航</td></tr>

        </tbody>
      </table>
    </section>

    <section v-show="activeSection === 'about'" class="setting-section">
      <h3 class="section-title">关于</h3>
      <div class="about-info">
        <div class="app-identity">
          <img src="../../../electron/assets/brand.png" width="48" height="48" alt="" draggable="false" />
          <div>
            <strong>OneApp</strong>
            <p>v{{ version }} · 构建于 {{ buildDate }}</p>
          </div>
        </div>
        <button class="project-link" @click="openGitHub">在 GitHub 上查看项目</button>
        <button class="check-update" @click="checkUpdate" :disabled="checkingUpdate">
          {{ checkingUpdate ? '检查中...' : '检查更新' }}
        </button>
        <label class="update-launch-toggle">
          <input v-model="updateCheckOnLaunch" type="checkbox">
          启动时每天检查一次更新
        </label>
      </div>
    </section>
    <UpdateDialog :result="availableUpdate" @close="availableUpdate = null" />
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { FolderOpen, Monitor, Moon, Palette, Sun } from 'lucide-vue-next'
import { PROJECT_URL } from '../../shared/projectLinks.js'
import UpdateDialog from './UpdateDialog.vue'
import { chooseDirectory } from '../utils/fileHelper.js'
import { STARTUP_TOOLS, CYCLE_SHORTCUTS, IS_MAC, SHORTCUT_MODIFIER, formatShortcut, TAB_BY_KEY } from '../utils/navigation.js'
import { handleSegmentedKeydown } from '../utils/segmentedControl.js'

const version = __APP_VERSION__
const buildDate = __BUILD_DATE__

const workDir = defineModel('workDir', { type: String, default: '' })
const startupTool = defineModel('startupTool', { type: String, default: 'editor' })
const theme = defineModel('theme', { type: String, default: 'dark' })
const fontSize = defineModel('fontSize', { type: Number, default: 14 })
const updateCheckOnLaunch = defineModel('updateCheckOnLaunch', { type: Boolean, default: false })

const props = defineProps({
  recentFiles: { type: Array, default: () => [] }
})

defineEmits(['clear-recent','open-recent','remove-recent'])

const isMac = IS_MAC
const checkingUpdate = ref(false)
const availableUpdate = ref(null)
const activeSection = ref('general')
const SETTING_SECTIONS = [
  { key: 'general', label: '常用设置' },
  { key: 'recent', label: '最近文件' },
  { key: 'shortcuts', label: '快捷键' },
  { key: 'about', label: '关于' }
]

const recentFileItems = computed(() => props.recentFiles.map((path) => {
  const parts = String(path).split(/[\\/]/)
  const name = parts.pop() || path
  const dir = parts.join('/') || '/'
  return { path, name, dir }
}))

async function chooseDir() {
  const dir = await chooseDirectory()
  if (dir) workDir.value = dir
}

async function checkUpdate() {
  if (checkingUpdate.value) return

  checkingUpdate.value = true
  try {
    const result = await window.electronAPI.updates.check()
    await showUpdateResult(result, { showNoUpdate: true })
  } finally {
    checkingUpdate.value = false
  }
}

async function showUpdateResult(result, { showNoUpdate = false } = {}) {
  if (!result?.success) {
    await window.electronAPI.showMessageBox({
      type: 'error',
      title: '检查更新失败',
      message: '检查更新失败',
      detail: result?.error || '暂时无法获取最新版本信息，请稍后再试。'
    })
    return
  }

  if (!result.updateAvailable) {
    if (!showNoUpdate) return
    await window.electronAPI.showMessageBox({
      type: 'info',
      title: '检查更新',
      message: '已是最新版本',
      detail: `当前版本 v${result.currentVersion} 已是最新版本。`
    })
    return
  }

  availableUpdate.value = result
}

const unsubscribeUpdateAvailable = window.electronAPI.updates.onAvailable((result) => {
  showUpdateResult(result)
})

onUnmounted(() => unsubscribeUpdateAvailable?.())

function openGitHub() {
  window.electronAPI.openExternal(PROJECT_URL)
}
</script>

<style scoped>
.settings-tab {
  padding: 0 2px;
  overflow-y: auto;
  max-width: 860px;
  margin: 0 auto;
  width: 100%;
  height: 100%;
}
.settings-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
  padding: 18px;
  background: linear-gradient(135deg, var(--bg-secondary), var(--surface-raised));
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
}
.settings-navigation {
  position: sticky;
  top: 0;
  z-index: 4;
  margin-bottom: 16px;
  background: var(--bg-secondary);
}
.settings-hero h2 {
  font-size: 20px;
  margin-bottom: 4px;
}
.settings-hero p {
  color: var(--text-muted);
  font-size: 13px;
}
.version-pill {
  flex: none;
  border: 1px solid var(--accent-border);
  border-radius: 999px;
  padding: 4px 10px;
  color: var(--accent);
  background: var(--accent-soft);
  font-family: var(--font-mono);
  font-size: 12px;
}
.setting-section {
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 16px;
  margin-bottom: 16px;
}
.section-title svg { color: var(--accent); }
.section-title {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 14px;
  margin-bottom: 12px;
  color: var(--text-primary);
}
.setting-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}
.setting-row label {
  min-width: 80px;
  font-size: 13px;
  color: var(--text-secondary);
}
.current-dir {
  flex: 1;
  font-size: 13px;
  font-family: var(--font-mono);
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.btn-group {
  display: flex;
  gap: 6px;
}
.btn-group button.active {
  background: var(--action);
  border-color: var(--accent);
  color: #fff;
}
.recent-files {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  margin-bottom: 8px;
}
.file-name {
  display: flex;
  width: 100%;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
  font-family: var(--font-mono);
  color: var(--text-secondary);
  background: var(--bg-tertiary);
  padding: 6px 8px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-subtle);
}
.file-title {
  color: var(--text-primary);
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.file-path {
  color: var(--text-muted);
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.empty-hint {
  font-size: 12px;
  color: var(--text-secondary);
}
.shortcut-table {
  width: 100%;
  font-size: 13px;
  border-collapse: collapse;
}
.shortcut-table td {
  padding: 7px 8px;
  border-bottom: 1px solid var(--border-subtle);
}
.shortcut-table td:first-child {
  font-family: var(--font-mono);
  color: var(--accent);
  white-space: nowrap;
}
.app-identity { display: flex; align-items: center; gap: 10px; margin: 0 0 16px -4px; }
.app-identity strong { font-size: 18px; letter-spacing: -.4px; }
.app-identity p { font-size: 13px; color: var(--text-secondary); margin: 3px 0 0; }
.project-link { color: var(--accent); margin: 0 8px 4px 0; }
.update-launch-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  color: var(--text-secondary);
  font-size: 13px;
  cursor: pointer;
}
</style>
