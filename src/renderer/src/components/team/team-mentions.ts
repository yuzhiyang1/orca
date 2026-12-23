import { namedRoomMentions } from '../../../../shared/bots/bot-group-mentions'
import type { Directory, Room } from '../../../../shared/team/contracts'

export function teamAudience(directory: Directory, room: Room, self: string) {
  const candidates = [...directory.humans, ...directory.agents].filter(
    (person) => person.actorId !== self && room.members.includes(person.actorId)
  )
  const members = candidates.map((p) => {
    const name = p.displayName
    const same = (other: string) => other.toLocaleLowerCase() === name.toLocaleLowerCase()
    const qualify =
      same('everyone') || candidates.some((q) => q.actorId !== p.actorId && same(q.displayName))
    return {
      id: p.actorId,
      name: qualify ? `${name} · ${p.actorId.slice(0, 6)}` : name,
      agent: directory.agents.find((a) => a.actorId === p.actorId)
    }
  })
  const everyone = members.filter((p) => p.agent?.published).map((p) => p.id)
  function resolve(text: string) {
    if (room.kind === 'direct') {
      return everyone.length ? [] : null
    }
    const matches = namedRoomMentions(text, members, everyone)
    if (
      matches.some(
        (m) =>
          m.match === 'ambiguous' ||
          m.match === 'none' ||
          // A qualified name in an old draft must not silently resolve to a shorter
          // name after another team member or bot leaves.
          /^\s+·\s+/u.test(text.slice(m.end))
      )
    ) {
      return null
    }
    const ids = [...new Set(matches.flatMap((m) => m.ids))]
    return members.some((p) => p.agent && !p.agent.published && ids.includes(p.id)) ? null : ids
  }
  return { members, everyone, resolve }
}
