import { pollVisible } from './poll-visible'
import { useEffect, useState, useRef } from 'react'
import type { Message, Run } from '../../../../shared/team/contracts'
import { refreshTeam as refresh } from './team-catalog'

export function useTimeline(roomId: string, active: boolean) {
  const [messages, setMessages] = useState<Message[]>([])
  const [runs, setRuns] = useState<Record<string, Run>>({})
  const [error, setError] = useState<'' | 'gap' | 'removed' | 'reconnect'>('')
  const cursorRef = useRef(0)
  useEffect(() => {
    if (!active) {
      return
    }
    let alive = true
    let after = cursorRef.current
    const dispose = pollVisible(async () => {
      try {
        const page = await window.api.team.call('events', { roomId, after })
        if (!alive) {
          return null
        }
        const added: Message[] = []
        const changes: Record<string, Run> = {}
        let memberChanged = false
        let cursor = after
        for (const item of page.events) {
          if (item.roomId !== roomId || item.seq !== cursor + 1) {
            setError('gap')
            return 2000
          }
          cursor = item.seq
          if (item.kind === 'message.created') {
            added.push(item.data)
          }
          if (item.kind === 'run.changed') {
            changes[item.data.runId] = item.data
          }
          if (item.kind === 'member.changed' && after > 0) {
            memberChanged = true
          }
        }
        if (added.length) {
          setMessages((old) => [...old, ...added])
        }
        if (Object.keys(changes).length) {
          setRuns((old) => ({ ...old, ...changes }))
        }
        if (memberChanged) {
          void refresh()
        }
        after = cursor
        cursorRef.current = cursor
        setError('')
        return 0
      } catch (e) {
        if (!alive) {
          return null
        }
        if (String(e).includes('MEMBER_REMOVED')) {
          setMessages([])
          setRuns({})
          setError('removed')
          void refresh()
          return null
        }
        setError('reconnect')
        return 2000
      }
    })
    return () => {
      alive = false
      dispose()
    }
  }, [roomId, active])
  return { messages, runs, error }
}
