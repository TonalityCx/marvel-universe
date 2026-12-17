import catalog from '../data/catalog.json'
import type { Kind } from './records'

export const movies = catalog.movies
export const series = catalog.series
export const sources = { release: catalog.releaseSource, timeline: catalog.timelineSource }
export const phases = ['第一阶段', '第二阶段', '第三阶段', '第四阶段', '第五阶段', '第六阶段']
export const roman = ['I', 'II', 'III', 'IV', 'V', 'VI']
export type Movie = (typeof movies)[number]
export type Series = (typeof series)[number]
const seriesIds = new Set(series.map(item => item.id))
const episodeIds = new Set(series.flatMap(item => item.seasons.flatMap(season => season.episodes.map(episode => episode.id))))
const movieIds = new Set(movies.map(item => item.id))
export const released = (movie: Movie) => movie.status === 'released'

export function validKey(kind: Kind, id: string) {
  switch (kind) {
    case 'episode': return episodeIds.has(id)
    case 'watch': return movies.some(movie => movie.id === id && released(movie))
    case 'rating':
    case 'favorite': return movieIds.has(id) || seriesIds.has(id)
    case 'settings': return id === 'preferences'
  }
}

export function movieFilter(list: Movie[], query: string, state: string, hasWatched: (id: string) => boolean, phase = 0) {
  const needle = query.toLowerCase().trim().replace(/\s/g, '')
  return list.filter((item) => {
    if (phase && item.phase !== phase) return false
    if (![item.title_zh,item.title_en,item.slug,item.release_date].some(value => value.toLowerCase().replace(/\s/g, '').includes(needle))) return false
    if (state === 'upcoming') return !released(item)
    if (state === 'watched') return released(item) && hasWatched(item.id)
    if (state === 'unwatched') return released(item) && !hasWatched(item.id)
    return true
  })
}
