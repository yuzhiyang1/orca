import { Button } from '@/components/ui/button'
import { Bot, UserRound } from 'lucide-react'
import { useRef } from 'react'
import { createNonSecureContextUuid as uuid } from '../../../../shared/identifiers/non-secure-context-uuid'
import { useTeamCatalog, refreshTeam } from '../team/team-catalog'
import { useTeamCopy } from '../team/team-copy'
import { openTeamRoom } from '../team/open-team-room'
import { BotPickRow, filterByName } from './BotPickList'

export function useTeamRoster() {
  const { config, directory, offline } = useTeamCatalog()
  const copy = useTeamCopy()
  const request = useRef<{ body: string; key: string } | null>(null)
  const choices = [
    ...(directory?.humans.filter((h) => h.actorId !== config?.memberId) ?? []),
    ...(directory?.agents.filter((a) => a.published) ?? [])
  ]
  async function create(title: string, members: string[]) {
    const body = JSON.stringify([title, members])
    if (request.current?.body !== body) {
      request.current = { body, key: uuid() }
    }
    const saved = await window.api.team.call('create', {
      kind: 'group',
      title,
      members,
      key: request.current.key
    })
    await refreshTeam()
    void openTeamRoom(saved, copy.notConfirmed)
  }
  return {
    config,
    copy,
    choices,
    valid: (ids: string[]) =>
      !!directory &&
      !offline &&
      ids.length > 0 &&
      ids.length <= 64 &&
      ids.every((id) => choices.some((p) => p.actorId === id)),
    create,
    rows(query: string, selected: string[], saving: boolean, toggle: (id: string) => void) {
      return (
        <>
          <p className="px-2 py-1 text-xs text-muted-foreground">
            {offline ? copy.offline : !directory ? copy.loading : copy.history}
          </p>
          {filterByName(choices, query, (p) => p.displayName).map((person) => {
            const agent = directory?.agents.find((a) => a.actorId === person.actorId)
            const on = selected.includes(person.actorId)
            const duplicate = choices.some(
              (p) => p.actorId !== person.actorId && p.displayName === person.displayName
            )
            return (
              <BotPickRow
                key={person.actorId}
                role="checkbox"
                aria-checked={on}
                on={on}
                indicator="checkbox"
                name={person.displayName}
                detail={
                  (agent ? (agent.online ? copy.online : copy.queued) : copy.people) +
                  (duplicate ? ` · ${person.actorId.slice(0, 6)}` : '')
                }
                picture={agent ? <Bot className="size-5" /> : <UserRound className="size-5" />}
                disabled={saving}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => toggle(person.actorId)}
              />
            )
          })}
        </>
      )
    }
  }
}

export function GroupDestination({
  team,
  disabled,
  toggle
}: {
  team: boolean
  disabled: boolean
  toggle: () => void
}) {
  const copy = useTeamCopy()
  return (
    <div className="flex gap-1">
      {[true, false].map((value) => (
        <Button
          key={String(value)}
          size="xs"
          variant={value === team ? 'secondary' : 'ghost'}
          disabled={disabled}
          aria-pressed={value === team}
          onClick={() => {
            if (value !== team) {
              toggle()
            }
          }}
        >
          {value ? copy.team : copy.local}
        </Button>
      ))}
    </div>
  )
}
