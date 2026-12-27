import {
  ArrowLeftRight, Binary, CalendarClock, ClockArrowUp, Database, FileCode2,
  Fingerprint, Globe2, Hash, Hourglass, KeyRound, Link, ListTree, QrCode,
  ShieldCheck, Table2, Text, WholeWord,
  Bot, Compass,
  Braces,
  Clock3,
  Code2,
  FileText,
  GitCompareArrows,
  Pilcrow,
  Regex,
  Settings,
  SquareCode,
  WandSparkles
} from 'lucide-vue-next'

const ORIGINAL_GROUPS = [
  {
    key: 'workspace',
    label: '工作区',
    items: [
      {
        key: 'editor',
        label: '编辑器',
        description: 'Markdown / HTML / 纯文本',
        summary: 'MD / HTML / 文本',
        shortcut: 1,
        icon: FileText
      }
    ]
  },
  {
    key: 'transform',
    label: '数据处理',
    items: [
      {
        key: 'json',
        label: '数据工具',
        description: 'JSONPath / CSV / SQL / XML',
        summary: 'JSONPath / SQL',
        shortcut: 2,
        icon: Braces
      },
      {
        key: 'time',
        label: '时间工具',
        description: '时间转换、加减、时间差、Cron 与多时区',
        summary: 'Cron / 时区',
        shortcut: 3,
        icon: Clock3
      }
    ]
  },
  {
    key: 'inspect',
    label: '文本工具',
    items: [
      {
        key: 'diff',
        label: '文本对比',
        description: '并排与统一差异视图',
        summary: 'Split / Diff',
        shortcut: 5,
        icon: GitCompareArrows
      },
      {
        key: 'text',
        label: '文本处理',
        description: '大小写、排序、去重',
        summary: '转换 / 去重',
        shortcut: 6,
        icon: Pilcrow
      },
      {
        key: 'regex',
        label: '正则',
        description: '实时匹配与捕获组检查',
        summary: '匹配 / 捕获组',
        shortcut: 7,
        icon: Regex
      },
      {
        key: 'encode',
        label: '编码',
        description: 'Base64 / URL / JWT / Hash',
        summary: 'Base64 / JWT',
        shortcut: 4,
        icon: SquareCode
      }
    ]
  },
  {
    key: 'generate',
    label: '生成工具',
    items: [
      {
        key: 'generator',
        label: '生成器',
        description: 'UUID / 密码 / Lorem / 二维码',
        summary: 'UUID / QR',
        shortcut: 8,
        icon: WandSparkles
      }
    ]
  },
  {
    key: 'ai',
    label: 'AI',
    items: [
      {
        key: 'agent',
        label: 'Agent 研讨室',
        description: '本地 AI 只读研讨工作流',
        summary: '本地 AI workflow',
        shortcut: 9,
        icon: Bot,
        featured: true
      }
    ]
  },
  {
    key: 'system',
    label: '系统',
    items: [
      {
        key: 'settings',
        label: '设置',
        description: '偏好、最近文件与快捷键',
        summary: '偏好 / 快捷键',
        shortcut: 0,
        icon: Settings
      }
    ]
  }
]

// 保留原 tab key 与数字快捷键，分类仅影响查找路径。
const originalItems = Object.fromEntries(ORIGINAL_GROUPS.flatMap(g => g.items).map(i => [i.key, i]))
export const NAV_GROUPS = [
  { key: 'portal', label: '导航', items: [{
    key: 'portal', label: '网址导航', shortcut: 'Shift+L', icon: Compass,
    description: '网站、书签、常用网址与二级菜单', summary: '网站与书签'
  }] },
  { key: 'workspace', label: '编辑器', items: [originalItems.editor] },
  { key: 'transform', label: '数据', items: [originalItems.json] },
  { key: 'inspect', label: '文本', items: [originalItems.text, originalItems.diff, originalItems.regex] },
  { key: 'encoding', label: '编码', items: [originalItems.encode] },
  { key: 'time', label: '时间', items: [originalItems.time] },
  { key: 'generate', label: '生成', items: [originalItems.generator] },
  { key: 'ai', label: '研讨室', items: [originalItems.agent] },
  { key: 'system', label: '设置', utility: true, items: [originalItems.settings] }
]

