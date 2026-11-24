import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deltaRecruitment, type DeltaConfig, type DeltaBoard } from '../src/lib/deltaRecruitment.ts'

const now = new Date('2026-11-19T03:15:00Z')
const active = { 'QQ:QQ': 'OFFICIAL', 'WECHAT:WECHAT': 'OFFICIAL', 'QQ:WECHAT': 'VERIFIED', 'WECHAT:QQ': 'VERIFIED' }
const closed = { 'QQ:QQ': 'UNVERIFIED' }
const options = (code: string, label: string) => ({ code, label, enabled: true })
function config(): DeltaConfig {
  const matrix = { PC_OPERATIONS: active, PC_BLACK_HAWK: { 'QQ:QQ': 'OFFICIAL' }, MOBILE_OPERATIONS: active, MOBILE_BLACK_HAWK: closed }
  const scope = (version: number) => ({ gameCode: 'delta_force', version, ui: { sessionPolicy: { accountCompatibility: structuredClone(matrix) } } })
  return {
    game: { code: 'delta_force', enabled: true, schemaEnabled: true, matchFrozen: false,
      platformMatrixVersion: 5, schemaVersions: { MATCH_REQUEST: 6, PARTY_SESSION: 10 } },
    platformMatrix: { gameCode: 'delta_force', version: 5, groups: ['PC', 'MOBILE'].map((code) => ({ code, label: code === 'PC' ? '国服 PC' : '国服移动端', enabled: true, verification: 'OFFICIAL' })) },
    options: { df_mode: [options('OPERATIONS', '烽火地带'), options('BLACK_HAWK', '黑鹰坠落')], login_channel: [options('QQ', 'QQ 登录'), options('WECHAT', '微信登录')] },
    schemas: { MATCH_REQUEST: scope(6), PARTY_SESSION: scope(10) },
  }
}
const board = (parties: DeltaBoard['parties']): DeltaBoard => ({
  game: { code: 'delta_force' }, window: { end: '2026-11-19T15:00:00Z' }, parties,
})
const seat = { platformGroup: 'PC', seatsLeft: 1, endTime: '2026-11-19T05:00:00Z' }

test('shows current platform, mode and selectable same-channel combinations with separate in-game rule', () => {
  const scope = config()
  const state = deltaRecruitment(scope, board([seat]), now)
  assert.match(state.rules, /国服 PC开放玩法为烽火地带（QQ 登录、微信登录）、黑鹰坠落（QQ 登录）/)
  assert.match(state.rules, /国服移动端开放玩法为烽火地带（QQ 登录、微信登录）。/)
  assert.match(state.rules, /在游戏内组队/)
  assert.match(state.rules, /申请小队时，队员须使用相同且已核验的登录渠道/)
  assert.equal(state.find, true)
  scope.schemas.MATCH_REQUEST.ui!.sessionPolicy!.accountCompatibility!.PC_BLACK_HAWK = closed
  scope.options.login_channel[1]!.enabled = false
  assert.doesNotMatch(deltaRecruitment(scope, board([seat]), now).rules, /黑鹰坠落|微信登录/)
})

test('empty, full, expired and ineligible-platform rows never advertise seats; expired board is not empty supply', () => {
  const scope = config()
  for (const parties of [[], [{ ...seat, seatsLeft: 0 }], [{ ...seat, endTime: now.toISOString() }], [{ ...seat, platformGroup: 'PS5' }]]) {
    const result = deltaRecruitment(scope, board(parties), now)
    assert.equal(result.find, false)
    assert.equal(result.retry, false)
    assert.match(result.supply, /没有展示/)
  }
  const expired = board([seat])
  expired.window.end = now.toISOString()
  for (const unavailable of [null, expired]) {
    const state = deltaRecruitment(scope, unavailable, now)
    assert.match(state.supply, /未能核对/)
    assert.equal(state.retry, true)
  }
})

test('closed, frozen and unknown rules remain unavailable even when the public board has seats', () => {
  const scope = config()
  const offers = board([seat])
  const offline = deltaRecruitment(null, offers, now)
  assert.equal(offline.find, false)
  assert.equal(offline.retry, true)
  scope.game.matchFrozen = true
  assert.match(deltaRecruitment(scope, offers, now).rules, /暂停/)
  assert.equal(deltaRecruitment(scope, offers, now).retry, false)
  scope.game.matchFrozen = false
  offers.game.matchFrozen = true
  assert.equal(deltaRecruitment(scope, offers, now).find, false)
  offers.game.matchFrozen = false
  scope.game.enabled = false
  assert.match(deltaRecruitment(scope, offers, now).rules, /暂未开放/)
  scope.game.enabled = true
  scope.platformMatrix.version = 4
  assert.match(deltaRecruitment(scope, offers, now).rules, /无法核对/)
  scope.platformMatrix.version = 5
  scope.schemas.MATCH_REQUEST.version = 5
  assert.equal(deltaRecruitment(scope, offers, now).find, false)
  scope.schemas.MATCH_REQUEST.version = 6
  for (const g of scope.platformMatrix.groups) g.verification = 'UNVERIFIED'
  assert.match(deltaRecruitment(scope, offers, now).rules, /没有已开放/)
})

test('PC 烽火 uses the instant for finding; only shifts whose own start is open can be booked', () => {
  const scope = config()
  scope.options.df_mode = [scope.options.df_mode[0]!]
  scope.options.df_mode[0]!.attributes = { availableFrom: '2026-11-20T00:00:00Z', availableUntil: '2026-11-22T00:00:00Z',
    dailyAvailability: { zone: 'Asia/Shanghai', opens: '21:30', closes: '01:00' } }
  const later = deltaRecruitment(scope, board([seat]), now)
  assert.equal(later.find, false)
  assert.doesNotMatch(later.rules, /开放玩法为烽火/)
  assert.match(later.rules, /11月20日.*每日 21:30–01:00/)
  for (const [date, open] of [['2026-11-20T13:29:59Z', false], ['2026-11-20T13:30:00Z', true],
    ['2026-11-20T16:59:59Z', true], ['2026-11-20T17:00:00Z', false], ['2026-11-22T15:00:00Z', false]] as const) {
    assert.equal(later.bookingAllowed(Date.parse(date)), open, date)
  }
  assert.match(deltaRecruitment(scope, board([]), new Date('2026-11-23T00:00:00Z')).rules, /暂停开放/)
  for (const channel of scope.options.login_channel) channel.attributes = { dailyAvailability: { zone: 'invalid', opens: '01:00', closes: '07:00' } }
  assert.equal(deltaRecruitment(scope, board([]), now).bookingAllowed(Date.parse('2026-11-20T13:30:00Z')), false)
})

test('unlisted and frozen clear the board link; temporary errors allow an in-place retry', () => {
  for (const [rules, offers, label, retry] of [
    [null, 'unlisted', '下架', false], [config(), 'unlisted', '下架', false],
    ['unlisted', null, '下架', false], [null, { ...board([]), game: { code: 'delta_force', matchFrozen: true } }, '暂停', false],
    [config(), null, '未能核对', true],
  ] as const) {
    const result = deltaRecruitment(rules, offers, now)
    assert.ok((result.rules + result.supply).includes(label))
    assert.equal(result.retry, retry)
    assert.equal(result.boardLink, false)
    assert.equal(result.find, false)
  }
})
