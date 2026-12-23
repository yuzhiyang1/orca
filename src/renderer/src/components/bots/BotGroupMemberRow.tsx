import { useId } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { getTranslatedExecutionHostLabel } from '@/runtime/hosts/display/execution-host-label'
import type { Bot } from '../../../../shared/bot-types'
import {
  LOCAL_EXECUTION_HOST_ID,
  type ExecutionHostId
} from '../../../../shared/execution-host/execution-host'
import { BotAvatar } from './BotAvatar'
import { BotPickRow } from './BotPickList'
import { useBotHostLabel } from './use-bot-host-label'

export function BotGroupMemberRow({
  bot,
  purpose,
  on,
  pop,
  disabled,
  showHost,
  hostLabel,
  compact,
  describedBy,
  onToggle
}: {
  bot: Bot
  purpose: string | null
  on: boolean
  pop: boolean
  disabled: boolean
  /** Bots span more than one computer: say which one this is. */
  showHost: boolean
  hostLabel?: string
  compact: boolean
  /** Why it can't be picked. */
  describedBy?: string
  onToggle: () => void
}): React.JSX.Element {
  return (
    <BotPickRow
      role="checkbox"
      aria-checked={on}
      aria-label={hostLabel ? [bot.name, purpose, hostLabel].filter(Boolean).join(' ') : undefined}
      disabled={disabled}
      aria-describedby={describedBy}
      // A pointer pick leaves focus in the name field, so its Tab suggestion still works.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onToggle}
      picture={
        <BotAvatar
          bot={bot}
          className={compact ? 'size-6 rounded-md text-xs' : 'size-7 rounded-lg text-sm'}
        />
      }
      name={bot.name}
      detail={purpose}
      on={on}
      pop={pop}
      indicator={compact ? 'checkbox' : 'badge'}
      trailing={showHost ? <MemberHost hostId={bot.hostId} /> : null}
    />
  )
}

function useMemberHost(hostId: ExecutionHostId): string {
  const t = useTranslate()
  const remote = useBotHostLabel(hostId)
  // Matches the dialog's own words ("…at least one bot on this computer").
  return hostId === LOCAL_EXECUTION_HOST_ID
    ? t('bots.groups.thisComputer', 'This computer')
    : (remote ?? getTranslatedExecutionHostLabel(hostId, t))
}

function MemberHost({ hostId }: { hostId: ExecutionHostId }): React.JSX.Element {
  const host = useMemberHost(hostId)
  return <span className="max-w-32 shrink-0 truncate text-xs text-muted-foreground">{host}</span>
}

export function BotGroupMemberHostGroup({
  hostId,
  showLabel,
  renderMembers
}: {
  hostId: ExecutionHostId
  showLabel: boolean
  renderMembers: (hostLabel?: string) => React.ReactNode
}): React.JSX.Element {
  const host = useMemberHost(hostId)
  const labelId = useId()
  return (
    <div
      role={showLabel ? 'group' : undefined}
      aria-labelledby={showLabel ? labelId : undefined}
      className="shrink-0"
    >
      {showLabel ? (
        <div
          id={labelId}
          className="truncate px-2 pt-1 pb-0.5 text-2xs font-medium text-muted-foreground"
        >
          {host}
        </div>
      ) : null}
      {renderMembers(showLabel ? host : undefined)}
    </div>
  )
}

export function BotGroupMemberHints({
  canMix,
  someElsewhere,
  someRelayedWsl
}: {
  canMix: boolean
  someElsewhere: boolean
  someRelayedWsl: boolean
}) {
  const t = useTranslate()
  return (
    <>
      {someElsewhere ? (
        <p id="bot-group-same-computer" className="mt-2 text-xs text-muted-foreground">
          {canMix
            ? t(
                'bots.groups.pairedComputersOnly',
                'Groups can add bots only from paired computers.'
              )
            : t('bots.groups.sameComputer', 'Bots in a group must be on the same computer.')}
        </p>
      ) : null}
      {someRelayedWsl ? (
        <p id="bot-group-relayed-wsl" className="mt-2 text-xs text-muted-foreground">
          {t(
            'bots.groups.relayedWslUnsupported',
            "Bots on another computer's WSL host can only be in a group with bots on that same host."
          )}
        </p>
      ) : null}
    </>
  )
}
