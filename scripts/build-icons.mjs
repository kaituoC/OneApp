// 仅刷新品牌素材时运行。生成物随仓库分发，启动和打包不依赖本脚本。
import { mkdtemp, mkdir, rm, writeFile, rename } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import sharp from 'sharp'

const assets = fileURLToPath(new URL('../electron/assets/', import.meta.url))
const source = sharp(join(assets, 'icon.png'))
const { width, height, hasAlpha } = await source.metadata()
if (width !== 1024 || height !== 1024 || !hasAlpha) throw new Error('图标源需为 1024 × 1024 透明 PNG')
const png = size => source.clone().resize(size, size).png({ compressionLevel: 9 }).toBuffer()

// ICO 的目录项为 16 字节。宽高字节为 0 表示 256，图像使用无损 PNG。
async function windowsIcon(sizes) {
  const images = await Promise.all(sizes.map(png))
  const header = Buffer.alloc(6 + 16 * sizes.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(sizes.length, 4)
  let offset = header.length
  for (const [i, image] of images.entries()) {
    const entry = 6 + 16 * i
    header[entry] = header[entry + 1] = sizes[i] % 256
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(image.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += image.length
  }
  return Buffer.concat([header, ...images])
}

if (process.platform !== 'darwin') throw new Error('请在 macOS 上使用 iconutil 更新平台图标')
const temp = await mkdtemp(join(assets, '.icons-'))
try {
  const iconset = join(temp, 'icon.iconset')
  await mkdir(iconset)
  for (const n of [16, 32, 128, 256, 512]) {
    const stem = join(iconset, 'icon_' + n + 'x' + n)
    await writeFile(stem + '.png', await png(n))
    await writeFile(stem + '@2x.png', await png(n * 2))
  }
  execFileSync('iconutil', ['-c', 'icns', iconset, '-o', join(temp, 'icon.icns')])
  await writeFile(join(temp, 'icon.ico'), await windowsIcon([16, 20, 24, 32, 40, 48, 64, 128, 256]))
  await writeFile(join(temp, 'brand.png'), await png(96))
  for (const name of ['icon.icns', 'icon.ico', 'brand.png']) {
    await rename(join(temp, name), join(assets, name))
  }
} finally {
  await rm(temp, { recursive: true })
}
