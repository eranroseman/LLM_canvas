import { test, expect } from './fixture.js'

const reply = '| Paper | Method |\n|---|---|\n| **Alpha** | Interviews |\n| Beta | Diaries |'
async function open(page, chat) {
  await page.goto('/')
  await page.locator('#inputText').fill('Examples')
  await page.locator('#inputText').press('Enter')
  await chat.respond(0, reply)
  await expect(page.locator('.item-selector').first()).toBeVisible()
}
async function select(page, text) {
  const block = page.locator('p[data-block-id]').filter({ hasText: text }).first()
  await block.scrollIntoViewIfNeeded()
  await block.evaluate((el, text) => {
    const node = el.firstChild
    const start = node.data.indexOf(text)
    getSelection().setBaseAndExtent(node, start, node, start + text.length)
  }, text)
  await page.getByRole('button', { name: 'Explain', exact: true }).click()
}
async function parent(page, chat) {
  await open(page, chat)
  await page.locator('.item-selector').first().click()
  await page.getByRole('button', { name: 'More details' }).click()
  await chat.respond(1, 'Parent wording. Other wording.')
  await expect(page.getByText('Parent wording. Other wording.', { exact: true })).toBeVisible()
}

test('dismissed items keep their formatted content and remain reversible', async ({ page, chat }) => {
  await open(page, chat)
  await page.locator('.item-selector').first().click()
  await page.getByRole('button', { name: 'Not relevant' }).click()
  const row = page.getByRole('row').filter({ hasText: 'Alpha' })
  await expect(row).toContainText('Interviews')
  await expect(row.locator('strong')).toHaveText('Alpha')
  await expect(row.locator('.item-selector')).toHaveCount(0)
  await expect(row.getByRole('button', { name: 'Undo' })).toBeVisible()
  await page.locator('#inputText').fill('Continue')
  await page.locator('#inputText').press('Enter')
  await chat.respond(1, 'Remaining item.')
  expect(JSON.stringify(chat.posts[1].active)).not.toContain('Alpha')
  await row.getByRole('button', { name: 'Undo' }).click()
  await expect(row.locator('.item-selector')).toHaveCount(1)
  await expect(row).toContainText('Interviews')
})

test('nested collapse hides descendants but preserves ancestors siblings and saved choices', async ({ page, chat }) => {
  await parent(page, chat)
  await select(page, 'Parent wording')
  await chat.respond(2, 'Child wording.')
  await select(page, 'Child wording')
  await chat.respond(3, 'Grandchild answer.')
  await select(page, 'Other wording')
  await chat.respond(4, 'Sibling answer.')
  const child = page.locator('[data-turn-id="turn-2"]')
  const toggle = child.getByRole('button', { name: /^Hide nested/ })
  await toggle.click()
  await expect(child.getByRole('button', { name: /^Show nested/ })).toBeFocused()
  await expect(page.getByText('Child wording.', { exact: true })).toBeHidden()
  await expect(page.locator('[data-turn-id="turn-3"]')).toHaveCount(0)
  await expect(page.getByText('Parent wording. Other wording.', { exact: true })).toBeVisible()
  await expect(page.getByText('Sibling answer.', { exact: true })).toBeVisible()
  const outer = page.locator('.exchange-panel > .exchange-toggle')
  await outer.click()
  await outer.click()
  await expect(child.getByRole('button', { name: /^Show nested/ })).toBeVisible()
  await page.reload()
  await expect(child.getByRole('button', { name: /^Show nested/ })).toBeVisible()
  await page.locator('.item-selector').first().click()
  await page.getByRole('button', { name: 'Not relevant' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await page.locator('.item-selector').first().click()
  await page.keyboard.press('Escape')
  await child.getByRole('button', { name: /^Show nested/ }).click()
  await expect(page.getByText('Child wording.', { exact: true })).toBeVisible()
  await expect(page.getByText('Grandchild answer.', { exact: true })).toBeVisible()
  expect(chat.posts).toHaveLength(5)
  await page.evaluate(() => {
    const key = 'llm-canvas:conversation:v1'
    const saved = JSON.parse(localStorage.getItem(key))
    for (const exchange of saved.exchanges) for (const turn of exchange.turns) delete turn.collapsed
    localStorage.setItem(key, JSON.stringify(saved))
  })
  await page.reload()
  await expect(page.getByText('Child wording.', { exact: true })).toBeVisible()
  await expect(page.getByText('Grandchild answer.', { exact: true })).toBeVisible()
})

for (const status of [200, 503]) {
  test('collapsed nested delivery preserves its result: ' + status, async ({ page, chat }) => {
    await parent(page, chat)
    await select(page, 'Parent wording')
    const child = page.locator('[data-turn-id="turn-2"]')
    await child.getByRole('button', { name: /^Hide nested/ }).click()
    await chat.respond(2, 'A child answer.', status)
    const show = child.getByRole('button', { name: /^Show nested/ })
    await expect(show).toBeFocused()
    await show.click()
    if (status === 200) await expect(page.getByText('A child answer.', { exact: true })).toBeVisible()
    else {
      await child.getByRole('button', { name: 'Retry', exact: true }).click()
      await child.getByRole('button', { name: 'Stop', exact: true }).click()
      await expect(child.getByRole('button', { name: 'Retry', exact: true })).toBeFocused()
      await chat.respond(3, 'A stopped answer.')
      await child.getByRole('button', { name: 'Retry', exact: true }).click()
      await chat.respond(4, 'Recovered child answer.')
      await expect(page.getByText('Recovered child answer.', { exact: true })).toBeVisible()
    }
    expect(chat.posts).toHaveLength(status === 200 ? 3 : 5)
  })
}
