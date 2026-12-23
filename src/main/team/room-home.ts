import { createHash } from 'node:crypto'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import type { ClientConfig } from '../../shared/team/contracts'
import { durableWriteTempPath, writeFileDurable } from '../filesystem/durable-file-write'
import type { OrcaRuntimeService } from '../runtime/orca-runtime'

// Reuse Orca's hidden group homes for layout only. A LAN room never creates a local
// owner-only group, launches a provider or accepts a workspace path from the server.
const opening = new Map<string, Promise<{ folderWorkspaceId: string }>>()

export function teamRoomHome(
  runtime: OrcaRuntimeService,
  root: string,
  config: ClientConfig,
  response: unknown
) {
  const { roomId } = z.object({ roomId: z.uuid() }).parse(response)
  const key = createHash('sha256')
    .update(JSON.stringify([config.url, config.memberId, roomId]))
    .digest('hex')
  const dir = join(root, 'team-room-homes')
  const file = join(dir, key)
  const current = opening.get(file)
  if (current) {
    return current
  }
  async function resolveHome() {
    try {
      const id = await readFile(file, 'utf8')
      if (runtime.listFolderWorkspaces().some((item) => item.id === id)) {
        return { folderWorkspaceId: id }
      }
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
        throw error
      }
    }
    await mkdir(dir, { recursive: true, mode: 0o700 })
    const { folderWorkspaceId } = await runtime.bots.createGroupHome(`Team-${key.slice(0, 12)}`)
    await writeFileDurable(durableWriteTempPath(file), file, folderWorkspaceId, 0o600)
    return { folderWorkspaceId }
  }
  const pending = resolveHome().finally(() => opening.delete(file))
  opening.set(file, pending)
  return pending
}
