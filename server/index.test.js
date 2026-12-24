import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { mock, test } from 'node:test'
import { pool } from './db.js'

process.env.BOOKS_PASSCODE = 'right'
process.env.NETLIFY_SIGNING_KEY = 'key'
const query = mock.method(pool, 'query', async () => ({ rows: [{ id: 1 }], rowCount: 1 }))
await import('./index.js')

const sign = (exp, key = 'key') => {
  const encode = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const data = `${encode({ alg: 'HS256' })}.${encode({ iss: 'netlify', exp })}`
  return `${data}.${createHmac('sha256', key).update(data).digest('base64url')}`
}
const now = Math.floor(Date.now() / 1000)
const call = async (method, path, headers) => {
  const body = method === 'DELETE' ? undefined : JSON.stringify({ title: 'T', author: 'A' })
  return (await fetch(`http://localhost:3000/api/books${path}`, { method, headers, body })).status
}
const viaNetlify = (ip, pass, token = sign(now + 60)) =>
  call('DELETE', '/1', {
    'x-forwarded-for': 'netlify',
    'x-nf-client-connection-ip': ip,
    'x-nf-sign': token,
    'x-passcode': pass,
  })

test('every write needs the passcode', async () => {
  query.mock.resetCalls()
  for (const [method, path] of [['POST', ''], ['PATCH', '/1'], ['DELETE', '/1']]) {
    assert.equal(await call(method, path, { 'x-forwarded-for': 'a' }), 401)
    assert.equal(await call(method, path, { 'x-forwarded-for': 'a', 'x-passcode': 'wrong' }), 401)
  }
  assert.equal(query.mock.callCount(), 0)
  assert.equal(await call('POST', '', { 'x-passcode': 'right' }), 201)
  assert.equal(await call('PATCH', '/1', { 'x-passcode': 'right' }), 204)
  assert.equal(await call('DELETE', '/1', { 'x-passcode': 'right' }), 204)
})

test('guessing blocks only the visitor who is guessing', async () => {
  for (let i = 0; i < 20; i++) assert.equal(await viaNetlify('stranger', 'wrong'), 401)
  assert.equal(await viaNetlify('stranger', 'right'), 429)
  assert.equal(await viaNetlify('owner', 'right'), 204)
})

test('a visitor address without a valid signature is ignored', async () => {
  const bad = [sign(now + 60, 'other'), sign(now - 60), 'junk', '']
  for (let i = 0; i < 20; i++) assert.equal(await viaNetlify(`fake${i}`, 'wrong', bad[i % 4]), 401)
  assert.equal(await viaNetlify('fake99', 'wrong', ''), 429)
})
