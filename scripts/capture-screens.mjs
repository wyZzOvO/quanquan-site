#!/usr/bin/env node
/**
 * 用网页版的本地演示模式（假后端、演示数据）截取 1.6.0 产品界面，生成 src/assets/screens/*.png。
 * 截图只含演示账号与演示数据（需求文档 5.2、3.3），页面上统一标注"界面示意"。
 *
 * 用法：
 *   1. 在 ~/quanquan-web 启动演示模式：npm run dev -- --mode mock --strictPort（默认 http://localhost:5180）
 *   2. node scripts/capture-screens.mjs
 * 可选环境变量：WEB_MOCK_URL（默认 http://localhost:5180）、CHROME_PATH（默认本机 Google Chrome）
 *
 * 截图前会隐藏几类内容：演示数据里的"在等 N 人"等人数统计（避免被误解为真实在线人数）、
 * 未对外开放的 AI 浮窗入口、以及本地 mock 模式下缺少对应接口时的提示条。
 * 截完后用 sharp 压缩，并把尺寸写到终端，便于更新 assets.yaml。
 */
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import puppeteer from 'puppeteer-core'
import sharp from 'sharp'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'src/assets/screens')
const BASE = (process.env.WEB_MOCK_URL || 'http://localhost:5180').replace(/\/+$/, '')
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/** 统一隐藏：人数统计、未开放 AI 入口、本地 mock 接口缺失提示 */
const COMMON_HIDE_TEXT = [
  /在等\s*\d+\s*人/,
  /与你兼容的在等/,
  /本地假数据没有这个接口/,
  /未登录，部分数据可能未更新/,
  /当前正在浏览《怪物猎人：荒野》/,
]
const COMMON_CSS = `
  a[href$="/ai"], a[href*="/ai?"], .sd-ai-fab, .assistant-fab, [aria-label*="AI"], [title*="AI"], .toast-wrap, .toast-stack, [role="status"], [role="alert"] { display: none !important; }
  * { caret-color: transparent !important; }
  ::-webkit-scrollbar { display: none; }
`

/** @type {{ name: string, url: string, css?: string, hideText?: RegExp[], hideBlock?: boolean, wait?: string, guest?: boolean }[]} */
const SHOTS = [
  {
    name: 'tools-hub',
    url: '/web/tools?game=delta_force&view=all',
    css: '.unsupported-tip { display: none !important; }',
    wait: '.tools-hub-page',
  },
  {
    name: 'tools-stardew',
    url: '/web/tools/stardew',
    css: 'button.sd-assistant-fab, .sd-fab, .ai-fab, [class*="assistant-fab"], [class*="ai-entry"] { display: none !important; }',
    wait: '.sd-page, main',
  },
  {
    name: 'tools-valorant',
    url: '/web/tools/valorant',
    css: '.vt-alert, .vt-warn, .vt-error, .vt-notice { display: none !important; }',
    hideText: [/本地假数据没有这个接口/, /未登录，部分数据可能未更新/],
    hideBlock: true,
    wait: '.vt-page',
  },
  {
    name: 'tools-spatula',
    url: '/web/tools/spatula',
    wait: 'main, .gs-page',
  },
  {
    name: 'tools-terraria',
    url: '/web/tools/terraria',
    wait: 'main, .tr-page',
  },
  {
    name: 'tools-peacekeeper',
    url: '/web/tools/peacekeeper',
    wait: 'main, .pk-page',
  },
  {
    name: 'buddy-quiz',
    url: '/web/quiz',
    wait: 'main',
  },
  {
    name: 'team-list',
    url: '/web/tonight',
    css: '.page > .notice, .page > .squads, .page > .mine, .active-banner, .live-card, .todo-card { display: none !important; }',
    hideText: [/找到能一起玩的人了/, /同行小队在等朋友接受/, /有 1 个约玩等你回复/, /场开黑待评价/],
    hideBlock: true,
    wait: '.page',
  },
  {
    name: 'party-detail',
    url: '/web/parties/101',
    hideText: [/开局前核对/],
    hideBlock: true,
    wait: '.page',
  },
  {
    name: 'find',
    url: '/web/find?game=mhwilds',
    wait: '.page',
  },
  {
    name: 'campaigns-stardew',
    url: '/web/campaigns?game=stardew_valley',
    wait: '.page',
  },
  {
    name: 'campaigns-terraria',
    url: '/web/campaigns?game=terraria',
    wait: '.page',
  },
  {
    name: 'game-card',
    url: '/web/me/games/1',
    wait: '.page',
  },
  {
    name: 'campaign-new-terraria',
    url: '/web/campaigns/new?game=terraria',
    wait: '.page',
  },
  {
    name: 'squads',
    url: '/web/squads',
    wait: '.page',
  },
]

async function login(page) {
  await page.goto(`${BASE}/web/login`, { waitUntil: 'networkidle0' })
  const phone = await page.waitForSelector('input[placeholder*="手机号"]')
  await phone.type('13800000000')
  const cb = await page.$('input[type="checkbox"]')
  if (cb) await cb.click()
  await clickByText(page, 'button', /获取验证码/)
  const code = await page.waitForSelector('input[placeholder*="验证码"]')
  await code.type('123456')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => !location.pathname.endsWith('/login'), { timeout: 15000 })
  await new Promise((r) => setTimeout(r, 500))
}

