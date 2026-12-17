import express from 'express'
import { randomUUID } from 'node:crypto'
import { categories, day } from '../shared.js'

function field(value, label, max = 60) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max)
    throw Object.assign(new Error(`Enter a valid ${label} (up to ${max} characters).`), {
      status: 400,
    })
  return value.trim()
}

export function createApp(items) {
  const app = express()
  app.use(express.json({ limit: '8kb' }))

  app.get('/api/items', async (req, res) => {
    res.json(await items.find().sort({ created: -1, _id: 1 }).toArray())
  })

  app.post('/api/items', async ({ body }, res) => {
    const tag = field(body?.tag, 'asset tag', 16).toUpperCase()
    const name = field(body?.name, 'name')
    if (!/^[A-Z0-9][A-Z0-9-]*$/.test(tag) || !categories.includes(body.category))
      return res
        .status(400)
        .json({ error: 'Choose a category and use letters, numbers or hyphens for the tag.' })
    const item = {
      _id: tag,
      name,
      category: body.category,
      created: new Date(),
      loan: null,
      history: [],
    }
    await items.insertOne(item)
    res.status(201).json(item)
  })

  app.post('/api/items/:tag/checkout', async ({ params, body }, res) => {
    const borrower = field(body?.borrower, 'borrower')
    const due = field(body?.due, 'return date', 10)
    const date = new Date(due)
    if (
      !/^\d{4}-\d\d-\d\d$/.test(due) ||
      isNaN(date) ||
      date.toISOString().slice(0, 10) !== due ||
      due < day()
    )
      return res.status(400).json({ error: 'Choose today or a later return date.' })
    const loan = { id: randomUUID(), borrower, due, out: new Date() }
    const item = await items.findOneAndUpdate(
      { _id: params.tag, loan: null },
      { $set: { loan } },
      { returnDocument: 'after' },
    )
    respond(res, item)
  })

  app.post('/api/items/:tag/return', async ({ params, body }, res) => {
    const id = field(body?.id, 'loan ID')
    const item = await items.findOneAndUpdate(
      { _id: params.tag, 'loan.id': id },
      [
        {
          $set: {
            history: {
              $slice: [
                {
                  $concatArrays: [
                    [{ $mergeObjects: ['$loan', { returned: '$$NOW' }] }],
                    '$history',
                  ],
                },
                20,
              ],
            },
            loan: null,
          },
        },
      ],
      { returnDocument: 'after' },
    )
    respond(res, item)
  })

  app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown endpoint.' }))
  app.use((err, req, res, next) => {
    if (err.code === 11000)
      return res.status(409).json({ error: 'That asset tag is already in use.' })
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' })
    if (err.status === 400 || err.status === 413)
      return res.status(err.status).json({ error: err.message })
    console.error(err.name)
    res.status(500).json({ error: 'Inventory unavailable. Please try again.' })
  })
  return app
}

function respond(res, item) {
  if (!item)
    return res
      .status(409)
      .json({ error: 'This item has changed. Refresh the shelf and try again.' })
  res.json(item)
}
