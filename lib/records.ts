export type Kind = 'watch' | 'episode' | 'favorite' | 'rating' | 'settings'
export type Value = boolean | number | { spoiler_mode: boolean, theme: 'dark' | 'dim' }
export interface RecordEntry {
  kind: Kind
  key: string
  value: Value
  updatedAt: string
  version: number
  watchedAt?: string | null
  count?: number
}
export interface Mutation {
  id: string
  entry: RecordEntry
  base: number
}
export interface Snapshot {
  records: Record<string, RecordEntry>
  queue: Mutation[]
}
export const empty = (): Snapshot => ({ records: {}, queue: [] })
export const entryId = (kind: Kind, key: string) => kind + '.' + key

export function visible(snapshot: Snapshot) {
  const records = { ...snapshot.records }
  for (const { entry } of snapshot.queue) records[entryId(entry.kind, entry.key)] = entry
  return records
}

export function applyResult(snapshot: Snapshot, mutation: Mutation, server: RecordEntry | null, accepted: boolean) {
  const id = entryId(mutation.entry.kind, mutation.entry.key)
  if (!snapshot.queue.some(item => item.id === mutation.id)) return
  if (server && server.version >= (snapshot.records[id]?.version ?? 0)) snapshot.records[id] = server
  if (!server && snapshot.records[id]?.version === mutation.base) Reflect.deleteProperty(snapshot.records, id)
  const matches = (item: Mutation) => entryId(item.entry.kind, item.entry.key) === id
  snapshot.queue = snapshot.queue.filter(item => item.id !== mutation.id && (accepted || !matches(item)))
  if (accepted) {
    for (const item of snapshot.queue.filter(matches)) item.base = server?.version ?? 0
  }
}

export function createBackup(records: Record<string, RecordEntry>) {
  return { schemaVersion: 1, exportedAt: new Date().toISOString(), records: Object.values(records) }
}

const isObject = (value: unknown): value is { [key: string]: unknown } =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const validDate = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value))

export function validateBackup(raw: unknown, validKey: (kind: Kind, key: string) => boolean): RecordEntry[] {
  if (!isObject(raw) || raw.schemaVersion !== 1 || !validDate(raw.exportedAt) || !Array.isArray(raw.records) || raw.records.length > 10000) {
    throw new Error('备份格式或版本无效。')
  }
  const seen = new Set<string>()
  return raw.records.map((item: unknown) => {
    if (!isObject(item)) throw new Error('备份含有无效记录。')
    const { kind, key, value, updatedAt, watchedAt, count } = item as unknown as RecordEntry
    const validValue = kind === 'rating' ? Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 5
      : kind === 'settings'
        ? isObject(value) && typeof value.spoiler_mode === 'boolean' && (value.theme === 'dark' || value.theme === 'dim')
        : typeof value === 'boolean'
    if (!['watch', 'episode', 'favorite', 'rating', 'settings'].includes(kind) || typeof key !== 'string' ||
      !validKey(kind, key) || !validValue || !validDate(updatedAt) ||
      (watchedAt != null && !validDate(watchedAt)) ||
      (count !== undefined && (!Number.isInteger(count) || count < 0 || count > 100000))) {
      throw new Error('备份包含未知作品或无效记录。')
    }
    const id = entryId(kind, key)
    if (seen.has(id)) throw new Error('备份包含重复记录。')
    seen.add(id)
    return { kind, key, value, updatedAt, watchedAt, count, version: 0 }
  })
}

export function mergePreview(current: Record<string, RecordEntry>, incoming: RecordEntry[]) {
  const additions = incoming.filter(item => !current[entryId(item.kind, item.key)])
  return { additions, preserved: incoming.length - additions.length }
}

export function progress(items: { id: string }[], completed: (id: string) => boolean) {
  const watched = items.filter(item => completed(item.id)).length
  return { watched, total: items.length, percent: items.length ? Math.round(100 * watched / items.length) : 0 }
}
