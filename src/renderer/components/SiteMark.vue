<template>
  <span class="site-mark" :style="{ '--tint': tone }" aria-hidden="true">
    <component v-if="icon" :is="icon" :size="21" />
    <template v-else>{{ initials }}</template>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import {
  Github, Figma, Dribbble, NotebookPen, Braces, BookOpen, FileType, Terminal, CodeXml, PenTool, Boxes, Zap,
  PawPrint, Search, Globe, SearchCheck, TvMinimal, Play, Clapperboard, Youtube, Newspaper, Radio,
  FileText, LibraryBig, MessageCircle, Podcast
} from 'lucide-vue-next'

const props = defineProps({ link: { type: Object, required: true } })
const marks = new Map([
  ['baidu.com', PawPrint], ['bing.com', Search], ['sogou.com', SearchCheck], ['so.com', Globe],
  ['bilibili.com', TvMinimal], ['v.qq.com', Play], ['iqiyi.com', Clapperboard], ['youtube.com', Youtube],
  ['news.cn', Newspaper], ['news.sina.com.cn', Radio], ['news.cctv.com', Podcast], ['thepaper.cn', FileText],
  ['zhihu.com', MessageCircle], ['douban.com', LibraryBig], ['zh.wikipedia.org', BookOpen],
  ['github.com', Github], ['developer.mozilla.org', Braces], ['figma.com', Figma],
  ['notion.com', NotebookPen], ['python.org', Terminal], ['typescriptlang.org', FileType],
  ['dribbble.com', Dribbble], ['cn.vuejs.org', CodeXml],
  ['nodejs.org', Boxes], ['lucide.dev', PenTool], ['cn.vite.dev', Zap]
])
const icon = computed(() => marks.get(new URL(props.link.url).hostname.replace(/^www\./, '')))
const initials = computed(() => props.link.name.match(/^[A-Za-z0-9]{2}/)?.[0].toUpperCase() || Array.from(props.link.name)[0])
const tone = computed(() => {
  const hues = [253, 154, 334, 213, 28, 351, 174, 315, 162, 107, 3, 265]
  const hash = Array.from(props.link.id).reduce((v, c) => (v * 31 + c.codePointAt(0)) >>> 0, 0)
  return hues[hash % hues.length]
})
</script>

<style scoped>
.site-mark {
  width: 38px; height: 38px; display: inline-grid; place-items: center; flex: none;
  border-radius: 11px; font: 700 15px var(--font-ui); letter-spacing: -.5px;
  color: hsl(var(--tint) 92% 78%);
  background: linear-gradient(145deg, hsl(var(--tint) 85% 64% / .22), hsl(var(--tint) 80% 62% / .08));
  box-shadow: inset 0 0 0 1px hsl(var(--tint) 88% 80% / .12);
}
:root[data-theme="light"] .site-mark { color: hsl(var(--tint) 72% 36%); }
</style>
