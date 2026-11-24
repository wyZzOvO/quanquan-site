import { test } from 'node:test'
import assert from 'node:assert/strict'
import { publicBookings, type ScheduleBoard } from '../src/lib/publicSchedule.ts'

const now = new Date('2026-11-19T08:00:00Z')
const start = '2026-11-19T09:00:00Z'
const revision = '13453433-6789-3210-acde-909761234567'
for (const [code, platform] of [['delta_force', 'PC'], ['mhrise', 'SWITCH']] as const) {
  test(code + ' offers confirmed places and voluntary standby across the next seven days', () => {
    const row = { platformGroup: platform, startTime: '2026-11-21T09:00:00Z', seatsLeft: 2, bookingRevision: revision }
    const board: ScheduleBoard = { game: { code }, window: { end: '2026-11-19T20:00:00Z' }, parties: [],
      weeklyShifts: [row, { ...row, startTime: start, seatsLeft: 0 }, { ...row, startTime: '2026-11-28T09:00:00Z' }] }
    const result = publicBookings(board, code, now)
    assert.deepEqual(result.map(offer => offer.waiting), [false, true])
    assert.ok(result[0]?.label.includes('余 2 席'))
    assert.ok(result[1]?.label.includes('已满，可候补'))
    assert.deepEqual(publicBookings({ ...board, game: { code, matchFrozen: true } }, code, now), [])
  })
  test(code + ' only links the currently bookable, confirmed shift by its public slot and revision', () => {
    const row = { platformGroup: platform, startTime: start, endTime: '2026-11-19T10:30:00Z', seatsLeft: 1, bookingRevision: revision }
    const board: ScheduleBoard = { game: { code }, window: { end: '2026-11-19T20:00:00Z' }, parties: [row] }
    const [offer] = publicBookings(board, code, now)
    assert.ok(offer)
    assert.ok(offer.label.includes('17:00（北京时间）'))
    assert.ok(offer.label.includes('余 1 席'))
    assert.equal(offer.path, 'schedule/' + code + '/' + platform + '/' + revision + '?start=' + encodeURIComponent(start))
    for (const partial of [{ bookingRevision: undefined }, { seatsLeft: 0 }, { startTime: now.toISOString() },
      { platformGroup: 'OTHER' }, { bookingRevision: 'https://example.net/other' }]) {
      assert.deepEqual(publicBookings({ ...board, parties: [{ ...row, ...partial }] }, code, now), [])
    }
    assert.deepEqual(publicBookings({ ...board, game: { code, matchFrozen: true } }, code, now), [])
    assert.deepEqual(publicBookings({ ...board, parties: [], partyExamples: [row] } as ScheduleBoard, code, now), [])
    assert.deepEqual(publicBookings(null, code, now), [])
  })
}
