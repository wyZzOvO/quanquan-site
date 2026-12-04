#!/usr/bin/env node
/**
 * 由 App 图标（src/assets/brand/app-icon-source.png，统一的 1024px 蜂蜜杏黄掌机母图）生成：
 *   public/favicon.ico（16 / 32 / 48）、public/apple-touch-icon.png（180）、public/icon-192.png、public/icon-512.png
 *   src/assets/brand/mark.png：透明底的彩色掌机（导航与首页用）
 * 用法：node scripts/make-icons.mjs
 */
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import sharp from 'sharp'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = path.join(ROOT, 'src/assets/brand/app-icon-source.png')
const PUBLIC = path.join(ROOT, 'public')
async function fullBleed() {
  return sharp(SOURCE).flatten({ background: '#ffffff' }).png().toBuffer()
}

async function png(buffer, size) {
  return sharp(buffer).resize(size, size, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer()
}

/** ICO 容器里直接放 PNG（Vista 起所有浏览器都支持） */
function ico(images) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  const dir = Buffer.alloc(16 * images.length)
  let offset = 6 + dir.length
  images.forEach(({ size, data }, i) => {
    const o = i * 16
    dir.writeUInt8(size >= 256 ? 0 : size, o)
    dir.writeUInt8(size >= 256 ? 0 : size, o + 1)
    dir.writeUInt8(0, o + 2)
    dir.writeUInt8(0, o + 3)
    dir.writeUInt16LE(1, o + 4)
    dir.writeUInt16LE(32, o + 6)
    dir.writeUInt32LE(data.length, o + 8)
    dir.writeUInt32LE(offset, o + 12)
    offset += data.length
  })
  return Buffer.concat([header, dir, ...images.map((i) => i.data)])
}

async function main() {
  const base = await fullBleed()
  await writeFile(path.join(PUBLIC, 'apple-touch-icon.png'), await png(base, 180))
  await writeFile(path.join(PUBLIC, 'icon-192.png'), await png(base, 192))
  await writeFile(path.join(PUBLIC, 'icon-512.png'), await png(base, 512))
  const sizes = [16, 32, 48]
  const images = await Promise.all(sizes.map(async (size) => ({ size, data: await png(base, size) })))
  await writeFile(path.join(PUBLIC, 'favicon.ico'), ico(images))

  // 暖奶油纸面的蓝色分量高于杏黄机身、焦糖轮廓和金色像素。
  // 保留原始 RGB，仅改变透明度，使导航和分享图可使用自己的背景色。
  const { data: rgba, info: { width, height } } = await sharp(base)
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i + 3] = Math.max(0, Math.min(255, (224 - rgba[i + 2]) * 12))
  }
  const mark = await sharp(rgba, { raw: { width, height, channels: 4 } })
    .png()
    .toBuffer()
  await sharp(mark).resize(192, 192).png({ compressionLevel: 9 }).toFile(path.join(ROOT, 'src/assets/brand/mark.png'))
  console.log('已生成 favicon.ico、apple-touch-icon.png、icon-192.png、icon-512.png')
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
