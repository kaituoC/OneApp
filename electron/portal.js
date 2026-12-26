import { listLinks, normalizePortal } from '../src/shared/portal.js'

// 示例仅使用公开网址。首次保存后，以用户自己的目录（包括空目录）为准。
function examples() {
  const sites = [
    ['GitHub', 'github.com', '开发', '代码仓库与协作', ['Issues','github.com/issues'], ['Pull requests','github.com/pulls'], ['探索','github.com/explore']],
    ['MDN', 'developer.mozilla.org/zh-CN/', '开发', 'Web 技术参考', ['JavaScript','developer.mozilla.org/zh-CN/docs/Web/JavaScript'], ['CSS','developer.mozilla.org/zh-CN/docs/Web/CSS']],
    ['Figma', 'figma.com', '设计', '界面设计与原型', ['社区','www.figma.com/community'], ['FigJam','www.figma.com/figjam/']],
    ['Notion', 'www.notion.com', '协作', '笔记与项目协同', ['模板','www.notion.com/templates'], ['帮助','www.notion.com/help']],
    ['Stack Overflow', 'stackoverflow.com', '开发', '开发者问答', ['问题','stackoverflow.com/questions'], ['标签','stackoverflow.com/tags']],
    ['npm', 'www.npmjs.com', '开发', 'JavaScript 包管理', ['文档','docs.npmjs.com/']],
    ['语雀', 'www.yuque.com', '协作', '文档与知识库'],
    ['Dribbble', 'dribbble.com', '设计', '设计灵感与作品'],
    ['Vue.js', 'cn.vuejs.org', '开发', '渐进式前端框架', ['指南','cn.vuejs.org/guide/introduction.html'], ['API','cn.vuejs.org/api/']],
    ['Node.js', 'nodejs.org/zh-cn', '开发', 'JavaScript 运行环境', ['文档','nodejs.org/api/'], ['下载','nodejs.org/zh-cn/download']],
    ['Lucide', 'lucide.dev', '设计', '开源图标库', ['图标','lucide.dev/icons/']],
    ['Vite', 'cn.vite.dev', '开发', '前端构建工具', ['指南','cn.vite.dev/guide/']]
  ].map(([name,url,group,description,...pages], i) => ({
    id: 'site-' + i, name, url, group, description,
    children: pages.map(([name,url], j) => ({ id: 'page-' + i + '-' + j, name, url }))
  }))
  return { version: 1, sites, favorites: ['site-0','site-1','site-2','site-3','site-6'] }
}

export function createPortal(store, openExternal) {
  function read() {
    const saved = store.get('websitePortal')
    return normalizePortal(saved === undefined ? examples() : saved)
  }
  function save(input) {
    const next = normalizePortal(input)
    store.set('websitePortal', next)
    return next
  }
  async function open(id) {
    const link = listLinks(read()).find(item => item.id === id)
    if (!link) throw new Error('未找到已保存的网址')
    await openExternal(link.url)
    return { success: true }
  }
  return { read, save, open }
}
