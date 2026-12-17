import test from 'node:test'
import assert from 'node:assert/strict'
import { applyResult, createBackup, empty, mergePreview, progress, validateBackup, visible, type Mutation, type RecordEntry } from '../lib/records.ts'

const entry: RecordEntry = { kind: 'watch', key: 'movie-1', value: true, version: 0, updatedAt: '2026-12-17T00:00:00Z' }
const key = 'watch.movie-1'
const op = (id: string, value: boolean): Mutation => ({ id, entry: { ...entry, value }, base: 0 })

test('zero denominator and release-filtered progress', () => {
  assert.deepEqual(progress([], () => true), { watched: 0, total: 0, percent: 0 })
  assert.deepEqual(progress([{ id:'released' }, { id:'released2' }], id => id === 'released'), { watched: 1, total: 2, percent: 50 })
})

test('offline toggle is visible and next queued toggle is rebased after acknowledgement', () => {
  const snapshot = empty()
  const first = op('a', true)
  snapshot.queue = [first, op('b', false)]
  assert.equal(visible(snapshot)[key]?.value, false)
  applyResult(snapshot, first, { ...entry, version: 1 }, true)
  assert.equal(snapshot.queue[0]?.base, 1)
  assert.equal(visible(snapshot)[key]?.value, false)
  applyResult(snapshot, first, { ...entry, version: 1 }, true)
  assert.equal(snapshot.queue.length, 1)
})

test('a stale offline toggle cannot revive an item cancelled on another device', () => {
  const snapshot = empty()
  const first = op('a', true)
  snapshot.queue = [first, op('b', true), { ...op('c', true), entry: { ...entry, key:'movie-2' } }]
  applyResult(snapshot, first, { ...entry, value:false, version:2 }, false)
  assert.equal(visible(snapshot)[key]?.value, false)
  assert.deepEqual(snapshot.queue.map(item => item.id), ['c'])
})

test('backup validates roundtrip and preserves local state on merge', () => {
  const backup = createBackup({ [key]: entry })
  const entries = validateBackup(backup, (kind,id) => kind === 'watch' && id === 'movie-1')
  assert.equal(entries.length, 1)
  assert.deepEqual(mergePreview({ [key]: { ...entry, value:false } }, entries), { additions:[], preserved:1 })
  assert.throws(() => validateBackup({ ...backup, records: [entry, entry] }, () => true))
  assert.throws(() => validateBackup({ ...backup, records: [{ ...entry, value:'yes' }] }, () => true))
  assert.throws(() => validateBackup({ ...backup, schemaVersion: 99 }, () => true))
  assert.throws(() => validateBackup(backup, () => false))
})