export const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items)

// 子工具导航：由 context-bar 导航条承载的第二级入口，页面内不再重复渲染
export const SUB_TOOLS = {
  json: [
    { key: 'json', label: 'JSON', icon: Braces },
    { key: 'yaml', label: 'YAML', icon: ListTree },
    { key: 'csv', label: 'CSV', icon: Table2 },
    { key: 'sql', label: 'SQL', icon: Database },
    { key: 'xml', label: 'XML', icon: FileCode2 }
  ],
  time: [
    // 各子任务共用顶部时钟，不单独占用入口
    { key: 'convert', label: '时间转换', icon: ArrowLeftRight },
    { key: 'offset', label: '时间加减', icon: ClockArrowUp },
    { key: 'difference', label: '时间差', icon: Hourglass },
    { key: 'cron', label: 'Cron', icon: CalendarClock },
    { key: 'timezone', label: '多时区', icon: Globe2 }
  ],
  encode: [
    { key: 'base64', label: 'Base64', icon: Binary },
    { key: 'url', label: 'URL', icon: Link },
    { key: 'jwt', label: 'JWT', icon: ShieldCheck },
    { key: 'hash', label: 'Hash', icon: Hash },
    { key: 'base', label: '进制', icon: Binary },
    { key: 'unicode', label: 'Unicode', icon: WholeWord }
  ],
  text: [
    { key: 'case', label: '大小写' },
    { key: 'sort', label: '排序' },
    { key: 'dedupe', label: '去重' }
  ],
  generator: [
    { key: 'uuid', label: 'UUID', icon: Fingerprint },
    { key: 'password', label: '随机密码', icon: KeyRound },
    { key: 'lorem', label: 'Lorem', icon: Text },
    { key: 'qr', label: '二维码', icon: QrCode }
  ]
}

export const DEFAULT_SUB_TOOL = Object.fromEntries(
  Object.entries(SUB_TOOLS).map(([tabKey, subs]) => [tabKey, subs[0].key])
)

export function getShortcutSortValue(shortcut) {
  if (shortcut === 'Shift+L') return 11
  return shortcut === 0 ? 10 : shortcut
}

export const TAB_KEYS = NAV_ITEMS
  .slice()
  .sort((a, b) => getShortcutSortValue(a.shortcut) - getShortcutSortValue(b.shortcut))
  .map((item) => item.key)

export const TAB_BY_KEY = Object.fromEntries(NAV_ITEMS.map((item) => [item.key, item]))

export const WORKBENCH_ICON = Code2

export const GROUP_BY_KEY = Object.fromEntries(
  NAV_GROUPS.map((group) => [group.key, group.items])
)

export const TAB_TO_GROUP_KEY = Object.fromEntries(
  NAV_GROUPS.flatMap((group) => group.items.map((item) => [item.key, group.key]))
)

export function getFirstTabInGroup(groupKey) {
  return GROUP_BY_KEY[groupKey]?.[0]?.key || 'editor'
}

// 平台修饰键：进程级常量，单一来源，供各组件复用（带 guard 以便在 node 测试环境安全 import）
export const IS_MAC = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform || '')

export const SHORTCUT_MODIFIER = IS_MAC ? 'Cmd' : 'Ctrl'

export const CYCLE_SHORTCUTS = Object.freeze({
  next: 'Ctrl+Tab',
  previous: 'Ctrl+Shift+Tab'
})

export function formatShortcut(item, modifier = SHORTCUT_MODIFIER) {
  if (!item) return ''
  return `${modifier}+${item.shortcut}`
}

