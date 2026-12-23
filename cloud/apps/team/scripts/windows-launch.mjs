import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { delimiter, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chooseAddress, invitations, joinTeam } from './lan.mjs'
import { terminateProcessTree } from '../../../../config/scripts/development/launch/dev-launcher-shutdown.mjs'

const checkout = resolve(import.meta.dirname, '../../../..')
const pnpm = join(checkout, '.tmp', 'team-pnpm-12.18.0', 'node_modules', 'pnpm', 'pnpm.exe')

export function desktopEnv(env, ownerId, ids, workspace) {
  return {
    ...env,
    ORCA_DEV_USER_DATA_PATH: join(env.APPDATA, 'orca-dev-team'),
    ORCA_DEV_INSTANCE_LABEL: 'Orca Team',
    ORCA_TEAM_URL: 'http://127.0.0.1:8787',
    ORCA_TEAM_MEMBER_ID: ownerId,
    ...(workspace
      ? { ORCA_TEAM_LAN_ID: workspace }
      : ids.length
        ? { ORCA_TEAM_HOST_ID: 'windows-team-local', ORCA_TEAM_BOT_IDS: ids.join(',') }
        : {})
  }
}

export function guestEnv(env, guest) {
  return {
    ...env,
    ORCA_DEV_USER_DATA_PATH: join(env.APPDATA, `orca-dev-team-client-${guest.slot}`),
    ORCA_DEV_INSTANCE_LABEL: `Orca Team · ${guest.displayName}`,
    ORCA_TEAM_URL: guest.url,
    ORCA_TEAM_MEMBER_ID: guest.memberId,
    ORCA_TEAM_LAN_INVITE: guest.key,
    ORCA_TEAM_LAN_ID: guest.workspace
  }
}

function cleanEnvironment() {
  for (const key of Object.keys(process.env)) {
    if (
      /^(?:ORCA_(?!BACKGROUND_LAUNCH$)|TEAM_|PG|DATABASE_URL$|REMOTE_DEBUGGING_PORT$|ELECTRON_RUN_AS_NODE$)/i.test(
        key
      )
    ) {
      delete process.env[key]
    }
  }
  process.env.PATH = [dirname(pnpm), join(dirname(pnpm), '..', '.bin'), process.env.PATH].join(
    delimiter
  )
}

async function runPnpm(args, signal, env = process.env) {
  signal.throwIfAborted()
  const child = spawn(pnpm, args, { cwd: checkout, env, stdio: ['ignore', 'inherit', 'inherit'] })
  function interrupt() {
    if (child.exitCode === null && child.signalCode === null)
      terminateProcessTree(child.pid, 'SIGTERM')
  }
  signal.addEventListener('abort', interrupt, { once: true })
  try {
    const [code] = await once(child, 'exit')
    if (code !== 0 && !signal.aborted)
      throw new Error(`pnpm ${args.join(' ')} 退出码 ${code}，请查看上方日志。`)
  } finally {
    signal.removeEventListener('abort', interrupt)
  }
}

async function ensureDependencies(signal, clientOnly = false) {
  const stamp = join(
    checkout,
    '.tmp',
    clientOnly ? 'team-windows-client-install' : 'team-windows-install'
  )
  const hash = createHash('sha256').update(process.version)
  for (const path of [
    'package.json',
    'pnpm-lock.yaml',
    'pnpm-workspace.yaml',
    'cloud/package.json',
    'cloud/pnpm-lock.yaml',
    'cloud/pnpm-workspace.yaml',
    'cloud/apps/team/package.json'
  ]) {
    hash.update(await readFile(join(checkout, path)))
  }
  const fingerprint = hash.digest('hex')
  const pgTool = 'cloud/apps/team/node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe'
  const ready = [
    'node_modules/electron/dist/electron.exe',
    'node_modules/bun/package.json',
    ...(clientOnly
      ? []
      : ['cloud/apps/team/node_modules/tsx', 'cloud/apps/team/node_modules/pg', pgTool])
  ]
  if (
    ready.every((path) => existsSync(join(checkout, path))) &&
    (await readFile(stamp, 'utf8').catch(() => '')) === fingerprint
  )
    return
  console.log('首次安装或依赖已更新。请等待 Electron 下载和原生模块编译完成。')
  try {
    await runPnpm(['install', '--frozen-lockfile'], signal)
    if (!clientOnly) {
      await runPnpm(
        ['-C', 'cloud', '--filter', '@orca-cloud/team', 'install', '--frozen-lockfile'],
        signal
      )
      signal.throwIfAborted()
      if (!existsSync(join(checkout, pgTool)))
        throw new Error('缺少 PostgreSQL。请检查 pnpm 的可选依赖设置。')
    }
    signal.throwIfAborted()
    await writeFile(stamp, fingerprint)
  } catch (error) {
    console.error(
      '请检查网络、Python 3、Visual Studio Build Tools 的“使用 C++ 的桌面开发”及 Windows SDK。'
    )
    throw error
  }
}

function pending(_request, response) {
  response.writeHead(503, { Connection: 'close' }).end('Starting Orca Team')
}