async function clickByText(page, selector, pattern) {
  const handles = await page.$$(selector)
  for (const h of handles) {
    const text = await h.evaluate((el) => el.textContent ?? '')
    if (pattern.test(text)) {
      await h.click()
      return
    }
  }
  throw new Error(`找不到按钮：${pattern}`)
}

/**
 * 按文字隐藏：block = true 时隐藏所在的整块（.card / section / panel / box），否则只隐藏文字所在的那一行。
 */
async function hideByText(page, patterns, block) {
  await page.evaluate(
    (sources, wholeBlock) => {
      const regs = sources.map((s) => new RegExp(s))
      const candidates = document.querySelectorAll('section, .card, .notice, .panel, aside, p, div, li, h2, h3')
      for (const el of candidates) {
        const own = [...el.childNodes]
          .filter((n) => n.nodeType === Node.TEXT_NODE || (n instanceof HTMLElement && /^(H\d|SPAN|STRONG|B|EM|I|P)$/.test(n.tagName)))
          .map((n) => n.textContent ?? '')
          .join('')
        if (regs.some((r) => r.test(own))) {
          const target = wholeBlock ? (el.closest('.card, section, .notice, .panel, aside, [class*="banner"], [class*="warn"], [class*="err"]') ?? el) : el
          target.style.setProperty('display', 'none', 'important')
        }
      }
      // 顺手隐藏页面右下角带 "AI" 字样的浮动精灵按钮（官网 capabilities.findAssistant = false）
      for (const btn of document.querySelectorAll('button, a')) {
        const txt = (btn.textContent ?? '').trim()
        const style = getComputedStyle(btn)
        if ((txt === 'AI' || /AI\s*助手/.test(txt)) && (style.position === 'fixed' || style.position === 'sticky')) {
          btn.style.setProperty('display', 'none', 'important')
        }
      }
    },
    patterns.map((p) => p.source),
    block,
  )
}

async function launchBrowser() {
  return puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    // 宽 430（6.7 英寸 iPhone 的逻辑宽度），高 878 = 932 减去 54 的状态栏
    defaultViewport: { width: 430, height: 878, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
    args: ['--hide-scrollbars', '--lang=zh-CN', '--disable-dev-shm-usage'],
  })
}

async function captureBatch(batch) {
  const browser = await launchBrowser()
  try {
    const authPage = await browser.newPage()
    await authPage.emulateMediaFeatures([
      { name: 'prefers-color-scheme', value: 'light' },
      { name: 'prefers-reduced-motion', value: 'reduce' },
    ])
    await login(authPage)

    for (const shot of batch) {
      const page = await browser.newPage()
      try {
        await page.emulateMediaFeatures([
          { name: 'prefers-color-scheme', value: 'light' },
          { name: 'prefers-reduced-motion', value: 'reduce' },
        ])
        await page.goto(`${BASE}${shot.url}`, { waitUntil: 'load', timeout: 20000 }).catch(() => {})
        await new Promise((r) => setTimeout(r, 1100))
        if (shot.wait) {
          await page.waitForSelector(shot.wait, { timeout: 10000 }).catch(() => {})
        }
        await page.evaluate(async () => {
          await document.fonts.ready
        })
        const bg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim().toLowerCase())
        assert.ok(bg && bg !== '#fcfaf8', `${shot.name}：期望使用新版 1.6.0 掌机卡带浅色主题，收到 --bg=${bg}`)
        await new Promise((r) => setTimeout(r, 500))
        await page.addStyleTag({ content: COMMON_CSS + (shot.css ?? '') })
        await hideByText(page, COMMON_HIDE_TEXT, false)
        if (shot.hideText) {
          await hideByText(page, shot.hideText, shot.hideBlock ?? true)
        }
        // 特殊清理：星露谷右下角悬浮 AI 祝尼魔按钮 & 本地 mock 离线状态小字
        if (shot.name === 'tools-stardew') {
          await page.evaluate(() => {
            for (const el of document.querySelectorAll('button, div, span, p')) {
              const st = getComputedStyle(el)
              if (st.position === 'fixed' && (el.innerHTML.includes('AI') || el.getAttribute('aria-label')?.includes('助手'))) {
                el.style.setProperty('display', 'none', 'important')
              }
              const txt = (el.textContent ?? '').trim()
              if (/^暂时离线/.test(txt) && el.children.length <= 2) {
                el.style.setProperty('display', 'none', 'important')
              }
            }
          })
        }
        await page.evaluate(() => window.scrollTo(0, 0))
        await new Promise((r) => setTimeout(r, 350))
        const raw = await page.screenshot({ type: 'png' })
        const file = path.join(OUT, `${shot.name}.png`)
        const info = await sharp(raw).png({ compressionLevel: 9, adaptiveFiltering: true }).toFile(file)
        console.log(`${shot.name}.png  ${info.width}×${info.height}  ${(info.size / 1024).toFixed(0)} KB`)
      } finally {
        await page.close().catch(() => {})
      }
    }
  } finally {
    await browser.close().catch(() => {})
  }
}

async function main() {
  await mkdir(OUT, { recursive: true })
  const only = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.trim()).filter(Boolean)) : null
  const list = only ? SHOTS.filter((s) => only.has(s.name)) : SHOTS
  // 每批 5 张重启一次 Chrome，避免 3x 高清截图累积内存导致断连
  for (let i = 0; i < list.length; i += 5) {
    await captureBatch(list.slice(i, i + 5))
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
