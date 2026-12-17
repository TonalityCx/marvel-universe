import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const catalog = JSON.parse(await readFile(new URL('../data/catalog.json',import.meta.url),'utf8'))
const { movies, series } = catalog
test('six phases, true release date order and films only in denominator', () => {
  assert.equal(movies.length, 39)
  assert.equal(new Set(movies.map((item: { id: string }) => item.id)).size, 39)
  assert.deepEqual([...new Set(movies.map((item: { phase: number }) => item.phase))],[1,2,3,4,5,6])
  for (let i=0;i<movies.length;i++) {
    assert.equal(movies[i].release_order,i+1)
    if (i) assert.ok(movies[i].release_date >= movies[i-1].release_date)
  }
  assert.equal(movies.find((item: { slug: string }) => item.slug === 'spider-man-brand-new-day').release_date, '2026-07-31')
  assert.equal(movies.find((item: { slug: string }) => item.slug === 'avengers-doomsday').release_date, '2026-12-18')
  const sorted = movies.filter((item: { timeline_order: number | null }) => item.timeline_order != null)
  assert.equal(new Set(sorted.map((item: { timeline_order: number }) => item.timeline_order)).size, 38)
})

test('stable episode identity and no mixed movie IDs', () => {
  const ids = series.flatMap((show: { seasons: { episodes: { id: string }[] }[] }) => show.seasons.flatMap(season => season.episodes.map(episode => episode.id)))
  assert.equal(new Set(ids).size, ids.length)
  assert.ok(ids.every((id: string) => /^tv-\d+:s\d+:e\d+$/.test(id)))
})
