import type { SupabaseClient, User } from '@supabase/supabase-js'
import { defineStore } from 'pinia'
import { localAccount, changeAccount } from '../lib/database'
import { empty, visible, entryId, applyResult, mergePreview, type Kind, type Value, type RecordEntry } from '../lib/records'
import { validKey } from '../lib/catalog'

export const useArchive = defineStore('archive', () => {
  const snapshot = ref(empty())
  const records = computed(() => visible(snapshot.value))
  const user = shallowRef<User | null>(null)
  const ready = ref(false)
  const configured = ref(false)
  const syncing = ref(false)
  const offline = ref(false)
  const storageError = ref('')
  const syncError = ref('')
  const notice = ref('')
  const recovery = ref(false)
  const guestOffer = ref<RecordEntry[]>([])
  const scope = computed(() => user.value?.id ?? 'guest')
  const settings = computed(() => records.value['settings.preferences']?.value as { spoiler_mode: boolean, theme: 'dark' | 'dim' } | undefined)
  const pending = computed(() => snapshot.value.queue.length)
  let client: SupabaseClient | undefined
  let generation = 0
  let channel: BroadcastChannel | undefined

  const value = (kind: Kind, key: string) => records.value[entryId(kind, key)]?.value
  const watched = (key: string) => value('watch', key) === true
  const favorite = (key: string) => value('favorite', key) === true
  const episode = (key: string) => value('episode', key) === true
  const rating = (key: string) => Number(value('rating', key) || 0)

  async function activate(next: User | null) {
    const token = ++generation
    syncing.value = false
    syncError.value = ''
    notice.value = ''
    storageError.value = ''
    guestOffer.value = []
    ready.value = false
    snapshot.value = empty()
    user.value = next
    const id = scope.value
    try {
      const data = await localAccount(id)
      const guest = next && !localStorage.getItem('mcu-guest-choice:' + id) ? await localAccount('guest') : undefined
      if (token !== generation) return
      snapshot.value = data
      if (guest) guestOffer.value = Object.values(guest.records)
    } catch {
      if (token === generation) storageError.value = '无法打开浏览器存储，观影记录暂不可写入。'
    }
    if (token === generation) {
      ready.value = true
      void sync()
    }
  }

  async function init(api?: SupabaseClient) {
    client = api
    configured.value = !!api
    offline.value = !navigator.onLine
    if ('BroadcastChannel' in globalThis) {
      channel = new BroadcastChannel('mcu-watch-archive-v1')
      channel.onmessage = async ({ data }) => {
        if (data !== scope.value || !ready.value) return
        const token = generation
        try {
          const latest = await localAccount(data)
          if (token === generation) snapshot.value = latest
        } catch { /* The next interaction can retry. */ }
      }
    }
    const reconnect = () => { offline.value = !navigator.onLine; void sync() }
    window.addEventListener('online', reconnect)
    window.addEventListener('offline', reconnect)
    window.addEventListener('focus', reconnect)
    window.setInterval(() => { if (document.visibilityState === 'visible') reconnect() }, 25000)

    if (!api) return activate(null)
    api.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') recovery.value = true
      if (event === 'SIGNED_OUT') recovery.value = false
      const next = session?.user ?? null
      if (generation === 0 || next?.id !== user.value?.id) void activate(next)
    })
  }

  async function persist(id: string, apply: Parameters<typeof changeAccount>[1]) {
    const token = generation
    const state = await changeAccount(id, apply)
    if (scope.value === id && token === generation) {
      snapshot.value = state
      storageError.value = ''
    }
    channel?.postMessage(id)
  }

  async function writeEntries(entries: RecordEntry[], merge = false) {
    if (!ready.value || !entries.length) return false
    const id = scope.value
    try {
      await persist(id, (state) => {
        const current = visible(state)
        for (const input of entries) {
          const key = entryId(input.kind, input.key)
          if (!validKey(input.kind, input.key) || (merge && current[key])) continue
          const entry = structuredClone(toRaw(input))
          if (id === 'guest') state.records[key] = entry
          else state.queue.push({ id: crypto.randomUUID(), entry, base: state.records[key]?.version ?? 0 })
        }
      })
      void sync()
      return true
    } catch {
      if (scope.value === id) storageError.value = '记录未能写入浏览器，请重试。'
      return false
    }
  }

  function set(kind: Kind, key: string, next: Value) {
    const current = records.value[entryId(kind, key)]
    const updatedAt = new Date().toISOString()
    return writeEntries([{
      kind, key, value: next, updatedAt, version: current?.version ?? 0,
      ...((kind === 'watch' || kind === 'episode') && { watchedAt: next ? updatedAt : null }),
      ...(kind === 'watch' && { count: (current?.count ?? 0) + (next === true && current?.value !== true ? 1 : 0) }),
    }])
  }

  async function resolveGuest(merge: boolean) {
    if (!user.value) return
    const id = scope.value
    if (merge) {
      // A fresh snapshot prevents a guest import from changing a cloud record.
      if (!navigator.onLine || !(await sync())) {
        syncError.value = '联网并完成云端读取后即可合并访客记录。'
        return
      }
      if (id !== scope.value) return
      const { additions } = mergePreview(records.value, guestOffer.value)
      if (additions.length && !(await writeEntries(additions, true))) return
    }
    localStorage.setItem('mcu-guest-choice:' + id, '1')
    if (scope.value === id) guestOffer.value = []
  }

  let inFlight: Promise<boolean> | undefined
  let inFlightGeneration = -1
  function sync(): Promise<boolean> {
    if (inFlight && inFlightGeneration === generation) return inFlight
    if (!client || !user.value || !ready.value || !navigator.onLine) return Promise.resolve(false)
    const id = scope.value
    const api = client
    const token = generation
    inFlightGeneration = token
    syncing.value = true
    inFlight = Promise.resolve().then(async () => {
      try {
        while (token === generation) {
          const next = (await localAccount(id)).queue[0]
          if (!next || token !== generation) break
          const { data, error } = await api.rpc('archive_apply', { operation: { ...next, account: id } })
          if (error) throw error
          if (token !== generation) return false
          await persist(id, state => applyResult(state, next, data.entry, data.accepted))
          if (!data.accepted) notice.value = '同一记录已从其他设备更新，已采用云端版本。'
        }
        if (token !== generation) return false
        const { data, error } = await api.rpc('archive_snapshot', { account: id })
        if (error) throw error
        if (token !== generation) return false
        await persist(id, (state) => {
          for (const entry of data as RecordEntry[]) {
            const key = entryId(entry.kind, entry.key)
            if (entry.version >= (state.records[key]?.version ?? 0)) state.records[key] = entry
          }
        })
        syncError.value = ''
        return true
      } catch {
        if (token === generation) syncError.value = '云端同步暂不可用，记录仍保存在本机。'
        return false
      } finally {
        if (token === generation) {
          syncing.value = false
          inFlight = undefined
          if (pending.value && !syncError.value) queueMicrotask(() => { void sync() })
        }
      }
    })
    return inFlight
  }

  return { user, scope, ready, configured, syncing, pending, offline, storageError, syncError, notice, recovery,
    guestOffer, records, settings, init, sync, resolveGuest, writeEntries, set, watched, episode, favorite, rating }
})
