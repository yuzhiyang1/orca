import { toast } from 'sonner'
import { LOCAL_EXECUTION_HOST_ID } from '../../../../shared/execution-host/execution-host'
import type { Room } from '../../../../shared/team/contracts'
import { openBotGroupRoom } from '@/lib/bot-group-catalog'

let opening = 0
export async function openTeamRoom(room: Room, onFailure: string) {
  const intent = ++opening
  const current = () => opening === intent
  try {
    const home = await window.api.team.call('roomHome', { roomId: room.roomId })
    if (current()) {
      await openBotGroupRoom(
        { ...home, hostId: LOCAL_EXECUTION_HOST_ID, name: room.title },
        `team:${room.roomId}`,
        room.title,
        current
      )
    }
  } catch {
    if (current()) {
      toast.error(onFailure)
    }
  }
}
