import { test, expect } from './fixture.js'

const wording = 'Read design fixation. Compare **design** fixation again.'
const markdown = '| Topic | Venue |\n| --- | --- |\n| ' + wording + ' | VIS |\n\n- Bullet wording\n\n1. Numbered wording'

async function openReply(page, chat, reply = markdown) {
  await page.goto('/')
  await page.getByRole('textbox').fill('Examples')
  await page.getByRole('button', { name: 'Send' }).click()
  await chat.respond(0, reply)
  await expect(page.locator('td strong')).toBeVisible()
}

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
