import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { RowShell, PersonAvatar } from './BotTeamShareRows'
import { useTeamCatalog, refreshTeam } from '@/components/team/team-catalog'
import { useTeamCopy } from '@/components/team/team-copy'
import type { Bot } from '../../../../../shared/bot-types'

// LAN consent is for the whole team and this launch only. Never turn a directory
// entry into a cloud account, invite or device pairing.
export function useTeamAccess({ bot, onClose }: { bot: Bot; onClose: () => void }) {
  const { config, directory, offline } = useTeamCatalog()
  const copy = useTeamCopy()
  const local =
    bot.hostId === 'local' && directory?.localBots?.find((item) => item.localBotId === bot.id)
  const [change, setChange] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  function back() {
    if (!busy) {
      if (change === null) {
        onClose()
      } else {
        setChange(null)
      }
    }
  }
  async function apply(shared: boolean) {
    if (busy || !local) {
      return
    }
    setBusy(true)
    try {
      await window.api.team.call('shareLocal', { localBotId: bot.id, shared })
      await refreshTeam()
      onClose()
    } catch {
      await refreshTeam()
      setChange(null)
      setFailed(true)
      setBusy(false)
    }
  }
  return {
    confirming: change !== null && !!local,
    action: change ? copy.share : copy.withdraw,
    warning: change ? copy.shareWarning : copy.withdrawWarning,
    confirmLabel: change ? copy.confirmShare : copy.confirmWithdrawal,
    confirm: () => {
      if (change !== null) {
        void apply(change)
      }
    },
    back,
    busy,
    form: (
      <>
        <div className="space-y-2 px-6 py-4 text-sm">
          <p>
            {copy.allMembers} · {config?.url}
          </p>
        </div>
        <div className="scrollbar-sleek min-h-0 max-h-64 overflow-auto pb-2">
          <ul>
            {directory?.humans
              .filter((p) => p.actorId !== config?.memberId)
              .map((p) => (
                <RowShell
                  key={p.actorId}
                  avatar={<PersonAvatar />}
                  name={p.displayName}
                  subline={p.actorId.slice(0, 6)}
                  trailing={null}
                />
              ))}
          </ul>
          <p className="px-6 text-xs text-muted-foreground">
            {offline
              ? copy.offline
              : !directory
                ? copy.loading
                : local
                  ? copy.localHint
                  : copy.noWorker}
          </p>
          {failed && (
            <p role="alert" className="px-6 text-destructive">
              {copy.notConfirmed}
            </p>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 border-t px-6 py-4">
          <Button variant="ghost" onClick={back}>
            {copy.cancel}
          </Button>
          {local && (
            <Button
              disabled={busy || (offline && !local.shared)}
              onClick={() => setChange(!local.shared)}
            >
              {local.shared ? copy.withdraw : copy.share}
            </Button>
          )}
        </div>
      </>
    )
  }
}
export type TeamAccess = ReturnType<typeof useTeamAccess>