export function getNavigationTooltip(item, modifier = SHORTCUT_MODIFIER) {
  if (!item) return ''
  return `${item.label}\n${item.description}\n${formatShortcut(item, modifier)}`
}

export function isNumericNavigationEvent(event, isMac = IS_MAC) {
  const numericKey = /^(?:[1-9]|0)$/.test(event?.key || '')
  if (!numericKey || event?.altKey || event?.shiftKey) return false
  return isMac
    ? Boolean(event?.metaKey && !event?.ctrlKey)
    : Boolean(event?.ctrlKey && !event?.metaKey)
}

export function isPortalNavigationEvent(event, isMac = IS_MAC) {
  if (!event?.shiftKey || event.altKey || !event.key) return false
  const modified = isMac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey
  return Boolean(modified && 'Shift+' + event.key.toUpperCase() === TAB_BY_KEY.portal.shortcut)
}

export function isCycleNavigationEvent(event) {
  return Boolean(
    event?.ctrlKey &&
    !event?.metaKey &&
    !event?.altKey &&
    event?.key === 'Tab'
  )
}

export function getGroupEntries(groupKey) {
  return (GROUP_BY_KEY[groupKey] || []).flatMap(item =>
    item.key !== 'text' && SUB_TOOLS[item.key]
      ? SUB_TOOLS[item.key].map(sub => ({ ...item, icon: sub.icon || item.icon, id: `${item.key}/${sub.key}`, label: sub.label, subKey: sub.key }))
      : [{ ...item, id: item.key }]
  )
}

const SEARCH_ALIASES = {
  json: '格式化 压缩 校验 去除转义 JSONPath YAML', yaml: 'JSON 转换 校验',
  csv: '表格 JSON 转换', sql: '格式化 压缩', xml: '格式化 压缩',
  base64: '编码 解码', url: '编码 解码', unicode: '转义 编码 解码',
  jwt: 'token 解码', hash: '摘要 md5 sha', base: '二进制 十六进制',
  convert: '日期 时间戳 秒 毫秒', offset: '时间计算 加法 减法 加减法 推算 倒推 年月日时分秒 月末 天 小时 偏移 offset',
  difference: '相差 间隔 时长 duration diff', cron: '定时 表达式', timezone: '城市 世界时间',
  case: '大小写 命名风格', sort: '排序', dedupe: '去重', qr: '二维码 PNG'
}
export const SEARCH_ENTRIES = NAV_ITEMS.flatMap(item =>
  (SUB_TOOLS[item.key] || [{ key: '', label: item.label }]).map(sub => ({
    ...item, icon: sub.icon || item.icon, id: `${item.key}/${sub.key}`, subKey: sub.key || undefined,
    label: sub.label, searchTerms: `${sub.label} ${SEARCH_ALIASES[sub.key] || ''}`, groupLabel: NAV_GROUPS.find(g => g.key === TAB_TO_GROUP_KEY[item.key]).label,
    keywords: `${item.label} ${item.description} ${sub.label} ${SEARCH_ALIASES[sub.key] || ''}`
  }))
)
export const STARTUP_TOOLS = SEARCH_ENTRIES.filter(item => item.key !== 'settings')
  .map(item => ({ ...item, id: item.subKey ? item.id : item.key }))

export function searchTools(query) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const matches = SEARCH_ENTRIES.filter(item => words.every(w => item.keywords.toLowerCase().includes(w)))
  const score = item => item.label.toLowerCase() === query.trim().toLowerCase() ? 3 : words.every(w => item.searchTerms.toLowerCase().includes(w)) ? 2 : 1
  return matches.sort((a, b) => score(b) - score(a))
}
export function resolveGroupTab(groupKey, recent = {}) {
  const key = recent[groupKey]
  return TAB_TO_GROUP_KEY[key] === groupKey ? key : getFirstTabInGroup(groupKey)
}
