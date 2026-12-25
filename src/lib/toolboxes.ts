/**
 * 官网统一游戏工具箱清单：
 * 首页、功能页、游戏总览、游戏专题页与 llms.txt 共用同一份真实能力口径。
 * 已上线 6 款专属游戏工具台 + 3 项通用搭子工坊；怪物猎人狩猎工具箱明确标注为「下一步筹备中」，不冒充已开放。
 */
export interface GameToolboxSpec {
  code: string
  /** 对应官网游戏专题 slug（没有独立专题页的游戏为 null） */
  gameSlug: string | null
  gameName: string
  toolName: string
  badge: string
  tagline: string
  summary: string
  features: readonly string[]
  /** 网页版免安装直达路径（相对 /web/ 根路径，不带前导斜杠） */
  webSubpath: string
  accent: 'mint' | 'amber' | 'crimson' | 'gold' | 'cobalt' | 'emerald'
}

export interface UniversalToolSpec {
  id: string
  title: string
  badge: string
  desc: string
  webSubpath: string
}

export interface UpcomingToolboxSpec {
  gameSlug: string
  gameName: string
  toolName: string
  statusLabel: string
  headline: string
  summary: string
  plannedHighlights: readonly string[]
}

export const GAME_TOOLBOXES: readonly GameToolboxSpec[] = [
  {
    code: 'delta_force',
    gameSlug: 'delta-force',
    gameName: '三角洲行动',
    toolName: '打洲工具箱',
    badge: '密码 & 摸金',
    tagline: '进图 3 秒抄作业，撤离狂算哈夫币',
    summary: '今日 6 图密码自动同步还能存海报发群，特勤排产、卡战备、改枪码与摸金大红墙全套配齐。',
    features: [
      '今日 6 图密码 & 海报',
      '1600px 高清点位图',
      '特勤赚钱 & 收菜提醒',
      '卡战备 & 35+ 改枪码',
      '摸金账本 & 大红墙',
      '房卡回本 & GTI 通行证',
    ],
    webSubpath: 'tools/delta',
    accent: 'mint',
  },
  {
    code: 'stardew_valley',
    gameSlug: 'stardew-valley',
    gameName: '星露谷物语',
    toolName: '1.6 种田助手',
    badge: '读档 & 荣誉墙',
    tagline: '把鹈鹕镇装进口袋，130 金核桃与完美度一目了然',
    summary: '支持 Steam 云存档直读 + GOG / 电脑 / 手游本地存档同步，定位 130 金核桃、预测绿雨、查 5 大 Mod 图鉴与 8 人联机分工。',
    features: [
      'Steam 云直读 & 本地同步',
      '130 金核桃定位 & 绿雨',
      '12 项完美度荣誉墙',
      'SVE / RSV / 丰饶 5 包图鉴',
      '献祭查漏 & 村民送礼',
      '8 人联机农场快照分工',
    ],
    webSubpath: 'tools/stardew',
    accent: 'amber',
  },
  {
    code: 'valorant',
    gameSlug: 'valorant',
    gameName: '无畏契约',
    toolName: '打瓦工具箱',
    badge: '战术 & 夜市',
    tagline: '副屏画战术、调准星、蹲夜市一站齐活',
    summary: '分图战术板草稿与全图报点随时翻，选人补位、职业准星、伤害护甲经济与皮肤心愿单全搞定。',
    features: [
      '分图战术板草稿',
      '全图报点 & 技能检索',
      '选人补位 & 五排随机',
      '准星工坊 & 灵敏度换算',
      '夜市心愿单 & 充值试算',
      '伤害对比 & 每日热身',
    ],
    webSubpath: 'tools/valorant',
    accent: 'crimson',
  },
  {
    code: 'golden_spatula',
    gameSlug: null,
    gameName: '金铲铲之战',
    toolName: '开铲小抄',
    badge: '阵容 & 算率',
    tagline: '这把 D 不 D、散件合啥，一秒给你准话',
    summary: '20 套热门上分阵容随手查，背包散件直接试合，算清 D 牌出货率与升本经济，新手也有站位学堂。',
    features: [
      '20 套热门上分阵容',
      '装备合成 & 特殊装图鉴',
      '背包散件试合模拟',
      'D 牌算率 & 升本经济',
      '新手站位学堂',
      '解锁图鉴 & 复盘小抄',
    ],
    webSubpath: 'tools/spatula',
    accent: 'gold',
  },
  {
    code: 'peacekeeper_elite',
    gameSlug: null,
    gameName: '和平精英',
    toolName: '备战工具箱',
    badge: '码库 & 地铁',
    tagline: '灵敏度码不怕丢，地铁摸金明明白白',
    summary: '今日打不打进度先试算，多指灵敏度、键位与配件码带历史版本回溯，还有地铁逃生盈亏快记账本。',
    features: [
      '今日打不打进度试算',
      '灵敏度 / 键位 / 配件码',
      '方案历史版本回溯',
      '地铁逃生盈亏账本',
      '微信 / QQ 双区 ID 预存',
      '手机与网页云端同步',
    ],
    webSubpath: 'tools/peacekeeper',
    accent: 'cobalt',
  },
  {
    code: 'terraria',
    gameSlug: 'terraria',
    gameName: '泰拉瑞亚',
    toolName: '冒险手册',
    badge: '原版 · 灾厄',
    tagline: '原版灾厄一键切，开荒合装不迷路',
    summary: '支持原版与灾厄（Calamity）双模式、读取 Steam 云存档角色与世界，查 Boss 路线、职业配装与合成树备料。',
    features: [
      '原版 & 灾厄双模式',
      'Steam 云存档角色世界',
      'Boss 推进路线图',
      '四职业阶段配装',
      '完整中英 & 灾厄图鉴',
      '合成树拆料 & 背包清单',
    ],
    webSubpath: 'tools/terraria',
    accent: 'emerald',
  },
] as const

