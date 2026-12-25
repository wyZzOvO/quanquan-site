/**
 * 静态页面的标题、描述、规范路径与实质更新日期（需求文档 15.1、16.1）。
 * 页面、站点地图、llms.txt 共用这份清单；改了页面内容要同步改 updatedAt（只在实质更新时改）。
 */
import type { SiteContent } from './loadContent.ts'
import type { GamePage } from './schema.ts'

export interface StaticPage {
  key: 'home' | 'features' | 'miniprogram' | 'games' | 'download' | 'about' | 'support'
  path: string
  /** 导航与面包屑里的名字 */
  name: string
  title: string
  description: string
  keywords: string[]
  ogImage: string
  ogImageAlt: string
  updatedAt: string
}

export function staticPages(content: SiteContent): Record<StaticPage['key'], StaticPage> {
  const { company } = content
  return {
    home: {
      key: 'home',
      path: '/',
      name: '半拍',
      title: '半拍官网 - 趁手的游戏工具箱与合拍开黑搭子',
      description:
        '半拍集 6 大热门游戏专属工具箱与 49 款游戏精准找搭子于一体，涵盖三角洲、星露谷、无畏契约、金铲铲、和平精英与泰拉瑞亚，怪物猎人工具箱筹备中，手机与电脑副屏互通。',
      keywords: [
        '半拍',
        '半拍网页版',
        '游戏工具箱',
        '游戏找搭子',
        '三角洲今日密码',
        '星露谷1.6种田助手',
        '无畏契约战术板',
        '金铲铲开铲小抄',
      ],
      ogImage: '/og/home.jpg',
      ogImageAlt: '半拍：工具趁手，搭子合拍，今晚直接开玩',
      updatedAt: '2026-12-24',
    },
    features: {
      key: 'features',
      path: '/features/',
      name: '功能',
      title: '半拍功能 - 6 大游戏工具箱、找搭子开黑与固定队',
      description:
        '免登录即用 6 大热门游戏工具箱（打洲、种田、打瓦、开铲、和平、泰拉，怪猎工具箱筹备中），外加 49 款游戏端服分池找搭子、搭子人格测试、跨端语音与固定队。',
      keywords: ['半拍功能', '游戏工具箱', '找搭子', '开黑语音', '搭子人格测试', '固定队'],
      ogImage: '/og/features.jpg',
      ogImageAlt: '半拍功能：6 大游戏工具箱、精准找搭子、跨端语音、固定队与长期档',
      updatedAt: '2026-12-24',
    },
    miniprogram: {
      key: 'miniprogram',
      path: '/features/miniprogram/',
      name: '半拍拍微信小程序',
      title: '半拍拍微信小程序 - 半拍官网',
      description:
        '微信里随手点开的「半拍拍」小程序，与半拍 App 和网页版同账号互通，随时翻游戏工具、看同游搭子、发邀约和协调今晚开黑时间。',
      keywords: ['半拍拍', '半拍微信小程序', '游戏工具箱', '游戏找搭子'],
      ogImage: '/og/home.jpg',
      ogImageAlt: '半拍品牌标识',
      updatedAt: '2026-12-24',
    },
    games: {
      key: 'games',
      path: '/games/',
      name: '游戏',
      title: '半拍支持游戏 - 49 款联机找搭子与 6 大专属工具箱',
      description:
        '覆盖 49 款热门联机游戏，一游一策严守端服分池。三角洲、星露谷、无畏契约、金铲铲、和平精英与泰拉瑞亚已配全套工具箱，怪物猎人工具箱筹备中。',
      keywords: ['游戏组队', '三角洲行动工具箱', '无畏契约开黑', '星露谷种田助手', '金铲铲小抄', '怪物猎人找猎友'],
      ogImage: '/og/games.jpg',
      ogImageAlt: '半拍支持的 49 款游戏与专属工具箱',
      updatedAt: '2026-12-24',
    },
    download: {
      key: 'download',
      path: '/download/',
      name: '下载',
      title: '半拍官方下载与电脑副屏网页版（iPhone / 安卓 / Web）',
      description:
        '获取半拍 iPhone（App Store）与 Android（应用宝及主流品牌商店）官方 App，或免安装直接打开电脑副屏网页版用 6 大游戏工具箱、找搭子与开麦，同账号互通。',
      keywords: ['半拍下载', '半拍官方下载', '半拍网页版', '游戏副屏工具箱', '半拍App'],
      ogImage: '/og/download.jpg',
      ogImageAlt: '半拍官方下载与电脑副屏网页版入口',
      updatedAt: '2026-12-24',
    },
    about: {
      key: 'about',
      path: '/about/',
      name: '关于半亩晴空',
      title: company.operator.effective
        ? `关于半亩晴空 - 半拍运营公司`
        : `关于半亩晴空 - ${company.legalName}`,
      description: `${company.legalName}（半亩晴空）打造并运营半拍，把热门游戏随身工具箱与同频找搭子开黑装在一起。了解公司信息、产品理念与联系方式。`,
      keywords: ['半亩晴空', company.legalName, '半拍'],
      ogImage: '/og/about.jpg',
      ogImageAlt: `关于半亩晴空：${company.legalName}`,
      updatedAt: '2026-12-24',
    },
    support: {
      key: 'support',
      path: '/support/',
      name: '支持',
      title: '半拍帮助与支持',
      description:
        '半拍常见问题：6 大游戏工具箱怎么用、怪物猎人工具箱进展、电脑副屏网页版、找搭子与固定队、语音权限、收费说明、投诉举报和账号注销。',
      keywords: ['半拍帮助', '游戏工具箱说明', '半拍客服', '半拍注销', '半拍举报'],
      ogImage: '/og/support.jpg',
      ogImageAlt: '半拍帮助与支持',
      updatedAt: '2026-12-24',
    },
  }
}

export function gamePath(game: GamePage): string {
  return `/games/${game.slug}/`
}

export function gameOgImage(game: GamePage): string {
  return `/og/game-${game.slug}.jpg`
}

export interface SitemapEntry {
  path: string
  lastmod: string
}

/** 站点地图只列正式、可收录、返回 200 的规范页面 */
export function sitemapEntries(content: SiteContent): SitemapEntry[] {
  const pages = Object.values(staticPages(content)).map((p) => ({ path: p.path, lastmod: p.updatedAt }))
  const games = content.publishedGames.map((g) => ({ path: gamePath(g), lastmod: g.updatedAt }))
  return [...pages, ...games]
}
