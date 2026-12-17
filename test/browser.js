import assert from 'node:assert/strict'
import { once } from 'node:events'
import express from 'express'
import { chromium } from 'playwright'
import { MongoMemoryServer } from 'mongodb-memory-server-core'
import { MongoClient } from 'mongodb'
import { createApp } from '../server/api.js'

const database = await MongoMemoryServer.create()
const client = new MongoClient(database.getUri())
const items = client.db('browser').collection('items')
const server = createApp(items).use(express.static('dist')).listen(0, '127.0.0.1')
await once(server, 'listening')
let browser
try {
  browser = await chromium.launch({ channel: process.env.BROWSER || undefined })
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  page.on('pageerror', console.error)
  await page.goto('http://127.0.0.1:' + server.address().port)
  const button = (name) => page.getByRole('button', { name, exact: true }).click()
  const submit = () => page.locator('form button').click()
  await button('Add gear')
  await page.getByLabel('Equipment name').fill('Travel camera')
  await page.getByLabel('Asset tag').fill('T-1')
  await submit()
  await button('Check out')
  await page.getByLabel('Borrower').fill('Noah')
  await submit()
  await page.getByText('Noah', { exact: true }).waitFor()
  await page.reload()
  await page.getByLabel('Search inventory').fill('noah')
  await page.getByRole('navigation').getByText('On loan').click()
  await page.setViewportSize({ width: 375, height: 812 })
  await button('Return')
  await submit()
  await page.getByText(/No matches/).waitFor()
  await page.getByLabel('Search inventory').fill('')
  await page.getByRole('navigation').getByText('Available').click()
  await button('History for Travel camera')
  await page.getByText(/Returned/).waitFor()
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 375)
  assert.equal((await items.findOne({ _id: 'T-1' })).history[0].borrower, 'Noah')
  console.log('Passed add, checkout, reload, filter, mobile return and history')
} finally {
  await browser?.close()
  server.close()
  await client.close()
  await database.stop()
}
