/** First party usage statistics. No URLs, user text or credentials enter this queue. */
export type BusinessEventName = 'page_view' | 'heartbeat' | 'session_end' | 'feature_use' | 'feature_error' | 'web_enter' | 'download_click'

export interface BusinessEvent {
  eventId: string
  eventName: BusinessEventName
  page: string
  feature?: string
  durationMs: number
  occurredAt: string
  referrer?: string
  source?: string
  medium?: string
  campaign?: string
  device?: 'desktop' | 'mobile' | 'tablet' | 'unknown'
  os?: string
  browser?: string
  appVersion?: string
}

export interface BusinessBatch {
  client: 'site' | 'web'
  visitorId: string
  sessionId: string
  events: BusinessEvent[]
}

export interface BusinessAnalyticsDeps {
  client: BusinessBatch['client']
  visitorId: string
  sessionId?: string
  identity(): string | null
  enabled(): boolean
  send(batch: BusinessBatch, keepalive: boolean): Promise<boolean>
  uuid(): string
  now?(): number
  context?: Omit<Partial<BusinessEvent>, 'eventId' | 'eventName' | 'page' | 'feature' | 'durationMs' | 'occurredAt'>
}

const CODE = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/

/** Only known route names belong here. Dynamic paths, query strings and text are rejected. */
export function safeRouteCode(value: unknown): string | null {
  return typeof value === 'string' && CODE.test(value) ? value : null
}

/** Browser identification uses coarse, fixed categories; never store the raw user agent. */
export function browserCategories(ua: string, touchMac = false): Pick<BusinessEvent, 'device' | 'os' | 'browser'> {
  const ios = /iPhone|iPad|iPod/i.test(ua) || touchMac
  const android = /Android/i.test(ua)
  const tablet = /iPad|Tablet/i.test(ua) || touchMac || (android && !/Mobile/i.test(ua))
  return {
    device: tablet ? 'tablet' : /Mobile|iPhone|iPod/i.test(ua) || android ? 'mobile' : 'desktop',
    os: ios ? 'ios' : android ? 'android' : /Windows/i.test(ua) ? 'windows' : /Macintosh|Mac OS/i.test(ua) ? 'macos' : /Linux/i.test(ua) ? 'linux' : 'unknown',
    browser: /MicroMessenger/i.test(ua) ? 'wechat' : /Edg(?:A|iOS)?\//i.test(ua) ? 'edge' : /OPR|OPiOS/i.test(ua) ? 'opera' : /Firefox|FxiOS/i.test(ua) ? 'firefox' : /Chrome|CriOS/i.test(ua) ? 'chrome' : /Safari/i.test(ua) ? 'safari' : 'other',
  }
}

/**
 * Explicit foreground ticks make online counts and duration independent of feature clicks.
 * Owner/consent changes discard pending events. Retried events keep their eventId for server deduplication.
 */
export class BusinessAnalyticsTracker {
  private readonly deps: BusinessAnalyticsDeps
  private owner: string | null = null
  private sessionId: string
  private page = ''
  private feature: string | undefined
  private activeAt: number | null = null
  private visible = true
  private queue: BusinessEvent[] = []
  private sending: Promise<void> | null = null
  private blockedUntil = 0
  private lastActivity = 0
  private viewed = false

  constructor(deps: BusinessAnalyticsDeps) {
    this.deps = deps
    this.sessionId = deps.sessionId ?? deps.uuid()
  }

  private now(): number { return this.deps.now?.() ?? Date.now() }

  private allowed(): boolean {
    const owner = this.deps.identity()
    const enabled = !!owner && this.deps.enabled()
    if (owner !== this.owner || !enabled) {
      if (this.owner !== null) this.sessionId = this.deps.uuid()
      this.owner = owner
      this.queue = []
      this.activeAt = null
      this.blockedUntil = 0
      this.lastActivity = 0
      this.viewed = false
    }
    return enabled
  }

