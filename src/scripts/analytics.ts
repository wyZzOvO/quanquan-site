import { BusinessAnalyticsTracker, browserCategories } from '../lib/businessAnalytics.ts'
import {
  SITE_ANALYTICS_OPT_OUT_KEY,
  anonymousSiteSession,
  clearAnonymousSiteSession,
  saveAnonymousActivity,
  siteAnalyticsAllowed,
  siteAnalyticsOptOut,
  siteAnalyticsPage,
  siteAttribution,
} from '../lib/siteAnalytics.ts'

const APP_VERSION = '1.6.0'

function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function start(storage: Storage | null, hasConsent: () => boolean): () => void {
  const lifecycle = new AbortController()
  const { signal } = lifecycle
  const enabled = () => !signal.aborted && hasConsent()
  const session = anonymousSiteSession(storage, Date.now(), uuid, siteAttribution(location.search, document.referrer, location.hostname))
  const tracker = new BusinessAnalyticsTracker({
    client: 'site', visitorId: session.visitorId, sessionId: session.sessionId, uuid,
    identity: () => session.visitorId,
    enabled,
    context: { ...session.attribution, ...browserCategories(navigator.userAgent, navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), appVersion: APP_VERSION },
    send: async (batch, keepalive) => {
      if (!enabled()) return false
      try {
        const requestSignal = keepalive || typeof AbortSignal.any !== 'function'
          ? signal
          : AbortSignal.any([signal, AbortSignal.timeout(10_000)])
        const response = await fetch('/api/v1/public/analytics/events', {
          method: 'POST', credentials: 'omit', keepalive,
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(batch),
          signal: requestSignal,
        })
        if (!response.ok) return false
        const result = await response.json() as { code?: number }
        return result.code === 200
      } catch { return false }
    },
  })
  tracker.setVisible(document.visibilityState !== 'hidden')
  tracker.view(siteAnalyticsPage(location.pathname))
  const saveActivity = () => {
    if (!enabled()) return
    session.sessionId = tracker.currentSessionId
    saveAnonymousActivity(storage, session, Date.now())
  }
  const interval = window.setInterval(() => {
    if (document.visibilityState !== 'hidden') { tracker.tick(); saveActivity() }
  }, 30_000)
  document.addEventListener('visibilitychange', () => {
    tracker.setVisible(document.visibilityState !== 'hidden')
    if (document.visibilityState !== 'hidden') saveActivity()
  }, { signal })
  window.addEventListener('pagehide', () => { tracker.setVisible(false); saveActivity() }, { signal })
  window.addEventListener('pageshow', () => tracker.setVisible(document.visibilityState !== 'hidden'), { signal })
  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
    if (!link) return
    if (link.dataset.analyticsDownload) {
      tracker.track('download_click', link.dataset.analyticsDownload)
      return
    }
    try {
      const target = new URL(link.href, location.href)
      if (target.origin === location.origin && (target.pathname === '/web' || target.pathname.startsWith('/web/'))) {
        tracker.track('web_enter', 'web')
      }
    } catch { /* malformed link is not a statistic */ }
  }, { signal })
  return () => {
    lifecycle.abort()
    window.clearInterval(interval)
  }
}

function setup(): void {
  if (document.documentElement.dataset.analyticsEnabled !== 'true') return
  const control = document.querySelector<HTMLElement>('[data-analytics-preference]')
  const choice = control?.querySelector<HTMLInputElement>('input')
  const status = control?.querySelector<HTMLElement>('[data-analytics-status]')
  if (!control || !choice || !status) return

  let session: Storage | null = null
  let preferences: Storage | null = null
  try { session = window.sessionStorage } catch { /* anonymous in-memory session */ }
  try { preferences = window.localStorage } catch { /* no stored consent */ }

  let storageFailed = false
  let memoryOptOut = false
  let stop: (() => void) | undefined
  const allowed = () => !memoryOptOut && siteAnalyticsAllowed(storageFailed ? null : preferences, navigator)
  const sync = () => {
    const browserOptOut = siteAnalyticsOptOut(navigator)
    const enabledNow = allowed()
    choice.checked = enabledNow
    choice.disabled = browserOptOut
    status.textContent = browserOptOut
      ? '浏览器隐私设置已关闭访问统计。'
      : storageFailed || !preferences
        ? '当前浏览器无法持久化该偏好，本次会话内仍可切换。'
        : ''
    if (enabledNow) {
      stop ??= start(session, allowed)
    } else {
      stop?.()
      stop = undefined
      clearAnonymousSiteSession(session)
    }
  }

  choice.addEventListener('change', () => {
    const optOut = !choice.checked || siteAnalyticsOptOut(navigator)
    memoryOptOut = optOut
    try {
      if (optOut) preferences?.setItem(SITE_ANALYTICS_OPT_OUT_KEY, '1')
      else preferences?.removeItem(SITE_ANALYTICS_OPT_OUT_KEY)
      storageFailed = false
    } catch { storageFailed = true }
    sync()
  })
  window.addEventListener('storage', (event) => {
    if (event.key === SITE_ANALYTICS_OPT_OUT_KEY || event.key === null) {
      memoryOptOut = false
      sync()
    }
  })
  window.addEventListener('pageshow', sync)
  sync()
  control.hidden = false
}

try { setup() } catch { /* unavailable browser APIs never interfere with the site */ }
