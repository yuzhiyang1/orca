import { useSyncExternalStore } from 'react'
import type { ClientConfig, Directory, Room } from '../../../../shared/team/contracts'
import { pollVisible } from './poll-visible'

type Catalog = {
  config: ClientConfig | null
  directory: Directory | null
  rooms: Room[]
  offline: boolean
}

let state: Catalog = { config: null, directory: null, rooms: [], offline: false }
const listeners = new Set<() => void>()
let stop: (() => void) | undefined
let latest = 0
function update(next: Catalog) {
  state = next
  for (const listener of listeners) {
    listener()
  }
}

export async function refreshTeam() {
  const request = ++latest
  try {
    const [directory, { rooms }] = await Promise.all([
      window.api.team.call('directory', null),
      window.api.team.call('rooms', null)
    ])
    if (latest === request) {
      update({ ...state, directory, rooms, offline: false })
    }
  } catch {
    if (latest === request && !state.offline) {
      update({ ...state, offline: true })
    }
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  stop ??= pollVisible(async () => {
    if (!state.config) {
      const config = await window.api?.team?.config?.().catch(() => null)
      if (!config) {
        return null
      }
      update({ ...state, config })
    }
    await refreshTeam()
    return 4000
  })
  return () => {
    listeners.delete(listener)
    if (!listeners.size) {
      stop?.()
      stop = undefined
    }
  }
}

export function useTeamConfig() {
  return useSyncExternalStore(subscribe, () => state.config)
}

export function useTeamCatalog() {
  return useSyncExternalStore(subscribe, () => state)
}

export function useLocalSharing(id: string) {
  return useSyncExternalStore(
    subscribe,
    () => state.directory?.localBots?.find((b) => b.localBotId === id)?.shared
  )
}
