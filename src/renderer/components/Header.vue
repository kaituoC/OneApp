<template>
  <header class="workbench-header">
    <div v-if="isMac" class="window-controls-space" aria-hidden="true"></div>

    <div class="brand" aria-label="OneApp">
      <component :is="WORKBENCH_ICON" class="brand-icon" :size="29" aria-hidden="true" />
      <div class="brand-copy">
        <div class="brand-name">OneApp</div>
      </div>
    </div>

    <nav class="global-nav" aria-label="主导航">
      <button
        v-for="group in NAV_GROUPS.filter(g => !g.utility)"
        :key="group.key"
        type="button"
        :class="['global-nav-item', { active: activeGroup === group.key, featured: hasFeaturedItem(group) }]"
        :title="getNavigationTooltip(group.items[0])"
        :aria-label="group.label"
        :aria-current="activeGroup === group.key ? 'page' : undefined"
        @click="$emit('group-change', group.key)"
      >
        <component :is="group.items[0]?.icon || WORKBENCH_ICON" :size="16" aria-hidden="true" />
        <span>{{ group.label }}</span>
      </button>
    </nav>
    <div class="header-actions">
      <button title="搜索工具 (Cmd/Ctrl+K)" aria-label="搜索工具" @click="$emit('search')"><Search :size="16" /><span>搜索工具</span><kbd>{{ isMac ? '⌘ K' : 'Ctrl K' }}</kbd></button>
      <button :aria-label="theme === 'dark' ? '切换浅色主题' : '切换深色主题'" :title="theme === 'dark' ? '切换浅色主题' : '切换深色主题'" @click="$emit('toggle-theme')"><component :is="theme === 'dark' ? Sun : Moon" :size="17" /></button>
      <button aria-label="设置" title="设置" :class="{ active: activeGroup === 'system' }" @click="$emit('group-change', 'system')"><Settings2 :size="17" /></button>
    </div>
  </header>
</template>

<script setup>
import { Search, Sun, Moon, Settings2 } from 'lucide-vue-next'
import { IS_MAC, NAV_GROUPS, WORKBENCH_ICON, getNavigationTooltip } from '../utils/navigation.js'

defineProps({
  activeGroup: { type: String, required: true },
  theme: { type: String, default: 'dark' }
})

defineEmits(['group-change', 'search', 'toggle-theme'])

const isMac = IS_MAC

function hasFeaturedItem(group) {
  return group.items.some((item) => item.featured)
}
</script>

<style scoped>
.workbench-header {
  display: flex;
  flex: 0 0 62px;
  align-items: center;
  gap: 24px;
  padding: 0 18px;
  background: var(--chrome-bg);
  border-bottom: 1px solid var(--border-subtle);
  -webkit-app-region: drag;
}
.window-controls-space { flex: 0 0 78px; margin: 0 -24px 0 -18px; }
.brand, .global-nav, .header-actions { display: flex; align-items: center; }
.brand { gap: 9px; font-weight: 750; letter-spacing: -.55px; font-size: 18px; }
.brand-icon {
  padding: 4px;
  stroke-width: 2.4;
  border-radius: 9px;
  color: white;
  background: linear-gradient(140deg, #ad91ff, #6742df 75%);
  box-shadow: 0 3px 14px var(--accent-soft-strong), inset 0 1px 0 #ffffff55;
}
.global-nav {
  min-width: 0;
  flex: 1;
  gap: 3px;
  overflow-x: auto;
  scrollbar-width: none;
  padding-block: 4px;
}
.global-nav::-webkit-scrollbar { display: none; }
.global-nav-item, .header-actions button {
  -webkit-app-region: no-drag;
  flex: none;
  min-height: 35px;
  padding: 0 11px;
  color: var(--text-secondary);
  border: 1px solid transparent;
  background: transparent;
  font-weight: 550;
  white-space: nowrap;
}
.global-nav-item.active, .header-actions .active {
  color: var(--accent);
  background: var(--accent-soft);
  border-color: var(--accent-border);
  font-weight: 700;
}
.global-nav-item.featured svg { color: var(--accent); }
.header-actions { gap: 4px; }
.header-actions button { padding: 0 8px; }
.header-actions button:first-child {
  gap: 8px;
  color: var(--text-muted);
  border-color: var(--border-color);
  background: var(--surface-subtle);
  margin-right: 6px;
  font-size: 12px;
}
.header-actions kbd { margin-left: 16px; font-size: 11px; }
@media (max-width: 1190px) {
  .workbench-header { gap: 14px; }
  .window-controls-space { margin-right: -14px; }
  .global-nav-item { padding: 0 8px; }
  .header-actions span, .header-actions kbd { display: none; }
}
@media (max-width: 990px) {
  .workbench-header { flex-basis: 52px; padding-right: 10px; }
  .global-nav-item > svg { display: none; }
  .global-nav-item { padding: 0 9px; min-height: 32px; }
}
@media (max-width: 875px) {
  .brand-copy { display: none; }
  .global-nav-item { padding: 0 7px; }
}
</style>
