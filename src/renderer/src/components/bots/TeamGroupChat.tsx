import { useState, useRef, useEffect, useMemo } from 'react'
import { Bot, MessagesSquare, Users } from 'lucide-react'
import type { Directory, Message, Room, Run } from '../../../../shared/team/contracts'
import { createNonSecureContextUuid } from '../../../../shared/identifiers/non-secure-context-uuid'
import { useTeamCopy } from '../team/team-copy'
import { useTimeline } from '../team/use-team-timeline'
import { refreshTeam, useTeamCatalog } from '../team/team-catalog'
import { Button } from '@/components/ui/button'
import { appStoreActions } from '@/store/actions'
import { GroupChatHeading } from './BotGroupChatHeader'
import type { GroupChatProps } from './BotGroupChat'
import { useTeamGroupComposer } from './use-team-group-composer'
import { NativeChatComposer } from '../native-chat/composer/NativeChatComposer'
import type { NativeChatComposerHandle } from '../native-chat/composer/native-chat-composer-types'
import { NativeChatMentionNamesContext } from '../native-chat/native-chat-markdown-mentions'
import { NativeChatTranscriptColumn } from '../native-chat/NativeChatTranscriptColumn'
import { BOT_GROUP_TRANSCRIPT_COLUMN_CLASS } from '../native-chat/appearance/native-chat-appearance-style'
import { NativeChatTranscriptViewport } from '../native-chat/NativeChatTranscriptViewport'
import { NativeChatDock, NativeChatDockTranscript } from '../native-chat/pane/dock/NativeChatDock'
import { useNativeChatSurface } from '../native-chat/use-native-chat-surface'
import { NativeChatSurface, NativeChatSurfaceFindBar } from '../native-chat/NativeChatSurface'
import { MessageRow } from '../native-chat/messages/rows/NativeChatMessageRow'
import { useBotTranscriptFollow } from './use-bot-transcript-follow'
import { BOT_GROUP_DRAFT_SCOPE_PREFIX } from '../native-chat/drafts/native-chat-draft-scope'
import { botGroupOwnerMessageBlocks } from '../../../../shared/bots/bot-group'
import type { NativeChatMessage } from '../../../../shared/native-chat/native-chat-types'
import { BotGroupTranscriptRows, useBotGroupTranscriptRows } from './bot-group-transcript-rows'

export function TeamGroupChat(props: GroupChatProps) {
  const { config, directory, rooms, offline } = useTeamCatalog()
  const copy = useTeamCopy()
  const room = rooms.find((r) => `team:${r.roomId}` === props.roomId)
  const { tabId } = props
  useEffect(() => {
    if (room?.title) {
      appStoreActions.setTabLabel(tabId, room.title)
    }
  }, [room?.title, tabId])
  return room && config && directory ? (
    <Conversation {...props} room={room} self={config.memberId} directory={directory} />
  ) : (
    <p role="status" className="p-4 text-sm text-muted-foreground">
      {offline ? copy.offline : directory ? copy.removed : copy.loading}
    </p>
  )
}