export async function withTeamPorts(run, address) {
  const clients = createServer()
  const runner = createServer()
  const bindings = [
    [clients, '127.0.0.1', 8787],
    [runner, '127.0.0.1', 8788]
  ]
  const lan = address ? { server: createServer(), invites: invitations(address) } : null
  if (lan) bindings.push([lan.server, address, 8787])
  try {
    for (const [server, host, port] of bindings) {
      server.on('request', pending)
      server.listen({ host, port, exclusive: true })
      await once(server, 'listening').catch((error) => {
        throw new Error(
          `无法监听 ${host}:${port}（${error.code}）。请检查网卡或是否已启动团队版。不会关闭其他程序。`
        )
      })
    }
    await run({
      clients,
      runner,
      lan,
      ready() {
        for (const [server] of bindings) server.off('request', pending)
      }
    })
  } finally {
    for (const [server] of bindings) {
      server.close()
      server.closeAllConnections()
    }
  }
}

async function startGuest(signal) {
  console.log('[1/2] 仅安装桌面依赖。无需安装数据库。')
  await ensureDependencies(signal, true)
  const guest = await joinTeam(signal)
  if (!guest) return
  console.log(`[2/2] 已连接 ${guest.url}，以${guest.displayName}的身份进入。`)
  console.log('在 Bots 侧边栏打开「支付联调（模拟）」，输入 @ 选择多个 Bot。')
  console.log('右键本机 Bot 选择「共享」，用 Bots 旁的 + 新建团队群聊。重启后需重新共享。')
  await runPnpm(['dev'], signal, guestEnv(process.env, guest))
}

async function hostDesktop(signal, env, invites) {
  function showInvites() {
    console.log('每位同事复制自己的一行完整邀请到 Start-Team-Client.cmd。仅在可信局域网内分享。')
    for (const guest of invites)
      console.log(`${guest.displayName}：
${guest.link}`)
    console.log('在此窗口按回车可重新显示。主机重启后需要新邀请。')
  }
  showInvites()
  if (process.stdin.isTTY) {
    process.stdin.on('data', showInvites)
    process.stdin.resume()
  }
  try {
    await runPnpm(['dev'], signal, env)
  } finally {
    process.stdin.off('data', showInvites)
    process.stdin.pause()
  }
}

async function botIds(config) {
  if (!existsSync(config)) await writeFile(config, '', { flag: 'wx' })
  const ids = (await readFile(config, 'utf8'))
    .trim()
    .split(/[,\s]+/)
    .filter(Boolean)
  if (ids.length > 200 || ids.some((id) => id.length > 128) || new Set(ids).size !== ids.length) {
    throw new Error(`请检查 ${config}，只填不重复的本地 Bot ID。`)
  }
  return ids
}

async function start(signal) {
  if (process.platform !== 'win32' || !process.env.LOCALAPPDATA || !process.env.APPDATA) {
    throw new Error('请在 Windows x64 中运行 cloud\\Start-Orca-Team.cmd。')
  }
  cleanEnvironment()
  const mode = process.argv[2] ?? 'local'
  if (mode === 'client') return startGuest(signal)
  if (mode !== 'local' && mode !== 'host') throw new Error('未知启动模式。')
  const address = mode === 'host' ? await chooseAddress(signal) : undefined
  const root = join(process.env.LOCALAPPDATA, 'OrcaTeam', address ? 'lan' : '')
  await mkdir(root, { recursive: true })
  const config = join(root, 'bot-ids.txt')
  const ids = address ? [] : await botIds(config)
  await withTeamPorts(async (ports) => {
    console.log('[1/4] 检查 Orca 开发依赖')
    await ensureDependencies(signal)
    signal.throwIfAborted()
    console.log('[2/4] 启动独立 PostgreSQL 17')
    const { localPostgres } = await import('./local-postgres.mjs')
    const database = await localPostgres(root, await import('@embedded-postgres/windows-x64'))
    try {
      console.log('[3/4] 启动本机团队服务和模拟 Agent')
      const { register } = await import('tsx/esm/api')
      register()
      const cjs = await import('tsx/cjs/api')
      cjs.register()
      const { runLocalTeam } = await import('./local-team.mjs')
      await runLocalTeam({
        ...ports,
        pool: database.pool,
        signal,
        async openDesktop(ownerId, invites, workspace) {
          const env = desktopEnv(process.env, ownerId, ids, workspace)
          console.log('[4/4] 启动 Orca Team', env.ORCA_DEV_USER_DATA_PATH)
          console.log('在 Bots 侧边栏打开「支付联调（模拟）」，输入 @ 选择多个 Bot。')
          if (workspace)
            console.log(
              '右键本机 Bot 选择「共享」，用 Bots 旁的 + 新建团队群聊。重启后需重新共享。'
            )
          else console.log(`真实 Bot 白名单：${ids.length} 个。配置文件 ${config}`)
          console.log('请保留此窗口。退出开发版或按 Ctrl+C 可停止本次服务。')
          if (invites) await hostDesktop(signal, env, invites)
          else await runPnpm(['dev'], signal, env)
        }
      })
    } finally {
      console.log('正在关闭本机团队服务和数据库，保留测试记录。')
      await database.close()
    }
  }, address)
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const controller = new AbortController()
  for (const name of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) {
    process.on(name, () => controller.abort())
  }
  start(controller.signal).catch((error) => {
    if (controller.signal.aborted && error.name === 'AbortError') return
    console.error(error.message)
    process.exitCode = 1
  })
}
