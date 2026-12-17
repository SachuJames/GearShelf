import { MongoClient } from 'mongodb'
import express from 'express'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createApp } from './api.js'
import { day } from '../shared.js'

const prod = process.argv.includes('--production')
let local
if (!process.env.MONGODB_URI) {
  const { MongoMemoryServer } = await import('mongodb-memory-server-core')
  const dbPath = resolve('.data')
  await mkdir(dbPath, { recursive: true })
  local = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger' } })
}

const client = new MongoClient(process.env.MONGODB_URI || local.getUri())
await client.connect()
const items = client.db('gearshelf').collection('items')

if (local && !(await items.countDocuments())) {
  const gear = [
    ['Sony α7 IV', 'Camera'],
    ['RØDE Wireless GO II', 'Audio', 'Anya Roy', 2],
    ['Aputure Amaran 100d', 'Lighting'],
    ['MacBook Air M2', 'Computer', 'Ravi Shah', -1],
    ['Fujifilm X-T5', 'Camera', 'Maya Thomas', 3],
    ['SanDisk Extreme SSD', 'Accessories'],
    ['Audio-Technica M50x', 'Audio'],
    ['iPad Pro 11″', 'Computer', 'Dev Rao', 0],
  ]
  await items.insertMany(
    gear.map(([name, category, borrower, offset], i) => ({
      _id: 'GS-10' + (i + 1),
      name,
      category,
      history: [],
      created: new Date(),
      loan: borrower
        ? {
            id: crypto.randomUUID(),
            borrower,
            due: day(offset),
            out: new Date(Date.now() - 3 * 86400000),
          }
        : null,
    })),
  )
}

const app = createApp(items)
if (prod) app.use(express.static('dist'))
else {
  const { createServer } = await import('vite')
  const vite = await createServer({
    server: {
      middlewareMode: true,
      fs: { deny: ['**/.data/**', '**/.env*', '**/.git/**', '**/*.{crt,pem}'] },
    },
  })
  app.use(vite.middlewares)
}
const port = Number(process.env.PORT || 4100)
const server = app.listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`))
async function stop() {
  server.close()
  await client.close()
  await local?.stop({ doCleanup: false })
  process.exit()
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
