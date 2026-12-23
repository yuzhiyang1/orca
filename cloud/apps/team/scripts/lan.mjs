import { randomBytes } from 'node:crypto'
import { isIPv4 } from 'node:net'
import { networkInterfaces } from 'node:os'
import { createInterface } from 'node:readline/promises'

export const members = [
  { actorId: '11111111-1111-4111-8111-111111111111', displayName: '小陈', maintainer: true },
  { actorId: '22222222-2222-4222-8222-222222222222', displayName: '小王' },
  { actorId: '33333333-3333-4333-8333-333333333333', displayName: '小李' }
]

function privateIP(address) {
  if (!isIPv4(address)) return false
  const [a, b] = address.split('.').map(Number)
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
}

export function lanAddresses(interfaces) {
  const entries = new Map()
  for (const [name, addresses] of Object.entries(interfaces)) {
    for (const entry of addresses ?? []) {
      if (!entry.internal && privateIP(entry.address)) entries.set(entry.address, name)
    }
  }
  return [...entries].map(([address, name]) => ({ address, name }))
}

async function prompt(question, signal) {
  const input = createInterface({ input: process.stdin, output: process.stdout })
  try {
    return (await input.question(question, { signal })).trim()
  } finally {
    input.close()
  }
}

export async function chooseAddress(signal) {
  let options = []
  try {
    options = lanAddresses(networkInterfaces())
  } catch {
    console.error('无法自动读取网卡。')
  }
  if (!options.length) {
    const address = await prompt('请从 ipconfig 中复制本机内网 IPv4 地址：', signal)
    if (!privateIP(address))
      throw new Error('没有可用的内网 IPv4 地址。请连接公司内网或切换到单机脚本。')
    return address
  }
  if (options.length === 1) return options[0].address
  console.log('请选择同事能访问的网卡，避免选择虚拟网卡。')
  options.forEach(({ address, name }, i) => console.log(`${i + 1}. ${name}   ${address}`))
  for (;;) {
    const choice = await prompt('网卡序号：', signal)
    if (/^[1-9]\d*$/.test(choice) && options[Number(choice) - 1])
      return options[Number(choice) - 1].address
    console.error('请按列表输入序号。')
  }
}

export function invitations(address) {
  if (!privateIP(address)) throw new Error('仅支持内网 IPv4 地址。')
  return members.flatMap(({ actorId, displayName, maintainer }, i) => {
    if (maintainer) return []
    const key = randomBytes(16).toString('hex')
    return [
      { memberId: actorId, displayName, key, link: `http://${address}:8787/#${i + 1}-${key}` }
    ]
  })
}

export function parseInvitation(text) {
  const match = /^http:\/\/([0-9.]+):8787\/#([1-9])-([0-9a-f]{32})$/.exec(text.trim())
  if (match && privateIP(match[1])) {
    const slot = Number(match[2])
    const member = members[slot - 1]
    if (member && !member.maintainer) {
      return {
        url: `http://${match[1]}:8787`,
        slot,
        memberId: member.actorId,
        displayName: member.displayName,
        key: match[3]
      }
    }
  }
  throw new Error('请粘贴完整的内网邀请，包含 # 后的内容。')
}

// Only the LAN listener accepts invitations. Never trust a different member ID from the guest.
export function guestHandler(invites, handler) {
  return (request) => {
    const id = request.headers.get('X-Member-Id')
    const key = request.headers.get('X-Orca-Team-Invite')
    if (!invites.some((invite) => id === invite.memberId && key === invite.key)) {
      return Response.json({ code: 'INVALID_INVITE' }, { status: 403 })
    }
    return handler(request)
  }
}

export async function checkConnection(guest, signal) {
  const response = await fetch(guest.url + '/v1/directory', {
    headers: { 'X-Member-Id': guest.memberId, 'X-Orca-Team-Invite': guest.key },
    redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(6000)])
  }).catch(() => {
    signal.throwIfAborted()
    throw new Error('连不上主机。请检查所选网卡、同事端与主机的网络连通性和 TCP 8787 防火墙规则。')
  })
  if (response.status === 403) throw new Error('邀请无效或已过期，请使用主机本次启动时显示的邀请。')
  const workspace = response.headers.get('X-Orca-Team-Workspace')
  if (
    !workspace ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(workspace) ||
    !response.ok ||
    response.headers.get('X-Team-Maintainer') !== 'false' ||
    !(await response.json()).humans?.some((person) => person.actorId === guest.memberId)
  ) {
    throw new Error('团队服务尚未就绪或版本不一致，请核对主机地址和版本。')
  }
  return workspace
}

export async function joinTeam(signal) {
  for (;;) {
    const text = await prompt('粘贴主机给你的完整邀请（直接回车退出）：', signal)
    if (!text) return null
    try {
      const guest = parseInvitation(text)
      const workspace = await checkConnection(guest, signal)
      return { ...guest, workspace }
    } catch (error) {
      signal.throwIfAborted()
      console.error(error.message)
    }
  }
}
