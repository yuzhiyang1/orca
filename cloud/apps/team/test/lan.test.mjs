import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  guestHandler,
  invitations,
  lanAddresses,
  members,
  parseInvitation
} from '../scripts/lan.mjs'

test('a LAN invitation is scoped to a single guest on a single host run', async () => {
  const address = '192.168.12.34'
  const issued = invitations(address)
  assert.equal(issued.length, 2)
  const guest = parseInvitation(issued[0].link)
  assert.equal(guest.url, 'http://192.168.12.34:8787')
  assert.equal(guest.memberId, members[1].actorId)
  const handle = guestHandler(issued, () => new Response(null, { status: 204 }))
  const access = async (id, key) =>
    (
      await handle(
        new Request(guest.url + '/v1/directory', {
          headers: { 'X-Member-Id': id, 'X-Orca-Team-Invite': key }
        })
      )
    ).status

  assert.equal(await access(guest.memberId, guest.key), 204)
  assert.equal(await access(members[0].actorId, guest.key), 403)
  assert.equal(await access(members[2].actorId, guest.key), 403)
  assert.equal(await access(guest.memberId, ''), 403)
  assert.equal(await access(guest.memberId, invitations(address)[0].key), 403)
})

test('only explicit private IPv4 collaboration endpoints can be selected or joined', () => {
  const address = '10.1.2.3'
  const link = invitations(address)[0].link
  const blocked = [
    '0.0.0.0',
    '127.0.0.1',
    '172.32.0.1',
    '203.0.113.1',
    'localhost',
    '169.254.169.254'
  ]
  assert.deepEqual(
    lanAddresses({ test: [...blocked, address, address].map((address) => ({ address })) }),
    [{ address, name: 'test' }]
  )
  for (const host of blocked) {
    assert.throws(() => invitations(host))
    assert.throws(() => parseInvitation(link.replace(address, host)))
  }
  assert.throws(() => parseInvitation(link.replace(':8787', ':8788')))
  assert.throws(() => parseInvitation(link.replace('#2-', '#1-')))
  assert.throws(() => parseInvitation(link.replace(address, address + '@192.168.1.1')))
})
