import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFile, writeFile } from 'node:fs/promises'
import { movieRows, seriesRows, timeline, essential, releaseSource, timelineSource } from '../data/catalog-seed.mjs'

const run = promisify(execFile)
const output = new URL('../data/catalog.json', import.meta.url)
const previous = await readFile(output, 'utf8').then(JSON.parse).catch(() => ({ movies: [], series: [] }))
const checked = new Date().toISOString().slice(0, 10)
const curlArgs = ['-fLsS', '--max-time', '18', '--max-filesize', '6000000', ...(process.platform === 'win32' ? ['--ssl-revoke-best-effort'] : [])]
const decode = value => value?.replaceAll('&amp;', '&').replaceAll('&#39;', "'").replaceAll('&quot;', '"') ?? ''
const normalize = value => decode(value).toLowerCase().replace(/\b4\b/g, 'four').replace(/[^a-z0-9]/g, '')
const refresh = new Set(process.argv.slice(2))

async function get(url) {
  const { stdout } = await run('curl', [...curlArgs, url], { maxBuffer: 7_000_000 })
  return stdout
}

async function media(kind, id, title) {
  const source = 'https://www.themoviedb.org/' + kind + '/' + id + '?language=en-US'
  const old = [...previous.movies, ...previous.series].find(item => item.id === kind + '-' + id)
  const previousMedia = { poster_url: old?.poster_url ?? null, backdrop_url: old?.backdrop_url ?? null, image_source_url: old?.image_source_url ?? null, verified_at: old?.verified_at ?? null }
  if (refresh.size && !refresh.has(kind + '-' + id)) return previousMedia
  try {
    const html = await get(source)
    const actual = html.match(/<meta property="og:title" content="([^"]+)"/)?.[1]
    if (normalize(actual) !== normalize(title)) throw new Error('title mismatch: ' + actual)
    const urls = [...html.matchAll(/<meta property="og:image" content="(https:\/\/media\.themoviedb\.org[^"]+)"/g)].map(match => match[1])
    return { poster_url: urls.find(url => url.includes('/w500/')) ?? null, backdrop_url: urls.find(url => url.includes('/w780/'))?.replace('/w780/', '/w1280/') ?? null, image_source_url: source, verified_at: checked }
  } catch (error) {
    console.warn(kind, id, title, String(error.message).split('\n').at(-2) || String(error.message))
    return previousMedia
  }
}

async function mapLimited(rows, callback) {
  const results = []
  let cursor = 0
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (cursor < rows.length) {
      const index = cursor++
      results[index] = await callback(rows[index], index)
    }
  }))
  return results
}

const overrides = {
  'spider-man-brand-new-day': 'https://www.sonypictures.com/movies/spidermanbrandnewday',
  'avengers-doomsday': 'https://movies.disney.com/avengers-doomsday',
  'visionquest': 'https://thewaltdisneycompany.com/news/visionquest-finale-series-high/',
}

const movies = await mapLimited(movieRows, async ([id,slug,title_zh,title_en,release_date,phase,saga,status = 'released'], i) => ({
  id: 'movie-' + id, slug, title_zh, title_en, release_date, phase, saga, release_order: i + 1,
  timeline_order: timeline.includes(i + 1) ? timeline.indexOf(i + 1) + 1 : null,
  essential: essential.includes(i + 1),
  status,
  source_url: overrides[slug] ?? releaseSource,
  ...await media('movie', id, title_en),
}))
const series = await mapLimited(seriesRows, async ([id,slug,title_zh,title_en,release_date,seasons]) => ({
  id: 'tv-' + id, slug, title_zh, title_en, release_date,
  source_url: overrides[slug] ?? releaseSource,
  seasons: seasons.map((count, i) => ({ number: i + 1, episodes: Array.from({ length: count }, (_, e) => ({
    id: 'tv-' + id + ':s' + (i + 1) + ':e' + (e + 1), number: e + 1,
  })) })),
  ...await media('tv', id, title_en),
}))
await writeFile(output, JSON.stringify({ schemaVersion: 1, checked, releaseSource, timelineSource, movies, series }, null, 2) + '\n')
console.log('Catalogue:', movies.length, 'movies /', series.length, 'series. Posters:', [...movies, ...series].filter(item => item.poster_url).length)
