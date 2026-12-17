import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { MongoMemoryServer } from 'mongodb-memory-server-core'
import { MongoClient } from 'mongodb'
import { createApp } from '../server/api.js'
import { day, status } from '../shared.js'

let db, client, items, api
before(async () => {
  db = await MongoMemoryServer.create()
  client = await new MongoClient(db.getUri()).connect()
  items = client.db('test').collection('items')
  api = request(createApp(items))
})
after(async () => {
  await client?.close()
  await db?.stop()
})

const add = (tag) => api.post('/api/items').send({ name: '  Lens ', tag, category: 'Camera' })
const checkout = (tag, due = day()) =>
  api.post('/api/items/' + tag + '/checkout').send({ borrower: 'Sam', due })
const checkin = (tag, id) => api.post('/api/items/' + tag + '/return').send({ id })

test('normalizes names and enforces unique tags', async () => {
  const { body } = await add('cam-1').expect(201)
  assert.equal(body.name, 'Lens')
  assert.equal(body._id, 'CAM-1')
  await add('CAM-1').expect(409)
  assert.equal(await items.countDocuments({ _id: body._id }), 1)
})

test('invalid inputs leave the shelf unchanged', async () => {
  await add('bad tag').expect(400)
  await api.post('/api/items').type('json').send('{').expect(400)
  await add('B').expect(201)
  for (const due of [day(-1), '2099-02-29', 'tomorrow', null]) await checkout('B', due).expect(400)
  await api.post('/api/items/B/checkout').send({ borrower: ' ', due: day() }).expect(400)
  assert.equal((await items.findOne({ _id: 'B' })).loan, null)
})

test('only one competing checkout succeeds', async () => {
  await add('C').expect(201)
  const results = await Promise.all([checkout('C'), checkout('C')])
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409])
})

test('a stale return cannot close the next loan', async () => {
  await add('D').expect(201)
  const { body: first } = await checkout('D').expect(200)
  const { body } = await checkin('D', first.loan.id).expect(200)
  assert.equal(body.loan, null)
  assert.ok(body.history[0].returned)
  const { body: second } = await checkout('D').expect(200)
  await checkin('D', first.loan.id).expect(409)
  const list = await api.get('/api/items').expect(200)
  assert.equal(list.body.find((item) => item._id === 'D').loan.id, second.loan.id)
})

test('a loan becomes overdue the day after its deadline', () => {
  const item = { loan: { due: day() } }
  assert.equal(status(item, day()), 'On loan')
  assert.equal(status(item, day(1)), 'Overdue')
})

test('the API returns JSON for unknown routes and invalid return IDs', async () => {
  await api.get('/api/unknown').expect('Content-Type', /json/).expect(404)
  await add('E').expect(201)
  const { body } = await checkout('E').expect(200)
  await checkin('E', { $ne: null }).expect(400)
  assert.equal((await items.findOne({ _id: 'E' })).loan.id, body.loan.id)
})

test('calendar formatting follows midnight in India', async () => {
  const { format } = await import('../shared.js')
  assert.equal(format('2026-12-17T18:29:59Z'), '17 Dec 2026')
  assert.equal(format('2026-12-17T18:30:00Z'), '18 Dec 2026')
})
