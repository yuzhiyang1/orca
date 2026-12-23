import { useState } from 'react'
import { Bot, Hash, MessagesSquare } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useTeamCatalog, refreshTeam } from '../team/team-catalog'
import { useTeamCopy } from '../team/team-copy'
import { openTeamRoom } from '../team/open-team-room'
import { createNonSecureContextUuid as uuid } from '../../../../shared/identifiers/non-secure-context-uuid'
import type { Agent, Room } from '../../../../shared/team/contracts'

export function TeamRoomRows({ active }: { active: string | null }) {
  const { config, directory, rooms, offline } = useTeamCatalog()
  const copy = useTeamCopy()
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<Agent>()
  if (!config) {
    return null
  }
  const direct = rooms.filter((r) => r.kind === 'direct')
  const agents =
    directory?.agents.filter((a) => a.published || (directory.maintainer && !a.ownerId)) ?? []
  async function perform(action: () => Promise<Room | void>) {
    setBusy(true)
    try {
      const room = await action()
      await refreshTeam()
      if (room) {
        void openTeamRoom(room, copy.notConfirmed)
      }
    } catch {
      toast.error(copy.notConfirmed)
    }
    setBusy(false)
    setConfirm(undefined)
  }
  function dm(id: string) {
    const existing = direct.find((r) => r.members.includes(id))
    if (existing) {
      void openTeamRoom(existing, copy.notConfirmed)
    } else {
      void perform(() =>
        window.api.team.call('create', { key: uuid(), kind: 'direct', members: [id] })
      )
    }
  }
  return (
    <div className="flex shrink-0 flex-col gap-0.5 pb-1">
      <div className="truncate px-2 py-1 text-xs text-muted-foreground" title={config.url}>
        {copy.team} ·{' '}
        {directory?.humans.find((p) => p.actorId === config.memberId)?.displayName ?? config.url}
      </div>
      {offline && (
        <p role="status" className="px-2 text-xs text-destructive">
          {copy.offline}
        </p>
      )}
      {rooms
        .filter(
          (r) =>
            r.kind === 'group' || !agents.some((a) => a.published && r.members.includes(a.actorId))
        )
        .map((room) => (
          <Button
            key={room.roomId}
            variant={active === `team:${room.roomId}` ? 'secondary' : 'ghost'}
            size="sm"
            className="w-full justify-start"
            onClick={() => void openTeamRoom(room, copy.notConfirmed)}
          >
            {room.kind === 'group' ? <Hash /> : <MessagesSquare />}
            <span className="truncate">{room.title}</span>
          </Button>
        ))}
      {agents.map((a) => {
        const open =
          a.published &&
          direct.some((r) => r.members.includes(a.actorId) && active === `team:${r.roomId}`)
        return (
          <div key={a.actorId}>
            <div className="flex items-center">
              <Button
                size="sm"
                variant={open ? 'secondary' : 'ghost'}
                disabled={busy || !a.published}
                className="min-w-0 flex-1 justify-start"
                onClick={() => dm(a.actorId)}
                title={`${copy.direct} · ${a.displayName} · ${a.actorId.slice(0, 6)}`}
              >
                <Bot />
                <span className="truncate">
                  {a.displayName}
                  {a.online ? '' : copy.offlineTag}
                </span>
              </Button>
              {directory?.maintainer && !a.ownerId && (
                <Button size="xs" variant="ghost" disabled={busy} onClick={() => setConfirm(a)}>
                  {a.published ? copy.withdraw : copy.share}
                </Button>
              )}
            </div>
            {confirm?.actorId === a.actorId && (
              <div className="px-2 py-1 text-xs">
                <p>{confirm.published ? copy.withdrawWarning : copy.shareWarning}</p>
                <Button
                  size="xs"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setConfirm(undefined)}
                >
                  {copy.cancel}
                </Button>
                <Button
                  size="xs"
                  disabled={busy}
                  onClick={() =>
                    void perform(async () => {
                      await window.api.team.call('publish', {
                        agentId: confirm.actorId,
                        key: uuid(),
                        expectedRevision: confirm.revision,
                        published: !confirm.published
                      })
                    })
                  }
                >
                  {confirm.published ? copy.confirmWithdrawal : copy.confirmShare}
                </Button>
              </div>
            )}
          </div>
        )
      })}
      {directory && !agents.length && (
        <p className="px-2 text-xs text-muted-foreground">{copy.empty}</p>
      )}
    </div>
  )
}