  private emit(eventName: BusinessEventName, feature?: string, durationMs = 0): void {
    if (!this.page) return
    this.queue.push({
      ...this.deps.context,
      eventId: this.deps.uuid(), eventName, page: this.page,
      ...(feature ? { feature } : {}),
      durationMs: Math.max(0, Math.min(60_000, Math.round(durationMs))),
      occurredAt: new Date(this.now()).toISOString(),
    })
    if (this.queue.length > 200) this.queue.splice(0, this.queue.length - 200)
    this.lastActivity = this.now()
  }

  private elapsed(): number {
    const now = this.now()
    const duration = this.activeAt === null ? 0 : now - this.activeAt
    this.activeAt = now
    return duration
  }

  /** Call on completed navigation and when login/config/consent changes. */
  view(page: string, feature?: string): void {
    const allowed = this.allowed()
    const nextFeature = feature && feature.length <= 48 ? safeRouteCode(feature) ?? undefined : undefined
    if (page !== this.page) this.viewed = false
    const same = page === this.page && this.activeAt !== null
    if (allowed && this.visible && !same && this.activeAt !== null) this.emit('heartbeat', this.feature, this.elapsed())
    this.page = page
    this.feature = nextFeature
    if (!allowed || !this.visible || same) return
    this.activeAt = this.now()
    this.emit('page_view', nextFeature)
    this.viewed = true
    if (nextFeature) this.emit('feature_use', nextFeature)
    void this.flush()
  }

  tick(): void {
    if (!this.allowed() || !this.visible || !this.page) return
    // A resumed tab after a long suspension starts a fresh session.
    if (this.lastActivity && this.now() - this.lastActivity > 30 * 60_000) {
      this.sessionId = this.deps.uuid()
      this.queue = []
      this.activeAt = this.now()
      this.emit('page_view', this.feature)
    } else {
      this.emit('heartbeat', this.feature, this.elapsed())
    }
    void this.flush()
  }

  setVisible(visible: boolean): void {
    if (visible === this.visible) return
    this.visible = visible
    if (!this.allowed() || !this.page) return
    if (!visible) {
      if (this.activeAt !== null) this.emit('session_end', this.feature, this.elapsed())
      this.activeAt = null
      void this.flush(true)
    } else {
      if (!this.viewed) this.view(this.page, this.feature)
      else { this.activeAt = this.now(); this.tick() }
    }
  }

  track(eventName: BusinessEventName, feature?: string): void {
    if (!this.allowed() || !this.visible) return
    const safe = feature && feature.length <= 48 ? safeRouteCode(feature) ?? this.feature : this.feature
    this.emit(eventName, safe)
    void this.flush()
  }

  flush(keepalive = false): Promise<void> {
    if (!this.allowed()) return Promise.resolve()
    if (keepalive) {
      // A normal fetch can still be in flight during navigation. Send the latest batch with
      // keepalive too; stable event IDs let the server deduplicate an overlapping delivery.
      const events = this.queue.slice(-50)
      if (!events.length) return Promise.resolve()
      return this.deps.send({ client: this.deps.client, visitorId: this.deps.visitorId, sessionId: this.sessionId, events }, true)
        .then((ok) => {
          if (ok) {
            const sent = new Set(events)
            this.queue = this.queue.filter((event) => !sent.has(event))
          }
        }).catch(() => undefined)
    }
    if (this.sending) return this.sending
    if (!keepalive && this.now() < this.blockedUntil) return Promise.resolve()
    const owner = this.owner
    this.sending = (async () => {
      while (this.queue.length && this.allowed() && this.owner === owner) {
        const events = this.queue.slice(0, 50)
        let ok = false
        try {
          ok = await this.deps.send({ client: this.deps.client, visitorId: this.deps.visitorId, sessionId: this.sessionId, events }, keepalive)
        } catch { /* statistics never affect product flows */ }
        if (!ok) {
          this.blockedUntil = this.now() + 60_000
          return
        }
        this.blockedUntil = 0
        const sent = new Set(events)
        this.queue = this.queue.filter((event) => !sent.has(event))
      }
    })().finally(() => { this.sending = null })
    return this.sending
  }

  get pending(): readonly BusinessEvent[] { return this.queue }
  get currentSessionId(): string { return this.sessionId }
}
