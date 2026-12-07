import { test, expect } from './fixture.js'

const table = '| Topic |\n|---|\n| One |'
async function open(page, chat, markdown = table) {
  await page.goto('/')
  await page.locator('#inputText').fill('Original question')
  await page.locator('#inputText').press('Enter')
  await chat.respond(0, markdown)
  await expect(page.locator('main > article')).toHaveCount(1)
}
async function header(page) {
  const cell = page.locator('th[data-block-id]').first()
  await cell.scrollIntoViewIfNeeded()
  await cell.evaluate(el => getSelection().setBaseAndExtent(el.firstChild, 0, el.firstChild, el.firstChild.length))
  await page.getByRole('button', { name: 'Write a question' }).click()
}
async function details(page) {
  await page.locator('.item-selector').first().click()
  await page.getByRole('button', { name: 'More details' }).click()
}

for (const empty of ['dismissed', 'header-only']) {
  test('empty source table never falls back to another table: ' + empty, async ({ page, chat }) => {
    const first = empty === 'dismissed' ? '| Venue |\n|---|\n| VIS |' : '<table><thead><tr><th>Venue</th></tr></thead><tbody></tbody></table>'
    await open(page, chat, first + '\n\n| Other |\n|---|\n| Private unrelated item |')
    await header(page)
    await page.getByLabel('Your question').fill('Compare these rows')
    await page.getByLabel('Selection actions').getByRole('button', { name: 'Send question', exact: true }).click()
    await chat.respond(1, 'Unavailable', 503)
    await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeVisible()
    if (empty === 'dismissed') {
      await page.getByRole('button', { name: 'Select row VIS', exact: true }).click()
      await page.getByRole('button', { name: 'Not relevant' }).click()
    }
    await page.getByRole('button', { name: 'Retry', exact: true }).click()
    await chat.respond(2, 'No eligible rows in this table.')
    expect(chat.posts[2].active).toEqual([])
  })
}

test('a long pasted question reveals and measures its delivery controls', async ({ page, chat }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, chat)
  await page.locator('.item-selector').first().click()
  await page.getByRole('button', { name: 'Write a question' }).click()
  await page.getByLabel('Your question').fill('Explain this pasted passage:\n' + 'A long supplied source sentence. '.repeat(110))
  await page.getByLabel('Selection actions').getByRole('button', { name: 'Send question', exact: true }).click()
  const delivery = page.locator('.exchange-delivery')
  await expect(delivery).toBeInViewport()
  await expect(delivery.getByRole('button', { name: 'Stop', exact: true })).toBeInViewport()
  await page.locator('.exchange-question').evaluate(async el => {
    window.scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'instant' })
    await new Promise(requestAnimationFrame)
  })
  await expect(delivery).not.toBeInViewport()
  const y = await page.evaluate(() => scrollY)
  await chat.respond(1, Array(15).fill('A later answer paragraph.').join('\n\n'))
  await expect(page.getByRole('button', { name: 'Show answer', exact: true })).toHaveCount(1)
  expect(Math.abs(await page.evaluate(() => scrollY) - y)).toBeLessThan(1)
})

test('follow-up submissions and retries announce a pending turn', async ({ page, chat }) => {
  await open(page, chat)
  await details(page)
  const status = page.locator('[aria-live="polite"]')
  await expect(status).toContainText('Waiting for follow-up 1')
  await chat.respond(1, 'Unavailable', 503)
  await expect(status).toContainText('unavailable')
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await expect(status).toContainText('Waiting for follow-up 1')
  await chat.respond(2, 'Unavailable', 503)
  await expect(status).toContainText('unavailable')
})

test('completion preserves focus when a focused Stop control disappears', async ({ page, chat }) => {
  await page.goto('/')
  await page.locator('#inputText').fill('First question')
  await page.locator('#inputText').press('Enter')
  await page.getByRole('button', { name: 'Stop', exact: true }).focus()
  await chat.respond(0, table)
  await expect(page.locator('#inputText')).toBeFocused()
  await details(page)
  const panel = page.locator('.exchange-panel')
  await panel.getByRole('button', { name: 'Stop', exact: true }).focus()
  await chat.respond(1, 'Follow-up answer.')
  await expect(panel.getByRole('button', { name: /^Hide follow-up/ })).toBeFocused()
  await page.locator('#inputText').fill('Second question')
  await page.locator('#inputText').press('Enter')
  const elsewhere = page.getByRole('button', { name: 'New conversation', exact: true })
  await elsewhere.focus()
  await chat.respond(2, 'Second answer.')
  await expect(elsewhere).toBeFocused()
})

test('the first retained draft object stays reactive after initialization', async ({ page, chat }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    window.reviewState = (await import('/src/chat/conversation.js')).useConversation()
    window.reviewState.send('Rows')
  })
  await chat.respond(0, table)
  await expect.poll(() => page.evaluate(() => window.reviewState.roots.length)).toBe(1)
  await page.evaluate(() => {
    const s = window.reviewState
    const item = [...s.roots[0].doc.items.values()][0]
    window.heldDraft = s.draftFor({ kind: 'row', itemId: item.itemId })
  })
  await expect.poll(() => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('llm-canvas:conversation:v1')).followUpDrafts)[0]?.question)).toBe('')
  await page.evaluate(() => window.heldDraft.question = 'Edited after initialization')
  await expect.poll(() => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('llm-canvas:conversation:v1')).followUpDrafts)[0]?.question)).toBe('Edited after initialization')
})