export const UNIVERSAL_TOOLS: readonly UniversalToolSpec[] = [
  {
    id: 'quiz',
    title: '30 秒搭子人格鉴定',
    badge: '免登录速测',
    desc: '测出你的开黑人格标签，一键生成 3:4 掌机卡带风报告卡发群晒同频。',
    webSubpath: 'quiz',
  },
  {
    id: 'understanding',
    title: '趣味问答 · 6 维开黑雷达',
    badge: '灵魂画像',
    desc: '本游名场面与灵魂小拷问，边答边点亮你的 6 维开黑雷达图。',
    webSubpath: 'understanding',
  },
  {
    id: 'card',
    title: '找搭子长图 & 通行证制图',
    badge: '一键出图',
    desc: '固排档案卡、三套画风 GTI 干员通行证、星露谷开荒契约图一键导出。',
    webSubpath: 'tools/card',
  },
] as const

export const UPCOMING_MH_TOOLBOX: UpcomingToolboxSpec = {
  gameSlug: 'monster-hunter',
  gameName: '怪物猎人（荒野 / 世界 / 崛起）',
  toolName: '怪物猎人狩猎工具箱',
  statusLabel: '下一站 · 筹备中',
  headline: '猎人们别急，专属狩猎工具箱正在打铁！',
  summary:
    '继 6 大热门游戏工具箱之后，半拍下一步将把同样顺手的随身工具带给猎人们——瞄准高频狩猎查阅、配装素材追踪与副屏狩猎笔记。现在就能先按作品找猎友组固团，工具箱上线第一时间开用！',
  plannedHighlights: ['荒野 / 世界 / 崛起全覆盖', '高频狩猎速查与记录', '手机 & 电脑副屏互通'],
}

export const TOOLBOX_BY_CODE: ReadonlyMap<string, GameToolboxSpec> = new Map(
  GAME_TOOLBOXES.map((item) => [item.code, item]),
)

export const TOOLBOX_BY_SLUG: ReadonlyMap<string, GameToolboxSpec> = new Map(
  GAME_TOOLBOXES.filter((item): item is GameToolboxSpec & { gameSlug: string } => item.gameSlug !== null).map(
    (item) => [item.gameSlug, item],
  ),
)
