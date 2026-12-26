import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import sharp from 'sharp'
import { inspectText } from '../scripts/check-privacy.mjs'
import { PROJECT_URL, LATEST_RELEASE_URL } from '../src/shared/projectLinks.js'

const manifest = JSON.parse(readFileSync('package.json', 'utf8'))

it('应用内容只从编译输出分发，保留项目入口和非个人维护信息', () => {
  expect(manifest.author).toBe('OneApp Contributors')
  expect(manifest.build.linux.maintainer).toMatch(/@users\.noreply\.github\.com>$/)
  expect(manifest.build.files.filter(pattern => !pattern.startsWith('!'))).toEqual(['out/**/*'])
  expect(new URL(PROJECT_URL).hostname).toBe('github.com')
  expect(LATEST_RELEASE_URL).toBe('https://api.github.com/repos' + new URL(PROJECT_URL).pathname + '/releases/latest')
  expect(inspectText(JSON.stringify(manifest))).toEqual([])
})

it('检测结果只含位置和类别，保留公开示例及图片名', () => {
  const samples = [
    ['mailbox', 'private.invalid'].join('@'),
    ['/', 'Users/', 'example/', 'file'].join(''),
    ['https://', 'host', '.internal'].join(''),
    'ghp_' + 'x'.repeat(32),
    ['api_key', 'abcdefghijklmnop'].join('='),
    ['https://user:', 'pass@', 'site.test'].join('')
  ]
  const issues = inspectText(samples.join('\n'))
  expect(issues.map(item => item.line)).toEqual(expect.arrayContaining([1, 2, 3, 4, 5, 6]))
  for (const item of issues) expect(Object.keys(item).sort()).toEqual(['category', 'line'])
  for (const sample of samples) expect(JSON.stringify(issues)).not.toContain(sample)
  expect(inspectText('name@example.org background@2x.png')).toEqual([])
})

it('主进程与共享逻辑不依赖 Vue 组件或渲染进程模块', () => {
  for (const dir of ['electron', 'electron/agentWorkshop', 'src/shared']) {
    for (const file of readdirSync(dir).filter(name => name.endsWith('.js'))) {
      const code = readFileSync(join(dir,file), 'utf8')
      expect(code, file).not.toMatch(/from\s+['"](?:vue['"]|[^'"]*\/renderer\/)/)
    }
  }
})

it('品牌图标保留透明度，原生资源包含大小图标', async () => {
  for (const [name, size] of [['brand', 96], ['icon', 1024]]) {
    expect(await sharp('electron/assets/' + name + '.png').metadata()).toMatchObject({ width: size, height: size, hasAlpha: true })
  }
  const ico = readFileSync('electron/assets/icon.ico')
  expect(ico.readUInt16LE(2)).toBe(1)
  const sizes = []
  for (let i = 0; i < ico.readUInt16LE(4); i++) {
    const entry = 6 + i * 16
    const width = ico[entry] || 256
    const offset = ico.readUInt32LE(entry + 12)
    const image = ico.subarray(offset, offset + ico.readUInt32LE(entry + 8))
    expect(await sharp(image).metadata()).toMatchObject({ width, height: width, hasAlpha: true })
    sizes.push(width)
  }
  expect(sizes).toEqual(expect.arrayContaining([16, 32, 48, 256]))
  const icns = readFileSync('electron/assets/icon.icns')
  expect(icns.toString('ascii', 0, 4)).toBe('icns')
  expect(icns.readUInt32BE(4)).toBe(icns.length)
})
