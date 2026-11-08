import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { anonymousSiteSession, siteAnalyticsOptOut, siteAnalyticsPage, siteAttribution } from '../src/lib/siteAnalytics.ts'

describe('anonymous website analytics', () => {
  it('groups unknown URLs and never includes identifiers, queries or hashes', () => {
    assert.equal(siteAnalyticsPage('/games/stardew-valley'), '/games/stardew-valley/')
    assert.equal(siteAnalyticsPage('/private/13800000000'), '/404/')
    assert.equal(siteAnalyticsPage('/?phone=13800000000'), '/404/')
    assert.equal(siteAnalyticsPage('/web/parties/123'), '/404/')
  })

  it('keeps only hostnames and validated campaign codes', () => {
    assert.deepEqual(siteAttribution('?utm_source=xhs&utm_medium=social&utm_campaign=launch_1&phone=13800000000', 'https://example.com/search?q=private#token', 'www.monster-ovo.cn'), {
      source: 'xhs', medium: 'social', campaign: 'launch_1', referrer: 'example.com',
    })
    const bad = siteAttribution('?utm_source=13800000000&utm_medium=private%20text&utm_campaign=user@example.com', 'https://www.monster-ovo.cn/about/?secret=x', 'www.monster-ovo.cn')
    assert.deepEqual(bad, { source: 'direct', medium: 'none', campaign: undefined, referrer: undefined })
    assert.equal(siteAttribution('', 'javascript:alert(1)', 'self').referrer, undefined)
    assert.equal(siteAttribution(`?utm_campaign=${'a'.repeat(49)}`, '', 'self').campaign, undefined)
  })

  it('persists random identifiers only for this browser tab and renews the session after 30 minutes', () => {
    const values = new Map<string, string>()
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) } }
    let serial = 0
    const uuid = () => `10000000-0000-4000-8000-${String(++serial).padStart(12, '0')}`
    const first = anonymousSiteSession(storage, 1000, uuid, { source: 'xhs' })
    const nextPage = anonymousSiteSession(storage, 15_000, uuid, { source: 'direct' })
    assert.equal(nextPage.visitorId, first.visitorId)
    assert.equal(nextPage.sessionId, first.sessionId)
    assert.equal(nextPage.attribution.source, 'xhs', 'first-touch attribution survives page navigation')
    const later = anonymousSiteSession(storage, 2_000_000, uuid, { source: 'referral' })
    assert.equal(later.visitorId, first.visitorId)
    assert.notEqual(later.sessionId, first.sessionId)
    assert.equal(later.attribution.source, 'referral')
    assert.doesNotThrow(() => anonymousSiteSession({ getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } }, 1000, uuid, {}))
  })

  it('respects do-not-track and global privacy control', () => {
    assert.equal(siteAnalyticsOptOut({ doNotTrack: '1' }), true)
    assert.equal(siteAnalyticsOptOut({ globalPrivacyControl: true }), true)
    assert.equal(siteAnalyticsOptOut({ doNotTrack: '0' }), false)
  })
})
