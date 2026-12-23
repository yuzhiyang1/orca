import { app, ipcMain } from 'electron'
import type { OrcaRuntimeService } from '../runtime/orca-runtime'
import type { LanSharing } from './lan-sharing'

let sharing: LanSharing | undefined

export function registerTeamClient(runtime: OrcaRuntimeService) {
  const client = process.env.ORCA_TEAM_URL ? import('./client') : null
  ipcMain.handle('team:config', async () => (client ? (await client).readClientConfig() : null))
  ipcMain.handle('team:request', async (_event, operation: unknown, input: unknown) => {
    if (!client) {
      throw new Error('TEAM_NOT_CONFIGURED')
    }
    const { callTeam, readClientConfig } = await client
    const config = readClientConfig()
    if (!config) {
      throw new Error('TEAM_NOT_CONFIGURED')
    }
    if (operation === 'roomHome') {
      // The existing room call validates the ID and checks current membership on the server.
      const room = await callTeam(config, 'room', input, sharing)
      const { teamRoomHome } = await import('./room-home')
      return teamRoomHome(runtime, app.getPath('userData'), config, room)
    }
    return callTeam(config, operation, input, sharing)
  })
}

export function startTeamRunner(runtime: OrcaRuntimeService) {
  if (
    !process.env.ORCA_TEAM_LAN_ID &&
    (!process.env.ORCA_TEAM_HOST_ID || !process.env.ORCA_TEAM_BOT_IDS)
  ) {
    return
  }
  const controller = new AbortController()
  app.once('will-quit', () => controller.abort())
  void import('./runner')
    .then((module) =>
      module.runTeamHost(runtime, app.getPath('userData'), controller.signal, (local) => {
        sharing = local
      })
    )
    .catch(() => console.warn('[team] runner stopped, check host configuration'))
}
