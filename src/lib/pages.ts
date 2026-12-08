/**
 * 静态页面的标题、描述、规范路径与实质更新日期（需求文档 15.1、16.1）。
 * 页面、站点地图、llms.txt 共用这份清单；改了页面内容要同步改 updatedAt（只在实质更新时改）。
 */
import type { SiteContent } from './loadContent.ts'
import type { GamePage } from './schema.ts'

export interface StaticPage {
  key: 'home' | 'features' | 'games' | 'download' | 'about' | 'support'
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
      title: '半拍官网 - 找到合拍的人，一起玩',
      description:
        '半拍是游戏组队与约玩应用，帮你找到时间和节奏合拍的搭子。找星露谷农友、泰拉瑞亚开荒搭子、怪猎队伍或双人通关伙伴，组队开麦，玩得合拍就约下一场。',
      keywords: ['半拍', '游戏搭子', '找队伍', '游戏约玩', '语音开黑'],
      ogImage: '/og/home.jpg',
      ogImageAlt: '半拍：找到合拍的人，一起玩',
      updatedAt: '2026-11-05',
    },
    features: {
      key: 'features',
      path: '/features/',
      name: '功能',
      title: '半拍功能 - 找搭子、组队开麦与继续约玩',
      description:
        '浏览队伍招募，用游戏名片介绍自己，确认平台、时间和进度后一起开麦。半拍提供玩伴记录、固定队、下一场约玩和长期农场、世界，让合拍的人下次继续一起玩。',
      keywords: ['半拍功能', '找搭子', '游戏组队', '队伍语音', '固定队'],
      ogImage: '/og/features.jpg',
      ogImageAlt: '半拍功能：找队组队、游戏搭子、语音开黑、继续约玩',
      updatedAt: '2026-11-05',
    },
    games: {
      key: 'games',
      path: '/games/',
      name: '游戏',
      title: '半拍游戏组队 - 找农友、开荒搭子、猎友与通关伙伴',
      description:
        '在半拍找星露谷物语、泰拉瑞亚、怪物猎人、双影奇境、三角洲行动、无畏契约、王者荣耀、心动小镇等 70 余款热门联机游戏搭子。按平台与区服精准分池，组队开麦更省心。',
      keywords: ['游戏组队', '星露谷找农友', '无畏契约开黑', '王者荣耀搭子', '心动小镇联机', '三角洲行动组队'],
      ogImage: '/og/games.jpg',
      ogImageAlt: '半拍支持的游戏场景',
      updatedAt: '2026-12-07',
    },
    download: {
      key: 'download',
      path: '/download/',
      name: '下载',
      title: '半拍官方下载与获取方式',
      description:
        '查看半拍 iPhone 与 Android 版的当前获取方式、版本和运营者信息，或直接进入网页版。只从这里列出的官方渠道获取半拍。',
      keywords: ['半拍下载', '半拍官方下载', '半拍网页版'],
      ogImage: '/og/download.jpg',
      ogImageAlt: '半拍官方下载与获取方式',
      updatedAt: '2026-12-07',
    },
    about: {
      key: 'about',
      path: '/about/',
      name: '关于半亩晴空',
      title: company.operator.effective
        ? `关于半亩晴空 - 半拍运营公司`
        : `关于半亩晴空 - ${company.legalName}`,
      description: `${company.legalName}（半亩晴空）运营游戏组队与约玩应用半拍，帮助玩家找到合拍的游戏搭子、组队开麦和持续约玩。了解公司信息、产品与联系方式。`,
      keywords: ['半亩晴空', company.legalName, '半拍'],
      ogImage: '/og/about.jpg',
      ogImageAlt: `关于半亩晴空：${company.legalName}`,
      updatedAt: '2026-11-05',
    },
    support: {
      key: 'support',
      path: '/support/',
      name: '支持',
      title: '半拍帮助与支持',
      description:
        '半拍常见问题：怎样找搭子和队伍、游戏开放平台、下载与网页版、固定队与长期档、语音权限、收费、投诉举报和账号注销。',
      keywords: ['半拍帮助', '半拍客服', '半拍注销', '半拍举报'],
      ogImage: '/og/support.jpg',
      ogImageAlt: '半拍帮助与支持',
      updatedAt: '2026-11-07',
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
