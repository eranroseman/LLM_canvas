import { test, expect, table } from './fixture.js'

const wording = 'Read design fixation. Compare **design** fixation again.'
const markdown = '| Topic | Venue |\n| --- | --- |\n| ' + wording + ' | VIS |\n\n- Bullet wording\n\n1. Numbered wording'

async function openReply(page, chat, reply = markdown) {
  await page.goto('/')
  await page.getByRole('textbox').fill('Examples')
  await page.getByRole('button', { name: 'Send' }).click()
  await chat.respond(0, reply)
  await expect(page.getByRole('table')).toBeVisible()
}

test('paper selectors preview the active row until More details is chosen', async ({ page, chat }) => {
  await page.setViewportSize({ width: 500, height: 800 })
  await openReply(page, chat, table)
  const selectors = page.getByRole('button', { name: /^Select row/ })
  await expect(selectors).toHaveCount(4)
  const first = page.getByRole('row', { name: /Fixation and Creativity/ }).getByRole('button', { name: /^Select row/ })
  const next = page.getByRole('row', { name: /How Visualization Designers/ }).getByRole('button', { name: /^Select row/ })
  const reference = page.getByLabel('Selected reference')
  const more = page.getByRole('button', { name: 'More details' })

  await first.click()
  await expect(first).toHaveAttribute('aria-pressed', 'true')
  await expect(reference).toContainText('VIS 2021')
  await expect(reference).toContainText('interviews with 15 practitioners')
  await expect(more).toBeVisible()
  expect(chat.posts).toHaveLength(1)

  await next.click()
  await expect(first).toHaveAttribute('aria-pressed', 'false')
  await expect(next).toHaveAttribute('aria-pressed', 'true')
  await expect(reference).toContainText('CHI 2025')
  expect(chat.posts).toHaveLength(1)

  await more.click()
  await chat.respond(1, 'This paper examines how designers use inspiration.')
  expect(chat.posts).toHaveLength(2)
  expect(chat.posts[1]).toMatchObject({
    kind: 'selection',
    action: 'More details',
    target: {
      kind: 'row',
      cells: [
        { label: 'Paper', value: 'How Visualization Designers Perceive and Use Inspiration ↗' },
        { label: 'Venue', value: 'CHI 2025' },
        { label: 'Key contribution', value: 'Examines sources of inspiration, creative practices, and the tension between inspiration and imitation.' },
      ],
    },
  })
  await expect(page.getByText('This paper examines how designers use inspiration.')).toBeVisible()
})

