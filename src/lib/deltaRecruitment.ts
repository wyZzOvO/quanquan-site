import { availabilityAt, type Availability } from './optionAvailability.ts'
import type { PublicData } from './publicData.ts'
import { boardStatus, type ScheduleBoard } from './publicSchedule.ts'

type Option = { code: string; label: string; enabled: boolean; attributes?: Availability & { unsure?: boolean } }
type Pairs = Record<string, Record<string, string>>
type Scope = { gameCode: string; version: number; ui?: { sessionPolicy?: { accountCompatibility?: Pairs } } }
export interface DeltaConfig {
  game: { code: string; enabled: boolean; schemaEnabled: boolean; matchFrozen?: boolean;
    platformMatrixVersion: number; schemaVersions: Record<string, number> }
  platformMatrix: { gameCode: string; version: number;
    groups: { code: string; label: string; enabled: boolean; verification: string }[] }
  options: { platform?: Option[]; df_mode: Option[]; login_channel: Option[] }
  schemas: { MATCH_REQUEST: Scope; PARTY_SESSION: Scope }
}
export type DeltaBoard = ScheduleBoard
const documented = (value: unknown) => value === 'VERIFIED' || value === 'OFFICIAL'

export function deltaRecruitment(config: PublicData<DeltaConfig>, board: PublicData<DeltaBoard>, now: Date) {
  const unavailable = { retry: true, rules: '暂时无法核对开放玩法，可重新读取。', supply: '', find: false,
    boardLink: false, schedule: false, bookingAllowed: (_at: number) => false }
  const status = boardStatus(board, 'delta_force', now)
  if (config === 'unlisted' || status === 'unlisted') {
    return { ...unavailable, retry: false, rules: '三角洲行动组队看板已下架。' }
  }
  if (config?.game?.matchFrozen === true || status === 'frozen') {
    return { ...unavailable, retry: false, rules: '三角洲行动已暂停匹配。' }
  }
  if (config?.game?.code !== 'delta_force') return unavailable
  if (config.game.enabled === false || config.game.schemaEnabled === false) {
    return { ...unavailable, retry: false, rules: '三角洲行动组队暂未开放。' }
  }
  const versionMatches = (version: unknown, published: unknown) => Number.isInteger(version) && version === published
  if (config.platformMatrix?.gameCode !== config.game.code ||
      !versionMatches(config.platformMatrix.version, config.game.platformMatrixVersion) ||
      !(['MATCH_REQUEST', 'PARTY_SESSION'] as const).every((key) => {
        const scope = config.schemas?.[key]
        return scope?.gameCode === config.game.code && versionMatches(scope.version, config.game.schemaVersions?.[key])
      })) return unavailable
  const request = config.schemas.MATCH_REQUEST.ui?.sessionPolicy?.accountCompatibility
  const session = config.schemas.PARTY_SESSION.ui?.sessionPolicy?.accountCompatibility
  const groups = config.platformMatrix?.groups
  const modes = config.options?.df_mode
  const channels = config.options?.login_channel
  if (config.game.enabled !== true || config.game.schemaEnabled !== true || !request || !session ||
      !Array.isArray(groups) || !Array.isArray(modes) || !Array.isArray(channels)) return unavailable

  const bookingWindows: (Availability | undefined)[][] = []
  const openPlatforms = new Set<string>()
  const lines: string[] = []
  const changes: string[] = []
  const crossLoginOperations: string[] = []
  for (const group of groups) {
    if (group?.enabled !== true || !group.code || !group.label || !documented(group.verification)) continue
    const platform = config.options.platform?.find(p => p.code === group.code)
    if (config.options.platform && !platform?.enabled) continue
    const entries: string[] = []
    for (const mode of modes) {
      if (mode?.enabled !== true || !mode.code || !mode.label) continue
      const key = group.code + '_' + mode.code
      const open: string[] = []
      const later = new Map<string, string[]>()
      for (const channel of channels) {
        if (channel?.enabled !== true || !channel.code || !channel.label || channel.code === 'UNSURE' || channel.attributes?.unsure) continue
        const pair = channel.code + ':' + channel.code
        if (!documented(request[key]?.[pair]) || !documented(session[key]?.[pair])) continue
        const attributes = [platform?.attributes, mode.attributes, channel.attributes]
        if (group.code === 'PC' && mode.code === 'OPERATIONS') bookingWindows.push(attributes)
        const availability = availabilityAt(attributes, +now)
        if (availability.open) open.push(channel.label)
        else later.set(availability.window, [...(later.get(availability.window) ?? []), channel.label])
      }
      for (const [window, logins] of later) {
        changes.push(`${group.label}的${mode.label}（${logins.join('、')}）${window ? '当前未开放，开放时段为' + window : '已暂停开放'}。`)
      }
      if (open.length) {
        if (mode.code === 'OPERATIONS' && ['QQ:WECHAT', 'WECHAT:QQ'].every((pair) =>
          documented(request[key]?.[pair]) && documented(session[key]?.[pair]))) crossLoginOperations.push(group.label)
        entries.push(mode.label + '（' + open.join('、') + '）')
      }
    }
    if (entries.length) {
      openPlatforms.add(group.code)
      lines.push(group.label + '开放玩法为' + entries.join('、') + '。')
    }
  }
  const gameRule = crossLoginOperations.length
    ? crossLoginOperations.join('、') + '的烽火地带支持同端 QQ 与微信玩家在游戏内组队。'
    : ''
  const rules = (lines.join('') || '目前没有已开放申请的游戏端和玩法组合。') + changes.join('') + gameRule
    + '在半拍申请小队时，队员须使用相同且已核验的登录渠道。'
  if (status !== 'ready' || !board || board === 'unlisted') {
    return { ...unavailable, rules, supply: '当前公开招募未能核对，可重新读取。' }
  }
  const bookingAllowed = (at: number) => bookingWindows.some(attrs => availabilityAt(attrs, at).open)
  const hasSeats = board.parties.some((p) => p && openPlatforms.has(p.platformGroup ?? '') &&
    Number.isInteger(p.seatsLeft) && p.seatsLeft > 0 && Date.parse(p.endTime) > +now &&
    (!p.startTime || Date.parse(p.startTime) <= +now))
  return { retry: false, rules, find: hasSeats, boardLink: true, schedule: bookingWindows.length > 0, bookingAllowed,
    supply: hasSeats ? '公开看板有小队正在招募，选好本场玩法和渠道后可核对剩余席位。' : '当前看板没有展示可申请的即时公开空位，可查看其他组队时段。' }
}
