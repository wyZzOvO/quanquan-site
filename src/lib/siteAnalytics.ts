import type { BusinessEvent } from './businessAnalytics.ts'

const STATIC_PAGES = new Set([
  '/',
  '/games/',
  '/features/',
  '/features/miniprogram/',
  '/download/',
  '/support/',
  '/about/',
  '/games/delta-force/',
  '/games/valorant/',
  '/games/stardew-valley/',
  '/games/stardew-valley/first-play/',
  '/games/terraria/',
  '/games/monster-hunter/',
  '/games/split-fiction/',
])

export const SITE_ANALYTICS_OPT_OUT_KEY = 'banpai_site_analytics_opt_out'

/** Unknown URLs are grouped, never copied into telemetry (including 404 paths). */
export function siteAnalyticsPage(pathname: string): string {
  const path = pathname.endsWith('/') ? pathname : `${pathname}/`
  return STATIC_PAGES.has(path) ? path : '/404/'
}

function campaignCode(value: string | null): string | undefined {
  return value && /^[a-z][a-z0-9_.-]{0,47}$/i.test(value) ? value : undefined
}

export function siteAttribution(search: string, referrer: string, ownHost: string): Pick<BusinessEvent, 'source' | 'medium' | 'campaign' | 'referrer'> {
  const params = new URLSearchParams(search)
  let host: string | undefined
  try {
    const url = new URL(referrer)
    if ((url.protocol === 'https:' || url.protocol === 'http:') && url.hostname !== ownHost && /^[a-z0-9.-]{1,253}$/i.test(url.hostname)) host = url.hostname
  } catch { /* no external referrer */ }
  return {
    source: campaignCode(params.get('utm_source')) ?? (host ? 'referral' : 'direct'),
    medium: campaignCode(params.get('utm_medium')) ?? (host ? 'referral' : 'none'),
    campaign: campaignCode(params.get('utm_campaign')),
    referrer: host,
  }
}

interface SessionStoragePort {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

interface AnonymousSession {
  visitorId: string
  sessionId: string
  lastActivity: number
  attribution: ReturnType<typeof siteAttribution>
}

const SESSION_KEY = 'banpai_site_analytics_session'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/** Session-only random identifiers; no cookies, localStorage or browser fingerprint. */
export function anonymousSiteSession(storage: SessionStoragePort | null, now: number, uuid: () => string, attribution: ReturnType<typeof siteAttribution>): AnonymousSession {
  let stored: Partial<AnonymousSession> | null = null
  try { stored = JSON.parse(storage?.getItem(SESSION_KEY) ?? 'null') as Partial<AnonymousSession> | null } catch { /* private browsing */ }
  const visitorId = stored?.visitorId && UUID.test(stored.visitorId) ? stored.visitorId : uuid()
  const reuse = stored?.sessionId && UUID.test(stored.sessionId) && typeof stored.lastActivity === 'number'
    && now >= stored.lastActivity && now - stored.lastActivity < 30 * 60_000
  const session: AnonymousSession = {
    visitorId,
    sessionId: reuse ? stored!.sessionId! : uuid(),
    lastActivity: now,
    attribution: reuse && stored?.attribution ? cleanAttribution(stored.attribution) : attribution,
  }
  saveAnonymousActivity(storage, session, now)
  return session
}

function cleanAttribution(value: ReturnType<typeof siteAttribution>): ReturnType<typeof siteAttribution> {
  return {
    source: campaignCode(value.source ?? null), medium: campaignCode(value.medium ?? null), campaign: campaignCode(value.campaign ?? null),
    referrer: typeof value.referrer === 'string' && /^[a-z0-9.-]{1,253}$/i.test(value.referrer) ? value.referrer : undefined,
  }
}

export function saveAnonymousActivity(storage: SessionStoragePort | null, session: AnonymousSession, now: number): void {
  try { storage?.setItem(SESSION_KEY, JSON.stringify({ ...session, lastActivity: now })) } catch { /* session still works in memory */ }
}

export function clearAnonymousSiteSession(storage: Pick<Storage, 'removeItem'> | null): void {
  try { storage?.removeItem(SESSION_KEY) } catch { /* storage unavailable */ }
}

export function siteAnalyticsOptOut(navigator: { doNotTrack?: string | null; globalPrivacyControl?: boolean }): boolean {
  return navigator.doNotTrack === '1' || navigator.doNotTrack === 'yes' || navigator.globalPrivacyControl === true
}

/** 匿名无 Cookie 会话统计默认开启；用户主动关闭或浏览器发送 DNT / GPC 信号时停止。 */
export function siteAnalyticsAllowed(
  preferences: Pick<Storage, 'getItem'> | null,
  navigator: { doNotTrack?: string | null; globalPrivacyControl?: boolean },
): boolean {
  if (siteAnalyticsOptOut(navigator)) return false
  try {
    return preferences?.getItem(SITE_ANALYTICS_OPT_OUT_KEY) !== '1'
  } catch {
    return true
  }
}