function Conversation({
  directory,
  room,
  self,
  tabId,
  roomId,
  isVisible,
  isFocusedGroup
}: GroupChatProps & { directory: Directory; room: Room; self: string }) {
  const copy = useTeamCopy()
  const { messages, runs, error } = useTimeline(room.roomId, isVisible)
  const [membersOpen, setMembersOpen] = useState(false)
  const [changing, setChanging] = useState(false)
  const [memberError, setMemberError] = useState('')
  const [root, setRoot] = useState<string>()
  const [reply, setReply] = useState<Message>()
  const agents = directory.agents.filter((a) => a.published)
  const people = [...directory.humans, ...agents]
  const names = new Map(people.map((p) => [p.actorId, p.displayName]))
  const display = (id: string) => names.get(id) ?? `${copy.former} · ${id.slice(0, 6)}`
  const byId = new Map(messages.map((m) => [m.messageId, m]))
  const grouped = new Map<string, Run[]>()
  for (const run of Object.values(runs)) {
    grouped.set(run.triggerId, [...(grouped.get(run.triggerId) ?? []), run])
  }
  const counts = new Map<string, number>()
  for (const m of messages) {
    if (m.threadRootId) {
      counts.set(m.threadRootId, (counts.get(m.threadRootId) ?? 0) + 1)
    }
  }
  const visible = useMemo(
    () => messages.filter((m) => m.threadRootId === root || m.messageId === root),
    [messages, root]
  )
  const native = useMemo(
    () =>
      visible.map((m): NativeChatMessage => ({
        id: m.messageId,
        role: m.authorId === self ? 'user' : 'assistant',
        blocks: botGroupOwnerMessageBlocks(m),
        timestamp: Date.parse(m.createdAt),
        source: 'transcript'
      })),
    [visible, self]
  )
  const [rows] = useState(() => new BotGroupTranscriptRows())
  useBotGroupTranscriptRows(rows, 'room', native)
  const working = Object.values(runs).some(
    (r) => r.threadRootId === root && ['queued', 'claimed', 'running'].includes(r.status)
  )
  const {
    jumpToLatest,
    scrollMessageToTop,
    transcriptRef,
    scrollRef,
    scrollerProps,
    toolRunScroll,
    forwardedGesture,
    showJump,
    contentRef
  } = useBotTranscriptFollow({
    rows,
    itemCount: visible.length,
    isWorking: working,
    isVisible
  })
  const scope = `${BOT_GROUP_DRAFT_SCOPE_PREFIX}${roomId}:${self}:${root ?? 'main'}`
  const composerRef = useRef<NativeChatComposerHandle>(null)
  const surface = useNativeChatSurface({
    tabId,
    sessionId: scope,
    isVisible,
    isFocusedGroup,
    composerRef,
    transcriptRef: transcriptRef,
    fileLinkContext: null,
    composerReady: true,
    conversationShown: visible.length > 0,
    menu: { showTerminalPaneActions: false },
    sessionHistory: 'workspace'
  })
  const { target, transport, failure } = useTeamGroupComposer({
    directory,
    room,
    self,
    scope,
    root,
    reply: reply?.messageId,
    sent: () => {
      setReply(undefined)
      jumpToLatest()
    }
  })
  const namesInRoom = target.mentions.map((member) => member.name).join('\n')
  const mentionNames = useMemo(() => (namesInRoom ? namesInRoom.split('\n') : []), [namesInRoom])
  async function change(actorId: string, active: boolean) {
    setChanging(true)
    setMemberError('')
    try {
      await window.api.team.call('member', {
        key: createNonSecureContextUuid(),
        roomId: room.roomId,
        actorId,
        active
      })
      await refreshTeam()
    } catch {
      setMemberError(copy.changeFailed)
    }
    setChanging(false)
  }
  function enter(id?: string) {
    jumpToLatest()
    setReply(undefined)
    setRoot(id)
  }
  return (
    <NativeChatSurface surface={surface} working={working} data-bot-group={roomId}>
      <GroupChatHeading title={room.title}>
        {root && (
          <Button size="xs" variant="outline" onClick={() => enter()}>
            {copy.back}
          </Button>
        )}
        {room.kind === 'group' && (
          <Button size="xs" variant="ghost" onClick={() => setMembersOpen((v) => !v)}>
            <Users />
            {copy.members(room.members.length)}
          </Button>
        )}
      </GroupChatHeading>
      {membersOpen && (
        <section className="scrollbar-sleek max-h-44 overflow-auto border-b p-3">
          <p className="mb-2 text-xs text-muted-foreground">{copy.memberHistory}</p>
          {Array.from(new Set([...room.members, ...people.map((p) => p.actorId)])).map((id) => {
            const joined = room.members.includes(id)
            if (!joined && room.ownerId !== self) {
              return null
            }
            return (
              <div key={id} className="flex items-center justify-between gap-2 py-1 text-sm">
                <span className="truncate">
                  {display(id)} {id === room.ownerId ? copy.owner : ''}
                </span>
                {room.ownerId === self && id !== self && (
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={changing}
                    onClick={() => void change(id, !joined)}
                  >
                    {joined ? copy.remove : copy.add}
                  </Button>
                )}
              </div>
            )
          })}
          {memberError && (
            <p role="alert" className="text-xs text-destructive">
              {memberError}
            </p>
          )}
        </section>
      )}
      <NativeChatDockTranscript>
        <NativeChatMentionNamesContext.Provider value={mentionNames}>
          <NativeChatTranscriptViewport
            scrollRef={scrollRef}
            scrollerProps={scrollerProps}
            toolRunScroll={toolRunScroll}
            forwardedGesture={forwardedGesture}
            showJump={showJump}
            onJump={jumpToLatest}
            memoryKey={scope}
            overlays={<NativeChatSurfaceFindBar surface={surface} isVisible={isVisible} />}
          >
            <NativeChatTranscriptColumn
              ref={contentRef}
              className={BOT_GROUP_TRANSCRIPT_COLUMN_CLASS}
            >
              {visible.length === 0 && (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
                  <MessagesSquare />
                  {room.kind === 'group' ? copy.groupStart : copy.dmStart}
                </div>
              )}
              {visible.map((m, index) => {
                const quote = m.replyToId ? byId.get(m.replyToId) : undefined
                const turns = grouped.get(m.messageId) ?? []
                return (
                  <article key={m.messageId} className="group border-b py-3 last:border-0">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {m.authorKind === 'agent' && <Bot className="size-4" />}
                      <strong className="text-foreground">{m.authorName}</strong>
                      <time dateTime={m.createdAt}>
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </time>
                      <div className="ml-auto flex">
                        <Button size="xs" variant="ghost" onClick={() => setReply(m)}>
                          {copy.reply}
                        </Button>
                        {!root && (
                          <Button size="xs" variant="ghost" onClick={() => enter(m.messageId)}>
                            {copy.thread} {counts.get(m.messageId) ?? ''}
                          </Button>
                        )}
                      </div>
                    </div>
                    {quote && (
                      <p className="my-1 truncate border-l-2 pl-2 text-xs text-muted-foreground">
                        {quote.authorName} · {quote.text}
                      </p>
                    )}
                    <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap break-words">
                      {room.kind === 'group' &&
                        m.mentionIds.map((id) => (
                          <span className="mr-1.5 rounded bg-muted px-1 text-xs" key={id}>
                            @{display(id)}
                          </span>
                        ))}
                    </p>
                    <MessageRow
                      message={native[index]}
                      onScrollMessageToTop={scrollMessageToTop}
                      expandSignal={false}
                      runtimeContext={null}
                    />
                    {turns.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {turns.map((run) => (
                          <span
                            key={run.runId}
                            className="rounded-md border px-2 py-1 text-xs text-muted-foreground"
                          >
                            {display(run.agentId)} · {copy[run.status]}
                            {run.reason ? ` · ${run.reason}` : ''}
                            {run.status === 'needs_review' && (
                              <code className="ml-1 select-text">{run.runId}</code>
                            )}
                          </span>
                        ))}
                      </div>
                    )}
                  </article>
                )
              })}
            </NativeChatTranscriptColumn>
          </NativeChatTranscriptViewport>
        </NativeChatMentionNamesContext.Provider>
      </NativeChatDockTranscript>
      <NativeChatDock active={isVisible}>
        {reply && (
          <div className="flex items-center gap-2 px-4 text-xs">
            <span className="flex-1 truncate text-muted-foreground">
              {copy.reply} {reply.authorName} · {reply.text}
            </span>
            <Button variant="ghost" size="xs" onClick={() => setReply(undefined)}>
              {copy.cancel}
            </Button>
          </div>
        )}
        {(failure || error) && (
          <p role="alert" className="px-4 text-xs text-destructive">
            {error ? copy[error] : failure}
          </p>
        )}
        <NativeChatComposer
          key={scope}
          ref={composerRef}
          terminalTabId={tabId}
          paneKey={scope}
          draftScopeKey={scope}
          targetPtyId={null}
          agent="unknown"
          structuredTransport={transport}
          room={target}
          isWorking={false}
          canSend={error !== 'removed'}
        />
      </NativeChatDock>
    </NativeChatSurface>
  )
}
