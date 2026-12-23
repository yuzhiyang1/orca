import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { type Db, id, TeamError } from './db.js'
import { updateRun } from './rooms.js'

export const runner = z.object({ hostId: z.string().min(1).max(64), instanceId: id })
export const heartbeat = runner.extend({
  bots: z
    .array(
      z.object({
        localBotId: z.string().min(1).max(128),
        provider: z.string().min(1).max(64).optional(),
        displayName: z.string().min(1).max(80)
      })
    )
    .max(200)
})
export const publish = z.strictObject({
  published: z.boolean(),
  expectedRevision: z.number().int().nonnegative()
})

export async function directory(db: Db, maintainer: boolean) {
  const humans = (
    await db.query(
      `SELECT id AS "actorId", name AS "displayName" FROM actors WHERE kind='human' AND active ORDER BY name`
    )
  ).rows
  const agents = (
    await db.query(
      `SELECT a.id AS "actorId",a.name AS "displayName",b.published,b.revision,b.provider,h.owner_id AS "ownerId",
    h.seen>now()-interval '30 seconds' AS online FROM agents b JOIN actors a ON a.id=b.id JOIN hosts h ON b.host=h.id
    WHERE b.present AND ($1 OR b.published) ORDER BY a.name`,
      [maintainer]
    )
  ).rows
  return { humans, agents, maintainer }
}

async function cancelPending(db: Db, agent: string) {
  const { rows } = await db.query("SELECT data FROM runs WHERE status='queued' AND agent=$1", [
    agent
  ])
  for (const r of rows) await updateRun(db, r.data, 'cancelled', 'AGENT_WITHDRAWN')
}

export async function setPublished(db: Db, agent: string, body: z.infer<typeof publish>) {
  const managed = await db.query(
    'SELECT 1 FROM agents a JOIN hosts h ON a.host=h.id WHERE a.id=$1 AND h.owner_id IS NOT NULL',
    [agent]
  )
  if (managed.rowCount) throw new TeamError('SHARE_ON_DEVICE', 403)
  const update = await db.query(
    'UPDATE agents SET published=$2,revision=revision+1 WHERE id=$1 AND present AND revision=$3',
    [agent, body.published, body.expectedRevision]
  )
  if (!update.rowCount) throw new TeamError('REVISION_CONFLICT')
  if (!body.published) await cancelPending(db, agent)
  return (await directory(db, true)).agents.find((a) => a.actorId === agent)
}

export async function resetLanHosts(db: Db) {
  // A new launch requires fresh consent, including for the old LAN allowlist.
  const removed =
    await db.query(`UPDATE agents SET present=false,published=false,revision=revision+1
    WHERE present AND (host='windows-team-local' OR host IN (SELECT id FROM hosts WHERE owner_id IS NOT NULL)) RETURNING id`)
  for (const r of removed.rows) await cancelPending(db, r.id)
  await db.query("UPDATE hosts SET seen='-infinity' WHERE owner_id IS NOT NULL")
}

export async function register(db: Db, body: z.infer<typeof heartbeat>, owner?: string) {
  const { hostId, instanceId, bots } = body
  const host = await db.query(
    `INSERT INTO hosts (id,instance,owner_id) VALUES ($1,$2,$3)
    ON CONFLICT(id) DO UPDATE SET seen=now(), instance=$2
    WHERE hosts.owner_id IS NOT DISTINCT FROM $3 AND (hosts.instance=$2 OR hosts.seen<now()-interval '30 seconds')
    RETURNING (SELECT name FROM actors WHERE id=$3) AS owner_name`,
    [hostId, instanceId, owner ?? null]
  )
  if (!host.rowCount) throw new TeamError('HOST_BUSY')
  const removed = await db.query(
    `UPDATE agents SET present=false,published=false,revision=revision+1
    WHERE host=$1 AND present AND NOT(bot=ANY($2::text[])) RETURNING id`,
    [hostId, bots.map((b) => b.localBotId)]
  )
  for (const r of removed.rows) await cancelPending(db, r.id)
  for (const bot of bots) {
    const [prior] = (
      await db.query('SELECT id FROM agents WHERE host=$1 AND bot=$2', [hostId, bot.localBotId])
    ).rows
    const actor = prior?.id ?? randomUUID()
    await db.query(
      `INSERT INTO actors (id,name,kind) VALUES ($1,$2,'agent') ON CONFLICT(id) DO UPDATE SET name=$2`,
      [actor, owner ? `${bot.displayName} · ${host.rows[0].owner_name}` : bot.displayName]
    )
    await db.query(
      `INSERT INTO agents(id,host,bot,provider,published) VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT(id) DO UPDATE SET present=true,provider=EXCLUDED.provider,
         published=agents.published OR EXCLUDED.published`,
      [actor, hostId, bot.localBotId, bot.provider ?? null, Boolean(owner)]
    )
  }
  return { serverTime: new Date().toISOString(), nextHeartbeatSeconds: 10 }
}
