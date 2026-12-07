import { test, expect, table } from './fixture.js'

async function open(page, chat, markdown = table + '\n\nRead design fixation. Compare design fixation again.') {
  await page.goto('/')
  await page.locator('#inputText').fill('Examples')
  await page.locator('#inputText').press('Enter')
  await chat.respond(0, markdown)
  await expect(page.locator('.item-selector').first()).toBeVisible()
}
async function askRow(page, index = 0) {
  await page.locator('.item-selector').nth(index).click()
  await page.getByRole('button', { name: 'Write a question' }).click()
}
async function phrase(page, last) {
  const block = page.locator('p[data-block-id]').filter({ hasText: 'Read design fixation.' })
  await block.scrollIntoViewIfNeeded()
  await block.evaluate((el, last) => {
    const t = el.firstChild
    const start = last ? t.data.lastIndexOf('design fixation') : t.data.indexOf('design fixation')
    getSelection().setBaseAndExtent(t, start, t, start + 15)
  }, last)
  await page.getByRole('button', { name: 'Write a question' }).click()
}

test('selection help stays optional and writing a question waits for Send question', async ({ page, chat }) => {
  await open(page, chat)
  await page.locator('.item-selector').first().click()
  const panel = page.getByLabel('Selection actions')
  const evidence = panel.getByText('Answers use this reply and any source passage you paste. Papers are not looked up automatically.')
  await expect(evidence).toBeHidden()
  const help = panel.locator('summary', { hasText: 'How follow-ups work' })
  await help.focus()
  await page.keyboard.press('Enter')
  await expect(evidence).toBeVisible()
  await expect(panel.getByText(/Not relevant excludes this item/)).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(evidence).toBeHidden()
  const write = panel.getByRole('button', { name: 'Write a question' })
  await write.click()
  const field = panel.getByLabel('Your question')
  await expect(field).toBeFocused()
  await expect(panel.locator('label[for="selectionQuestion"]')).toBeVisible()
  await field.fill('Which evidence supports this method?')
  await panel.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(write).toBeFocused()
  expect(chat.posts).toHaveLength(1)
  await write.click()
  await expect(field).toHaveValue('Which evidence supports this method?')
  await panel.getByRole('button', { name: 'Send question', exact: true }).click()
  await chat.respond(1, 'The supplied excerpt supports it.')
  expect(chat.posts[1].action).toBe('Ask a question')
  expect(chat.posts[1].question).toBe('Which evidence supports this method?')
})

for (const width of [320, 390]) {
  test('phone selection composer fits its reference editor and actions: ' + width, async ({ page, chat }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page, chat)
    await askRow(page)
    await page.getByLabel('Your question').fill('A long question about this paper.\n'.repeat(3))
    const panel = page.getByLabel('Selection actions')
    const bounds = await panel.evaluate(el => {
      const p = el.getBoundingClientRect()
      return { width: el.clientWidth, scrollWidth: el.scrollWidth, x: p.x, right: p.right,
        children: [...el.querySelectorAll('textarea, form, button')].map(c => {
          const b = c.getBoundingClientRect()
          return { x: b.x, right: b.right, width: c.clientWidth, scrollWidth: c.scrollWidth }
        }) }
    })
    expect(bounds.scrollWidth).toBeLessThanOrEqual(bounds.width + 1)
    for (const child of bounds.children) {
      expect(child.x).toBeGreaterThanOrEqual(bounds.x)
      expect(child.right).toBeLessThanOrEqual(bounds.right + 1)
      expect(child.scrollWidth).toBeLessThanOrEqual(child.width + 1)
    }
  })
}

test('selection drafts survive closing switching and late completion', async ({ page, chat }) => {
  await open(page, chat)
  const editor = page.getByLabel('Your question')
  await askRow(page)
  await editor.fill('First draft')
  await page.getByRole('checkbox').check()
  await page.keyboard.press('Escape')
  await askRow(page, 1)
  await editor.fill('Second draft')
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.mouse.click(2, 2)
  await askRow(page)
  await expect(editor).toHaveValue('First draft')
  await expect(page.getByRole('checkbox')).toBeChecked()
  await page.getByLabel('Selection actions').getByRole('button', { name: 'Send question', exact: true }).click()
  await askRow(page)
  await editor.fill('A newer draft')
  await chat.respond(1, 'Earlier answer.')
  await expect(editor).toHaveValue('A newer draft')
  await page.keyboard.press('Escape')
  await askRow(page, 1)
  await expect(editor).toHaveValue('Second draft')
  await page.getByLabel('Selection actions').getByRole('button', { name: 'Send question', exact: true }).click()
  await chat.respond(2, 'Unavailable', 503)
  await askRow(page, 1)
  await expect(editor).toHaveValue('Second draft')
  await page.getByLabel('Selection actions').getByRole('button', { name: 'Send question', exact: true }).click()
  await chat.respond(3, 'Successful answer.')
  await expect(page.getByText('Successful answer.', { exact: true })).toBeVisible()
  await askRow(page, 1)
  await expect(editor).toHaveValue('')
})

test('repeated phrase occurrences retain independent drafts', async ({ page, chat }) => {
  await open(page, chat)
  await phrase(page, false)
  await page.getByLabel('Your question').fill('First occurrence')
  await page.keyboard.press('Escape')
  await phrase(page, true)
  await page.getByLabel('Your question').fill('Second occurrence')
  await page.keyboard.press('Escape')
  await phrase(page, false)
  await expect(page.getByLabel('Your question')).toHaveValue('First occurrence')
})

test('scope preview matches eligible original group evidence', async ({ page, chat }) => {
  await open(page, chat)
  await askRow(page)
  await expect(page.getByRole('checkbox', { name: 'Include all 4 papers in this table', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await page.getByRole('button', { name: 'Not relevant' }).click()
  await askRow(page)
  await page.getByRole('checkbox', { name: 'Include all 3 papers in this table', exact: true }).check()
  await page.getByLabel('Your question').fill('What supports this?')
  await page.getByLabel('Selection actions').getByRole('button', { name: 'Send question', exact: true }).click()
  await chat.respond(1, '- Answer-local item\n- Another answer-local item')
  expect(chat.posts[1].active).toHaveLength(3)
  const item = page.getByRole('listitem').first()
  await item.getByRole('button', { name: /^Select item/ }).click()
  await page.getByRole('button', { name: 'Write a question' }).click()
  await page.getByRole('checkbox', { name: 'Include all 3 papers in the original table', exact: true }).check()
  await page.getByLabel('Your question').fill('Compare the evidence')
  await page.getByLabel('Selection actions').getByRole('button', { name: 'Send question', exact: true }).click()
  await chat.respond(2, 'Original group answer.')
  expect(chat.posts[2].active).toEqual(chat.posts[1].active)
  await phrase(page, false)
  await expect(page.getByRole('checkbox')).toHaveCount(0)
})

test.describe('coarse pointer controls', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })
  test('selection targets have room for touch', async ({ page, chat }) => {
    await open(page, chat)
    const selector = await page.locator('.item-selector').first().boundingBox()
    expect(selector.width).toBeGreaterThanOrEqual(44)
    expect(selector.height).toBeGreaterThanOrEqual(44)
    await askRow(page)
    for (const button of await page.getByLabel('Selection actions').getByRole('button').all()) {
      const b = await button.boundingBox()
      expect(b.width).toBeGreaterThanOrEqual(44)
      expect(b.height).toBeGreaterThanOrEqual(44)
    }
  })
})
