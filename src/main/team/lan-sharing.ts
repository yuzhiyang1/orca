import { z } from 'zod'
import { readClientConfig, teamHeaders } from './client'
import { request } from './http'
import type { BotListing, WorkerPost } from './worker'

// Only this process knows about unshared bots. Consent expires when the desktop exits.
export function createLanSharing(list: () => BotListing[]) {
  const config = readClientConfig()
  const workspace = z.uuid().parse(process.env.ORCA_TEAM_LAN_ID)
  if (!config) {
    throw new Error('TEAM_NOT_CONFIGURED')
  }
  const headers = { ...teamHeaders(config), 'X-Orca-Team-Workspace': workspace }
  const post: WorkerPost = (path, body) =>
    request(`${config.url}/v1/runner/${path}`, 'POST', body, headers)
  const selected = new Set<string>()
  let synchronize: (() => Promise<void>) | undefined
  return {
    workspace,
    hostId: `lan:${config.memberId}`,
    post,
    onSync(sync: () => Promise<void>) {
      synchronize = sync
    },
    localBots: () => list().map((bot) => ({ ...bot, shared: selected.has(bot.localBotId) })),
    list: () => list().filter((bot) => selected.has(bot.localBotId)),
    async change(botId: string, shared: boolean) {
      if (!synchronize) {
        throw new Error('RUNNER_NOT_READY')
      }
      if (shared && !list().some((bot) => bot.localBotId === botId)) {
        throw new Error('UNKNOWN_BOT')
      }
      if (shared) {
        selected.add(botId)
      } else {
        selected.delete(botId)
      }
      try {
        await synchronize()
      } catch (error) {
        selected.delete(botId)
        throw error
      }
    }
  }
}
export type LanSharing = ReturnType<typeof createLanSharing>
