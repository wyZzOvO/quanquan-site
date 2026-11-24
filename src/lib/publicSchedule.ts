import type { PublicData } from './publicData.ts'
export interface ScheduleBoard {
  game: { code: string; matchFrozen?: boolean }
  window: { end: string }
  weeklyShifts?: { platformGroup: string; startTime: string; seatsLeft: number; bookingRevision: string }[]
  parties: { platformGroup?: string; seatsLeft: number; startTime?: string; endTime: string; bookingRevision?: string }[]
}

const clock = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
const uuid = /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/

export function boardStatus(board: PublicData<ScheduleBoard>, game: string, now: Date) {
  if (board === 'unlisted') return 'unlisted'
  if (board?.game?.code !== game) return 'error'
  if (board.game.matchFrozen) return 'frozen'
  return Array.isArray(board.parties) && Date.parse(board.window?.end) > +now ? 'ready' : 'error'
}

export function publicBookings(board: ScheduleBoard | null, game: string, now: Date, allowedAt: (at: number) => boolean = () => true) {
  if (!['delta_force', 'mhrise'].includes(game) || board?.game?.code !== game || board.game.matchFrozen
    || !Array.isArray(board.parties) || !(Date.parse(board.window?.end) > +now)) return []
  const delta = game === 'delta_force'
  const weekly = Array.isArray(board.weeklyShifts)
  const rows = weekly ? board.weeklyShifts! : board.parties
  const horizon = weekly ? +now + 7 * 86400_000 : Date.parse(board.window.end)
  return rows.flatMap(row => {
    if (row?.platformGroup !== (delta ? 'PC' : 'SWITCH') || !Number.isInteger(row.seatsLeft) || row.seatsLeft < (weekly ? 0 : 1)
      || !row.startTime || !(Date.parse(row.startTime) > +now) || Date.parse(row.startTime) > horizon
      || (!weekly && !('endTime' in row && Date.parse(row.endTime) > Date.parse(row.startTime)))
      || !allowedAt(Date.parse(row.startTime)) || !row.bookingRevision || !uuid.test(row.bookingRevision)) return []
    const query = new URLSearchParams({ start: row.startTime })
    const path = `schedule/${game}/${row.platformGroup}/${row.bookingRevision}?${query}`
    return [{ path, waiting: row.seatsLeft === 0, label: `${clock.format(new Date(row.startTime))}（北京时间） · ${delta ? 'PC 烽火' : '崛起 Switch'}新手场 · ${row.seatsLeft ? `余 ${row.seatsLeft} 席` : '已满，可候补'}` }]
  })
}

export function renderBookings(root: HTMLElement, board: ScheduleBoard | null, game: string, now = new Date(), allowedAt?: (at: number) => boolean) {
  const web = root.dataset.web
  if (!web) return
  const rows = publicBookings(board, game, now, allowedAt).map(offer => {
    const item = document.createElement('li')
    const details = document.createElement('span')
    details.textContent = offer.label
    const link = document.createElement('a')
    link.className = 'link-more'
    link.href = web + offer.path
    link.textContent = offer.waiting ? '登记本场候补' : '报名本场'
    link.setAttribute('aria-label', (offer.waiting ? '候补 ' : '报名 ') + offer.label)
    item.append(details, '　', link)
    return item
  })
  root.replaceChildren(...rows)
}
