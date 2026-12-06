import { test, expect, table } from './fixture.js'

async function open(page, chat, markdown = table) {
  await page.goto('/')
  await page.locator('#inputText').fill('Examples')
  await page.locator('#inputText').press('Enter')
  await chat.respond(0, markdown)
  await expect(page.getByRole('table')).toBeVisible()
}
async function details(page) {
  await page.locator('.item-selector').first().click()
  await page.getByRole('button', { name: 'More details' }).click()
}

for (const width of [320, 390]) {
  test('phone tables preserve readable columns inside their own scroll region: ' + width, async ({ page, chat }) => {
    await page.setViewportSize({ width, height: 844 })
    await open(page, chat)
    const region = page.getByRole('region', { name: 'Scrollable reply table', exact: true })
    await expect(region).toHaveAttribute('tabindex', '0')
    await expect(page.getByText('Scroll sideways to read all columns.', { exact: true })).toBeVisible()
    const size = await region.evaluate(el => ({ client: el.clientWidth, scroll: el.scrollWidth, page: document.documentElement.scrollWidth }))
    expect(size.scroll).toBeGreaterThan(size.client)
    expect(size.page).toBeLessThanOrEqual(width)
    const venue = await page.getByRole('columnheader', { name: /^Venue/ }).evaluate(el => {
      const range = document.createRange()
      range.selectNodeContents(el.firstChild)
      return { height: range.getBoundingClientRect().height, line: parseFloat(getComputedStyle(el).lineHeight) }
    })
    expect(venue.height).toBeLessThanOrEqual(venue.line)
    await region.evaluate(el => el.scrollLeft = el.scrollWidth)
    const last = await page.getByRole('columnheader', { name: /^Key contribution/ }).boundingBox()
    const box = await region.boundingBox()
    expect(last.x + last.width).toBeLessThanOrEqual(box.x + box.width + 1)
    await region.evaluate(el => el.scrollLeft = 0)
    await expect(page.locator('.item-selector')).toHaveCount(4)
    await details(page)
    await chat.respond(1, 'First paper answer.')
    expect(chat.posts[1].target.cells[1]).toEqual({ label: 'Venue', value: 'VIS 2021' })
  })
}

test('sending reveals pending exchange without moving focus', async ({ page, chat }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, chat, '| Paper | Notes |\n|---|---|\n| Alpha | ' + 'A long source sentence. '.repeat(90) + ' |\n| Beta | Brief |')
  await details(page)
  const waiting = page.locator('.exchange-delivery').getByText('Waiting for answer…', { exact: true })
  await expect(waiting).toBeInViewport()
  await expect(page.locator('.item-selector').first()).toBeFocused()
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeFocused()
  await chat.respond(1, 'Stopped answer.')
  await page.getByRole('button', { name: 'Retry', exact: true }).click()
  await chat.respond(2, 'Retried answer.')
  await expect(page.getByText('Retried answer.', { exact: true })).toBeVisible()
})

test('scrolling away preserves the reader through delayed delivery', async ({ page, chat }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page, chat, table + '\n\nDownstream reference.\n\n' + Array(30).fill('Reading space.').join('\n\n'))
  await details(page)
  await expect(page.locator('.exchange-delivery')).toBeInViewport()
  const passage = page.getByText('Downstream reference.', { exact: true })
  await passage.scrollIntoViewIfNeeded()
  const before = (await passage.boundingBox()).y
  await chat.respond(1, Array(15).fill('Delayed answer paragraph.').join('\n\n'))
  await expect(page.getByRole('button', { name: 'Show answer', exact: true })).toHaveCount(1)
  expect(Math.abs((await passage.boundingBox()).y - before)).toBeLessThan(1)
  // Scrolling alone must not transfer focus to the new answer.
  await expect(page.locator('.item-selector').first()).toBeFocused()
})

test('main requests expose waiting Stop and completion status', async ({ page, chat }) => {
  await page.goto('/')
  await page.locator('#inputText').fill('Examples')
  await page.locator('#inputText').press('Enter')
  const form = page.locator('main > form')
  const status = page.locator('[aria-live="polite"]')
  await expect(form).toHaveAttribute('aria-busy', 'true')
  await expect(form.getByText('Waiting for answer…')).toBeVisible()
  await expect(status).toHaveText('Waiting for answer…')
  await page.getByRole('button', { name: 'Stop', exact: true }).click()
  await expect(page.locator('#inputText')).toBeEditable()
  await expect(page.locator('#inputText')).toBeFocused()
  await expect(page.locator('#inputText')).toHaveValue('Examples')
  await chat.respond(0, 'Discard this answer.')
  await page.locator('#inputText').press('Enter')
  await chat.respond(1, 'First answer.')
  await expect(status).toHaveText('Answer 1 received.')
  await expect(page.getByLabel('Continue the conversation', { exact: true })).toBeVisible()
  await page.locator('#inputText').fill('Another question')
  await page.locator('#inputText').press('Enter')
  await chat.respond(2, 'Second answer.')
  await expect(status).toHaveText('Answer 2 received.')
})
