import { test, expect, table } from './fixture.js'

const key = 'llm-canvas:conversation:v1'
const papers = '| Paper | Method |\n|---|---|\n| Alpha | Interviews |\n| Beta | Diaries |'
async function main(page, question) {
  await page.locator('#inputText').fill(question)
  await page.locator('#inputText').press('Enter')
}
async function row(page, title) {
  await page.getByRole('button', { name: 'Select row ' + title, exact: true }).click()
}
async function select(page, quote) {
  await page.locator('[data-block-id]').filter({ hasText: quote }).first().evaluate((el, quote) => {
    const text = el.firstChild
    const start = text.data.indexOf(quote)
    getSelection().setBaseAndExtent(text, start, text, start + quote.length)
  }, quote)
}
async function state(page) {
  await page.goto('/')
  await page.evaluate(async () => {
    window.reviewState = (await import('/src/chat/conversation.js')).useConversation()
  })
}

test('reload restores roots nested exchanges and Undo', async ({ page, chat }) => {
  await page.goto('/')
  await main(page, 'Original question')
  await chat.respond(0, papers)
  await row(page, 'Alpha')
  await page.getByRole('button', { name: 'More details' }).click()
  await chat.respond(1, 'Nested wording.')
  await select(page, 'Nested wording')
  await page.getByRole('button', { name: 'Explain', exact: true }).click()
  await chat.respond(2, 'Nested explanation.')
  await row(page, 'Alpha')
  await page.getByRole('button', { name: 'Not relevant' }).click()
  await main(page, 'Second question')
  await chat.respond(3, 'Second answer.')
  await expect(page.getByText('Second answer.', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.locator('main > article')).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await page.getByRole('button', { name: 'Undo' }).click()
  await row(page, 'Alpha')
  await expect(page.getByText('Nested wording.', { exact: true })).toBeVisible()
  await expect(page.getByText('Nested explanation.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'More details' }).click()
  await chat.respond(4, 'New answer.')
  await expect(page.locator('[data-turn-id="turn-3"]')).toContainText('New answer.')
  await page.getByRole('button', { name: 'New conversation' }).click()
  await page.reload()
  await expect(page.locator('main > article')).toHaveCount(0)
  expect(chat.posts).toHaveLength(5)
})

test('restored retry rebuilds eligible original evidence', async ({ page, chat }) => {
  await page.goto('/')
  await main(page, 'Original question')
  await chat.respond(0, papers)
  await row(page, 'Beta')
  await page.getByRole('button', { name: 'Write a question' }).click()
  await page.getByLabel('Your question').fill('Compare remaining papers')
  await page.getByLabel('Selection actions').getByRole('button', { name: 'Send question', exact: true }).click()
  await chat.respond(1, 'Failed', 503)
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible()
  await main(page, 'Newer question')
  await chat.respond(2, 'Newer answer.')
  await row(page, 'Alpha')
  await page.getByRole('button', { name: 'Not relevant' }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Retry' }).click()
  await chat.respond(3, 'Restored retry.')
  expect(chat.posts[3].originQuestion).toBe('Original question')
  expect(chat.posts[3].active).toEqual(chat.posts[1].active.slice(1))
})

test('reload retains drafts and makes interrupted requests retryable', async ({ page, chat }) => {
  await state(page)
  await page.evaluate(() => { window.reviewState.send('Original question') })
  await chat.respond(0, table)
  await expect.poll(() => page.evaluate(() => window.reviewState.roots.length)).toBe(1)
  await page.evaluate(() => {
    const s = window.reviewState
    const items = [...s.roots[0].doc.items.values()]
    const a = { kind: 'row', itemId: items[0].itemId }
    const b = { kind: 'row', itemId: items[1].itemId }
    Object.assign(s.draftFor(a), { question: 'First draft', includeGroup: true })
    s.draftFor(b).question = 'Second draft'
    s.send('Interrupted main')
    s.sendFollowUp(a, 'Ask a question', 'First draft', true)
  })
  await expect.poll(() => chat.posts.length).toBe(3)
  await page.reload()
  await expect(page.locator('#inputText')).toHaveValue('Interrupted main')
  await expect(page.locator('#inputText')).toBeEditable()
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible()
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key)
  expect(Object.values(saved.followUpDrafts).map(d => d.question)).toEqual(['First draft', 'Second draft'])
  expect(saved.pending).toBe(false)
  expect(saved.exchanges[0].turns[0].status).toBe('failed')
  expect(chat.posts).toHaveLength(3)
})

for (const problem of ['json', 'version', 'duplicate', 'cycle', 'read', 'write']) {
  test('invalid or unavailable storage leaves chat usable: ' + problem, async ({ page, chat }) => {
    await page.addInitScript(({ key, problem }) => {
      if (problem === 'read') {
        Object.defineProperty(window, 'localStorage', { get() { throw new Error('Blocked') } })
        return
      }
      if (problem === 'write') {
        Storage.prototype.setItem = () => { throw new Error('Quota exceeded') }
        return
      }
      const snapshot = { version: 1, roots: [], exchanges: [], dismissedIds: [], draft: '', followUpDrafts: {}, pending: false, error: '', expandedExchangeId: null }
      if (problem === 'version') snapshot.version = 99
      if (problem === 'duplicate') snapshot.roots = [1, 2].map(() => ({ id: 'root-1', question: 'Q', markdown: 'A' }))
      if (problem === 'cycle') {
        snapshot.roots = [{ id: 'root-1', question: 'Q', markdown: 'Root.' }]
        snapshot.exchanges = [{ id: 'exchange-1', anchorId: 'root-1:block:root.0', origin: { kind: 'phrase', blockId: 'root-1:block:root.0', start: 0, end: 4, quote: 'Root' }, turns: [1, 2].map(n => ({ id: 'turn-' + n, number: n, action: 'Explain', includeGroup: false, status: 'ready', markdown: 'Nested.', anchor: { kind: 'phrase', blockId: 'turn-' + (3 - n) + ':block:root.0', start: 0, end: 6, quote: 'Nested' } })) }]
      }
      localStorage.setItem(key, problem === 'json' ? 'invalid JSON' : JSON.stringify(snapshot))
    }, { key, problem })
    await page.goto('/')
    if (problem !== 'write') await expect(page.locator('.session-notice')).toContainText(/restore|unavailable/i)
    await expect(page.locator('#inputText')).toBeEditable()
    await main(page, 'A usable question')
    await chat.respond(0, 'A usable answer.')
    await expect(page.getByText('A usable answer.', { exact: true })).toBeVisible()
    if (problem === 'read' || problem === 'write')
      await expect(page.locator('.session-notice')).not.toContainText('Saved')
  })
}

test('cancel and reset ignore late work and stale finally callbacks', async ({ page, chat }) => {
  await state(page)
  await page.evaluate(() => {
    const fetch = window.fetch
    window.fetch = (url, options) => fetch(url, { ...options, signal: undefined })
    window.reviewState.send('Old request')
  })
  await expect.poll(() => chat.posts.length).toBe(1)
  await page.evaluate(() => {
    window.reviewState.cancel()
    window.reviewState.send('Replacement request')
  })
  await chat.respond(0, 'Old answer.')
  await expect.poll(() => page.evaluate(() => window.reviewState.pending)).toBe(true)
  await chat.respond(1, papers)
  await expect.poll(() => page.evaluate(() => window.reviewState.roots.length)).toBe(1)
  await page.evaluate(() => {
    const s = window.reviewState
    const item = [...s.roots[0].doc.items.values()][0]
    s.send('Concurrent main')
    s.sendFollowUp({ kind: 'row', itemId: item.itemId }, 'More details')
  })
  await expect.poll(() => chat.posts.length).toBe(4)
  await page.evaluate(() => window.reviewState.cancel('turn-1'))
  expect(await page.evaluate(() => window.reviewState.pending)).toBe(true)
  await chat.respond(3, 'Stopped follow-up.')
  await chat.respond(2, 'Current main answer.')
  await expect.poll(() => page.evaluate(() => window.reviewState.roots.length)).toBe(2)
  await page.evaluate(() => { window.reviewState.send('Reset this') })
  await expect.poll(() => chat.posts.length).toBe(5)
  await page.evaluate(() => window.reviewState.reset())
  await chat.respond(4, 'Discarded answer.')
  expect(await page.evaluate(() => [window.reviewState.roots.length, window.reviewState.exchanges.length, window.reviewState.pending])).toEqual([0, 0, false])
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toBeNull()
})
