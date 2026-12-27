import { createPortalStorage } from './portalStorage.js'
import { httpsURL } from './workbenchPolicy.js'
import { listLinks } from '../src/shared/portal.js'

const searchEngines = new Map([
  ['google', 'https://www.google.com/search'],
  ['bing', 'https://www.bing.com/search']
])

// 示例仅使用公开网址。首次保存后，以用户自己的目录（包括空目录）为准。
function examples() {
  const sites = [
    ['baidu', '百度', 'www.baidu.com', '搜索', '网页搜索', ['热搜', 'top.baidu.com'], ['百科', 'baike.baidu.com'], ['地图', 'map.baidu.com']],
    ['bing', '必应', 'www.bing.com', '搜索', 'Bing 网页搜索', ['图片', 'www.bing.com/images'], ['翻译', 'www.bing.com/translator']],
    ['sogou', '搜狗', 'www.sogou.com', '搜索', '网页与微信搜索', ['微信', 'weixin.sogou.com'], ['图片', 'pic.sogou.com']],
    ['so', '360 搜索', 'www.so.com', '搜索', '网页搜索', ['图片', 'image.so.com']],
    ['bilibili', '哔哩哔哩', 'www.bilibili.com', '视频', 'Bilibili 视频与直播', ['热门', 'www.bilibili.com/v/popular/all'], ['直播', 'live.bilibili.com']],
    ['tencent-video', '腾讯视频', 'v.qq.com', '视频', '电影与电视剧', ['电影', 'v.qq.com/channel/movie'], ['电视剧', 'v.qq.com/channel/tv']],
    ['iqiyi', '爱奇艺', 'www.iqiyi.com', '视频', '影视与综艺', ['电影', 'www.iqiyi.com/dianying/'], ['综艺', 'www.iqiyi.com/zongyi/']],
    ['youtube', 'YouTube', 'www.youtube.com', '视频', '视频与音乐', ['音乐', 'music.youtube.com'], ['短视频', 'www.youtube.com/shorts']],
    ['xinhua', '新华网', 'www.news.cn', '新闻', '国内与国际新闻', ['国际', 'www.news.cn/world/'], ['科技', 'www.news.cn/tech/']],
    ['sina', '新浪新闻', 'news.sina.com.cn', '新闻', '时事新闻', ['财经', 'finance.sina.com.cn'], ['体育', 'sports.sina.com.cn']],
    ['cctv', '央视新闻', 'news.cctv.com', '新闻', '新闻与时事报道'],
    ['thepaper', '澎湃新闻', 'www.thepaper.cn', '新闻', '新闻与评论'],
    ['zhihu', '知乎', 'www.zhihu.com', '社区', '问答与讨论', ['发现', 'www.zhihu.com/explore'], ['专栏', 'zhuanlan.zhihu.com']],
    ['douban', '豆瓣', 'www.douban.com', '社区', '书影音', ['读书', 'book.douban.com'], ['电影', 'movie.douban.com'], ['音乐', 'music.douban.com']],
    ['wikipedia', '维基百科', 'zh.wikipedia.org', '社区', 'Wikipedia 在线百科'],
    ['github', 'GitHub', 'github.com', '开发', '代码仓库与协作', ['趋势', 'github.com/trending'], ['主题', 'github.com/topics'], ['探索', 'github.com/explore']],
    ['mdn', 'MDN', 'developer.mozilla.org/zh-CN/', '开发', 'Web 技术参考', ['JavaScript', 'developer.mozilla.org/zh-CN/docs/Web/JavaScript'], ['CSS', 'developer.mozilla.org/zh-CN/docs/Web/CSS']],
    ['python', 'Python', 'www.python.org', '开发', 'Python 编程语言', ['中文文档', 'docs.python.org/zh-cn/3/'], ['下载', 'www.python.org/downloads/']],
    ['typescript', 'TypeScript', 'www.typescriptlang.org', '开发', 'TypeScript 类型系统', ['文档', 'www.typescriptlang.org/docs/'], ['在线运行', 'www.typescriptlang.org/play']],
    ['vue', 'Vue.js', 'cn.vuejs.org', '开发', '渐进式前端框架', ['指南', 'cn.vuejs.org/guide/introduction.html'], ['API', 'cn.vuejs.org/api/']],
    ['node', 'Node.js', 'nodejs.org/zh-cn', '开发', 'JavaScript 运行环境', ['文档', 'nodejs.org/api/'], ['下载', 'nodejs.org/zh-cn/download']],
    ['vite', 'Vite', 'cn.vite.dev', '开发', '前端构建工具', ['指南', 'cn.vite.dev/guide/']],
    ['figma', 'Figma', 'figma.com', '设计协作', '界面设计与原型', ['模板', 'www.figma.com/templates/'], ['FigJam', 'www.figma.com/figjam/']],
    ['notion', 'Notion', 'www.notion.com', '设计协作', '笔记与项目协同', ['模板', 'www.notion.com/templates'], ['帮助', 'www.notion.com/help']],
    ['dribbble', 'Dribbble', 'dribbble.com', '设计协作', '设计灵感与作品'],
    ['lucide', 'Lucide', 'lucide.dev', '设计协作', '开源图标库', ['图标', 'lucide.dev/icons/']]
  ].map(([id, name, url, group, description, ...pages]) => ({
    id, name, url, group, description,
    children: pages.map(([name, url], index) => ({ id: id + '-' + index, name, url }))
  }))
  return { version: 1, sites, favorites: ['baidu', 'bing', 'bilibili', 'xinhua', 'zhihu', 'github'] }
}

export function createPortal(store, openExternal, userData) {
  const storage = createPortalStorage(store, userData, examples)
  async function open(id) {
    const link = listLinks(await storage.current()).find(item => item.id === id)
    if (!link) throw new Error('未找到已保存的网址')
    await openExternal(link.url)
    return { success: true }
  }
  async function search(engine, keyword) {
    const endpoint = searchEngines.get(engine)
    const text = typeof keyword === 'string' ? keyword.trim() : ''
    if (!endpoint || !text) throw new Error('无效的网页搜索')
    const tooLong = { success: false, error: '搜索内容过长，请缩短后重试' }
    if (text.length > 8192) return tooLong
    const url = new URL(endpoint)
    url.searchParams.set('q', text)
    const target = httpsURL(url.href)
    if (!target) return tooLong
    try {
      await openExternal(target)
      return { success: true }
    } catch {
      // 浏览器的原始错误可能含完整查询地址，不透传给 IPC 或日志。
      return { success: false, error: '无法打开搜索页，请检查默认浏览器后重试' }
    }
  }
  return { ...storage, open, search }
}
