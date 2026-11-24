export type Availability = {
  availableFrom?: string
  availableUntil?: string
  dailyAvailability?: { zone: string; opens: string; closes: string }
}

type Daily = NonNullable<Availability['dailyAvailability']>
const beijing = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const clocks = new Map<string, Intl.DateTimeFormat>()
const localTime = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,9})?)?$/

function seconds(time: string) {
  if (!localTime.test(time)) return NaN
  const [hours = 0, minutes = 0, seconds = 0] = time.split(':').map(Number)
  return hours * 3600 + minutes * 60 + seconds
}

function clockAt(zone: string, at: number) {
  if (!zone) return NaN
  try {
    let format = clocks.get(zone)
    if (!format) {
      format = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      clocks.set(zone, format)
    }
    return seconds(format.format(at)) + new Date(at).getUTCMilliseconds() / 1000
  } catch {
    return NaN
  }
}

function instant(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return NaN
  return Date.parse(value)
}

type Interval = [number, number]
function clockIntervals(daily: Daily): Interval[] {
  const start = seconds(daily.opens), end = seconds(daily.closes)
  if (!Number.isFinite(start) || !Number.isFinite(end) || start === end) return []
  return start < end ? [[start, end]] : [[0, end], [start, 86400]]
}

/** Match OptionAvailability's inclusive opening and exclusive closing, using each rule's local clock. */
export function availabilityAt(attributes: (Availability | undefined)[], at: number) {
  let start = -Infinity, end = Infinity
  const daily: Daily[] = []
  for (const attrs of attributes) {
    if (!attrs) continue
    if ('availableFrom' in attrs) start = Math.max(start, instant(attrs.availableFrom))
    if ('availableUntil' in attrs) end = Math.min(end, instant(attrs.availableUntil))
    if ('dailyAvailability' in attrs) {
      if (!attrs.dailyAvailability) return { open: false, window: '' }
      daily.push(attrs.dailyAvailability)
    }
  }
  if (!(start < end && at < end)) return { open: false, window: '' }
  let open = at >= start
  const windows: string[] = []
  if (start > at) windows.push(beijing.format(start) + '（北京时间）起')
  const overlaps = new Map<string, Interval[]>()
  for (const rule of daily) {
    const intervals = clockIntervals(rule)
    const current = clockAt(rule.zone, at)
    if (!intervals.length || !Number.isFinite(current)) return { open: false, window: '' }
    const previous = overlaps.get(rule.zone) ?? [[0, 86400]]
    const common: Interval[] = []
    for (const [a, b] of previous) for (const [c, d] of intervals) {
      if (Math.max(a,c) < Math.min(b,d)) common.push([Math.max(a,c), Math.min(b,d)])
    }
    if (!common.length) return { open: false, window: '' }
    overlaps.set(rule.zone, common)
    if (!common.some(([from, until]) => current >= from && current < until)) open = false
    const label = `每日 ${rule.opens}–${rule.closes}（${rule.zone === 'Asia/Shanghai' ? '北京时间' : rule.zone}）`
    if (!windows.includes(label)) windows.push(label)
  }
  if (Number.isFinite(end)) windows.push('至' + beijing.format(end) + '（北京时间）')
  return { open, window: windows.join('，') }
}