test('a bullet selector gives keyboard access to Selection actions', async ({ page, chat }) => {
  await openReply(page, chat)
  const item = page.getByRole('listitem').filter({ hasText: 'Bullet wording' })
  const selectItem = item.getByRole('button', { name: /^Select item/ })
  const actions = page.getByRole('region', { name: 'Selection actions' })

  await selectItem.focus()
  await page.keyboard.press('Space')
  await expect(selectItem).toHaveAttribute('aria-pressed', 'true')
  await expect(actions.getByLabel('Selected reference')).toHaveText('Bullet wording')
  await expect(actions).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(actions.getByRole('button', { name: 'More details' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(actions).toHaveCount(0)
  await expect(selectItem).toBeFocused()
  await expect(selectItem).toHaveAttribute('aria-pressed', 'false')
  expect(chat.posts).toHaveLength(1)

  await selectItem.press('Space')
  await expect(actions).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(selectItem).toBeFocused()
  await chat.respond(1, 'Details about the bullet.')
  await expect(page.getByText('Details about the bullet.')).toBeVisible()
})

test('a spanned cell leaves the next row selector reachable', async ({ page, chat }) => {
  await page.setViewportSize({ width: 1000, height: 800 })
  await openReply(page, chat, '<table><thead><tr><th>Paper</th><th>Method</th><th>Venue</th></tr></thead><tbody>' +
    '<tr><th scope="row" rowspan="2">A</th><td>Survey results with a longer explanation to give the actions panel sufficient width</td><td>VIS</td></tr>' +
    '<tr><td>B</td><td>C</td></tr></tbody></table>')
  const first = page.getByRole('button', { name: 'Select row A', exact: true })
  await first.click()
  await expect(page.getByRole('button', { name: 'More details' })).toBeVisible()
  const second = page.getByRole('button', { name: 'Select row B', exact: true })
  expect((await second.boundingBox()).x).toBeCloseTo((await first.boundingBox()).x, 0)
  await second.click({ timeout: 3000 })
  await expect(second).toHaveAttribute('aria-pressed', 'true')
})

test('copy and expand the second occurrence', async ({ page, chat, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openReply(page, chat)
  await page.locator('td strong').evaluate(strong => {
    window.getSelection().setBaseAndExtent(strong.nextSibling, 9, strong.firstChild, 0)
  })
  await page.keyboard.press('ControlOrMeta+c')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('design fixation')
  await expect(page.getByLabel('Selected reference')).toHaveText('design fixation')
  await page.getByRole('button', { name: 'Use whole row' }).click()
  await expect(page.getByLabel('Selected reference')).toContainText('VIS')
  await expect(page.locator('tbody tr')).toHaveClass(/selected-item/)
  expect(chat.posts).toHaveLength(1)
})

test('resolve an occurrence by offset', async ({ page, chat }) => {
  await openReply(page, chat)
  const [target, stale] = await page.evaluate(async markdown => {
    const { resolveTarget } = await import('/src/chat/selection.js')
    const { parseDocument } = await import('/src/chat/document.js')
    const doc = parseDocument('fixture', markdown)
    const block = [...doc.blocks.values()].find(block => block.text.startsWith('Read'))
    const anchor = {kind:'phrase', blockId:block.blockId, start:30, end:45, quote:'design fixation'}
    return [resolveTarget(anchor, doc, new Set()), resolveTarget({...anchor, quote:'different'}, doc, new Set())]
  }, markdown)
  expect(target).toMatchObject({start:30, end:45, quote:'design fixation', sentenceStart:22, sentence:'Compare design fixation again.', owner:{kind:'row'}})
  expect(stale).toBeNull()
})

test('keyboard expansion targets the focused list item', async ({ page, chat }) => {
  await openReply(page, chat)
  for (const fullItemWording of ['Bullet wording', 'Numbered wording']) {
    const item = page.getByRole('listitem').filter({ hasText: fullItemWording })
    await item.getByRole('button', {name:'Select text'}).focus()
    await page.keyboard.press('Enter')
    const editor = page.getByRole('textbox', {name:'Select passage'})
    await expect(editor).toBeFocused()
    await expect(editor).toHaveValue(fullItemWording)
    await page.keyboard.press('Home')
    await page.keyboard.press('Shift+ArrowRight')
    await expect(page.getByLabel('Selected reference')).toHaveText(fullItemWording[0])
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', {name:'Use whole item'})).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByLabel('Selected reference')).toHaveText(fullItemWording)
  }
  expect(chat.posts).toHaveLength(1)
})

test('a range across cells offers whole-row expansion', async ({ page, chat }) => {
  await openReply(page, chat)
  await page.locator('tbody tr').evaluate(row => {
    getSelection().setBaseAndExtent(row.cells[0].firstChild, 5, row.cells[1].firstChild, 3)
  })
  const expand = page.getByRole('button', { name: 'Use whole row' })
  await expect(expand).toBeVisible()
  await expect(page.getByLabel('Selected reference')).toHaveCount(0)
  await expand.click()
  await expect(page.locator('tbody tr')).toHaveClass(/selected-item/)
  expect(chat.posts).toHaveLength(1)
})


test('a range spanning two paragraphs can expand to the shared bullet', async ({ page, chat }) => {
  await openReply(page, chat, markdown + '\n\n- First paragraph.\n\n  Second paragraph.')
  const item = page.getByRole('listitem').filter({ hasText: 'First paragraph.' })
  await item.evaluate(li => {
    const [first, second] = li.querySelectorAll('p')
    getSelection().setBaseAndExtent(first.firstChild, 6, second.firstChild, 6)
  })
  const expand = page.getByRole('button', { name: 'Use whole item' })
  await expect(expand).toBeVisible()
  await expect(page.getByLabel('Selected reference')).toHaveCount(0)
  await expand.click()
  await expect(item).toHaveClass(/selected-item/)
  await expect(page.getByLabel('Selected reference')).toContainText('Second paragraph.')
  expect(chat.posts).toHaveLength(1)
})
