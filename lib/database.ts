import { openDB, type DBSchema } from 'idb'
import { empty, type Snapshot } from './records'

interface ArchiveDB extends DBSchema {
  accounts: { key: string, value: Snapshot }
}
let database: ReturnType<typeof openDB<ArchiveDB>> | undefined

function db() {
  return database ??= openDB<ArchiveDB>('mcu-watch-archive-v1', 1, {
    upgrade(storage) { storage.createObjectStore('accounts') },
    terminated() { database = undefined },
  }).catch((error) => {
    database = undefined
    throw error
  })
}

export async function localAccount(id: string) {
  return (await (await db()).get('accounts', id)) ?? empty()
}

export async function changeAccount(id: string, apply: (state: Snapshot) => void) {
  const tx = (await db()).transaction('accounts', 'readwrite')
  const state = (await tx.store.get(id)) ?? empty()
  apply(state)
  await tx.store.put(state, id)
  await tx.done
  return state
}
