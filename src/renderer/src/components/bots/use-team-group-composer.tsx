import { Bot, Users, UserRound } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Directory, Post, Room } from '../../../../shared/team/contracts'
import { createNonSecureContextUuid as uuid } from '../../../../shared/identifiers/non-secure-context-uuid'
import type { NativeChatStructuredComposerTransport } from '../native-chat/composer/submit/native-chat-structured-composer-transport'
import type { NativeChatComposerRoom } from '../native-chat/composer/native-chat-composer-types'
import { teamAudience } from '../team/team-mentions'
import { useTeamCopy } from '../team/team-copy'
import { NO_OPTIONS } from './use-bot-group-composer-transport'

export function useTeamGroupComposer({
  directory,
  room,
  self,
  scope,
  root,
  reply,
  sent
}: {
  directory: Directory
  room: Room
  self: string
  scope: string
  root?: string
  reply?: string
  sent: () => void
}) {
  const copy = useTeamCopy()
  const { members, everyone, resolve } = teamAudience(directory, room, self)
  const direct = room.kind === 'direct'
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const pending = useRef<Post | null>(null)
  const sending = useRef(false)
  const target: NativeChatComposerRoom = {
    placeholder: direct ? copy.ask : copy.hint,
    mentions: direct
      ? []
      : [
          ...members.map(({ id, name, agent }) => ({
            name,
            recentKey: id,
            icon: agent ? <Bot className="size-5" /> : <UserRound className="size-5" />,
            note: agent ? (agent.online ? copy.online : copy.queued) : copy.people,
            unavailable: agent && !agent.published ? copy.unavailable : undefined
          })),
          ...(everyone.length
            ? [
                {
                  name: 'everyone',
                  icon: <Users className="size-5" />,
                  note: copy.trigger(everyone.length)
                }
              ]
            : [])
        ],
    replies: direct
      ? undefined
      : {
          label: (draft) => {
            const ids = resolve(draft)
            return ids
              ? copy.trigger(ids.filter((id) => everyone.includes(id)).length)
              : copy.ambiguous
          },
          render: (label) => <span className="truncate text-xs text-muted-foreground">{label}</span>
        }
  }
  const transport: NativeChatStructuredComposerTransport = {
    sessionId: scope,
    runtime: 'local',
    runtimeEnvironmentId: null,
    capturePresentation: () => () => true,
    optionsSurface: NO_OPTIONS,
    optionSnapshot: [],
    acceptsImages: false,
    dispatchCommand: async () => ({ handled: false, accepted: false, error: null }),
    sessionCommands: [],
    sendOut: busy,
    sendBlockedReason: direct && !everyone.length ? copy.unavailable : undefined,
    onError: setFailure,
    addressReply: (text) => (resolve(text) === null ? { error: copy.ambiguous } : { text }),
    send: async (text, attachments) => {
      const mentionIds = resolve(text)
      if (
        sending.current ||
        !mentionIds ||
        attachments.length ||
        !text.trim() ||
        text.length > 16000
      ) {
        setFailure(mentionIds ? copy.sendFailed : copy.ambiguous)
        return false
      }
      const post: Post = {
        text,
        mentionIds,
        threadRootId: root,
        replyToId: reply,
        clientMessageId: pending.current?.clientMessageId ?? uuid()
      }
      if (pending.current && JSON.stringify(post) !== JSON.stringify(pending.current)) {
        post.clientMessageId = uuid()
      }
      pending.current = post
      sending.current = true
      setBusy(true)
      setFailure(null)
      const delivered = await window.api.team.call('send', { roomId: room.roomId, post }).then(
        () => true,
        () => false
      )
      sending.current = false
      setBusy(false)
      if (!delivered) {
        setFailure(copy.sendFailed)
        return false
      }
      pending.current = null
      sent()
      return true
    }
  }
  return { target, transport, failure }
}
