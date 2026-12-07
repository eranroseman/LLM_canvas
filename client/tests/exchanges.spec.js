import { test, expect, table } from './fixture.js'

async function select(block, quote, last = false) {
  await block.scrollIntoViewIfNeeded()
  await block.evaluate((element, {quote, last}) => {
    const text = element.firstChild
    const start = last ? text.data.lastIndexOf(quote) : text.data.indexOf(quote)
    getSelection().setBaseAndExtent(text, start, text, start + quote.length)
  }, {quote, last})
}
async function open(page, chat, reply) {
  await page.goto('/')
  await page.locator('#inputText').fill('Examples')
  await page.getByRole('button', {name:'Send'}).click()
  await chat.respond(0, reply)
  await expect(page.locator('tbody').first()).toBeVisible()
}
test('commands bind to each occurrence and reopening is local', async ({page, chat}) => {
  await open(page, chat, '| Topic |\n|---|\n| Read design fixation. Compare design fixation again. |')
  const cell = page.locator('td[data-block-id]').first()
  for (const last of [true, false]) {
    await select(cell, 'design fixation', last)
    await page.getByRole('button', {name:'Explain', exact:true}).click()
    await chat.respond(last ? 1 : 2, last ? 'Second occurrence' : 'First occurrence')
  }
  expect(chat.posts[1].target).toMatchObject({start:30,end:45})
  for (const last of [true,false]) {
    await select(cell,'design fixation',last)
    await expect(page.locator('.exchange-turn:visible')).toContainText(last ? 'Second occurrence' : 'First occurrence')
  }
  expect(chat.posts).toHaveLength(3)
})

test('an explanation can be hidden while pending and shown without another request', async ({page, chat}) => {
  await open(page, chat, table + '\n\nRead this passage.')
  const passage = page.getByText('Read this passage.', {exact:true})
  await select(passage, 'this passage')
  await page.getByRole('button', {name:'Explain', exact:true}).click()
  const hide = page.getByRole('button', {name:'Hide explanation this passage'})
  await expect(hide).toHaveAttribute('aria-expanded', 'true')
  await hide.click()
  const show = page.getByRole('button', {name:'Show explanation this passage'})
  await expect(show).toHaveAttribute('aria-expanded', 'false')
  await expect(show).toBeFocused()
  await chat.respond(1, 'Saved explanation.')
  await expect(page.locator('[aria-live="polite"]')).toHaveText('Answer 1 received for Explain')
  const answer = page.getByText('Saved explanation.', {exact:true})
  await expect(answer).toBeHidden()
  await show.press('Enter')
  await expect(answer).toBeVisible()
  await expect(hide).toBeFocused()
  expect(chat.posts).toHaveLength(2)
})

test('custom question, older answer ancestry, and delayed delivery', async ({page,chat,context}) => {
  await open(page,chat,table)
  const cell = page.locator('tbody td[data-block-id]').nth(1)
  async function row() {
    await select(cell,'VIS')
    await page.getByRole('button',{name:'Use whole row'}).click()
  }
  await row()
  await page.getByRole('button',{name:'Write a question'}).click()
  const question = 'What supports this excerpt?\n“Interview findings” https://example.org/study'
  await context.grantPermissions(['clipboard-read','clipboard-write'])
  await page.evaluate(text => navigator.clipboard.writeText(text), question)
  const editor = page.getByRole('textbox',{name:'Your question'})
  await expect(editor).toBeFocused()
  await page.keyboard.press('ControlOrMeta+v')
  await expect(editor).toHaveValue(question)
  expect(chat.posts).toHaveLength(1)
  await page.getByLabel('Selection actions').getByRole('button',{name:'Send question',exact:true}).click()
  await chat.respond(1,'They interviewed 15 practitioners. <img onerror="alert(1)">')
  const turn = page.locator('.exchange-turn').first()
  await expect(turn.locator('xpath=ancestor::td[1]')).toHaveAttribute('colspan','3')
  await expect(turn.locator('[onerror]')).toHaveCount(0)
  await row()
  await page.getByRole('button',{name:'More details'}).click()
  await chat.respond(2,'Sibling excerpt')
  expect(chat.posts[2].target.cells[1]).toEqual({label:'Venue',value:'VIS 2021'})
  await select(turn.locator('p[data-block-id]'),'They')
  await page.getByRole('button',{name:'Explain',exact:true}).click()
  await page.locator('#inputText').focus()
  await chat.respond(3,'Additional explanation')
  await expect(page.getByText('Additional explanation',{exact:true})).toBeVisible()
  await expect(page.locator('#inputText')).toBeFocused()
  expect(chat.posts[3].parent).toEqual({origin:chat.posts[1].target,question})
  expect(chat.posts[3].target).toMatchObject({quote:'They',sentence:'They interviewed 15 practitioners.'})
  expect(JSON.stringify(chat.posts[3])).not.toContain('Sibling excerpt')
  expect(chat.posts[1]).not.toHaveProperty('active')
})

test('grouped questions, failed retry, and asynchronous slots stay in order', async ({page,chat}) => {
  await open(page,chat,table + '\n\n- First list item\n- Second list item')
  const item = page.getByRole('listitem').first()
  const block = item.locator('[data-block-id]').first()
  for (const question of ['Compare these items', 'Any evidence?']) {
    await select(block,'First')
    await page.getByRole('button',{name:'Write a question'}).click()
    await page.getByLabel('Your question').fill(question)
    if (question === 'Any evidence?') await page.getByRole('checkbox', {name:/Include all/}).check()
    await page.getByLabel('Selection actions').getByRole('button',{name:'Send question',exact:true}).click()
    await expect.poll(() => chat.posts.length).toBe(question === 'Any evidence?' ? 3 : 2)
  }
  await chat.respond(2,'Later answer')
  await chat.respond(1,'Failure',503)
  const turns = item.locator('.exchange-turn')
  await expect(turns.nth(1)).toContainText('Later answer')
  await turns.first().getByRole('button',{name:'Retry'}).click()
  await chat.respond(3,'Retried earlier answer')
  await expect(turns.first()).toContainText('Retried earlier answer')
  expect(chat.posts[1].active.map(item => item.text)).toEqual(['First list item','Second list item'])
  expect(chat.posts[2].active).toEqual(chat.posts[1].active)
  expect(chat.posts[3]).toEqual(chat.posts[1])
  const main = page.locator('#inputText')
  await main.fill('Quoted excerpt')
  await main.press('Shift+Enter')
  await main.pressSequentially('https://example.org')
  await main.press('Enter')
  await chat.respond(4,'Root reply')
  expect(chat.posts[4].question).toBe('Quoted excerpt\nhttps://example.org')
})

test('copy below an expanded exchange keeps the passage still through delayed delivery', async ({page,chat,context}) => {
  await context.grantPermissions(['clipboard-read','clipboard-write'])
  await open(page,chat,table + '\n\nDownstream reference.')
  const cell = page.locator('tbody td[data-block-id]').nth(1)
  const source = page.getByText('Downstream reference.', {exact:true})
  await select(cell,'VIS')
  await page.getByRole('button',{name:'Explain',exact:true}).click()
  await chat.respond(1, Array(10).fill('First answer paragraph.').join('\n\n'))
  await expect(page.getByText('First answer paragraph.', {exact:true}).first()).toBeVisible()
  await select(cell,'VIS')
  await page.getByRole('button',{name:'Explain',exact:true}).click()
  await expect(page.getByText('Waiting for answer…')).toBeVisible()
  await source.scrollIntoViewIfNeeded()
  const y = (await source.boundingBox()).y
  await select(source,'Downstream')
  await expect(page.getByLabel('Selected reference')).toHaveText('Downstream')
  await expect(page.locator('.exchange-panel button[aria-expanded=true]')).toHaveCount(1)
  expect(Math.abs((await source.boundingBox()).y - y)).toBeLessThan(1)
  await page.keyboard.press('ControlOrMeta+c')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Downstream')
  await page.getByRole('button',{name:'Write a question'}).click()
  const editor = page.getByLabel('Your question')
  await expect(editor).toBeFocused()
  const before = (await source.boundingBox()).y
  await chat.respond(2, Array(15).fill('Delayed paragraph.').join('\n\n'))
  await expect(page.getByRole('button',{name:'Show answer'})).toBeAttached()
  expect(Math.abs((await source.boundingBox()).y - before)).toBeLessThan(1)
  await expect(editor).toBeFocused()
  await page.getByRole('button',{name:'Show answer'}).click()
  await expect(page.getByText('Delayed paragraph.', {exact:true})).toHaveCount(15)
})

test('header questions use their table group', async ({page, chat}) => {
  await open(page, chat, '| Venue |\n|---|\n| VIS |\n\n| Paper |\n|---|\n| Other |')
  await select(page.getByRole('columnheader').first(), 'Venue')
  await page.getByRole('button', {name:'Write a question'}).click()
  await page.getByLabel('Your question').fill('What about remaining rows?')
  await page.getByLabel('Selection actions').getByRole('button',{name:'Send question'}).click()
  await chat.respond(1,'OK')
  expect(chat.posts[1].active.map(entry => entry.cells[0].value)).toEqual(['VIS'])
})

test.describe('selection dismissal', () => {
  test.use({ hasTouch: true })
  test('copy then click, tap outside or escape releases the passage', async ({page, chat, context}) => {
    await context.grantPermissions(['clipboard-read','clipboard-write'])
    await open(page, chat, '| Venue |\n|---|\n| VIS |')
    for (const gesture of ['click','tap','escape']) {
      const box = await page.getByRole('columnheader').evaluate(cell => {
        const range = document.createRange()
        range.selectNodeContents(cell.firstChild)
        const { left, right, top, height } = range.getBoundingClientRect()
        return { left, right, y: top + height / 2 }
      })
      await page.mouse.move(box.left, box.y)
      await page.mouse.down()
      await page.mouse.move(box.right, box.y, { steps: 8 })
      await page.mouse.up()
      await expect(page.getByLabel('Selected reference')).toHaveText('Venue')
      await page.keyboard.press('ControlOrMeta+c')
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Venue')
      if (gesture === 'click') await page.mouse.click(2,2)
      else if (gesture === 'tap') await page.touchscreen.tap(2,2)
      else await page.keyboard.press('Escape')
      await expect(page.getByLabel('Selection actions')).toHaveCount(0)
      await expect(page.locator('.passage-highlight')).toHaveCount(0)
    }
    expect(chat.posts).toHaveLength(1)
  })
})

test('task list state survives rendering and evidence collection', async ({page, chat}) => {
  await open(page, chat, '| Venue |\n|---|\n| VIS |\n\n- [x] Done\n- [ ] Pending')
  await expect(page.getByRole('listitem')).toHaveText(['☑ Done','☐ Pending'])
  await page.locator('#inputText').fill('Which tasks remain?')
  await page.locator('#inputText').press('Enter')
  await chat.respond(1,'One')
  expect(chat.posts[1].active.filter(entry => entry.kind === 'item').map(entry => entry.text)).toEqual(['☑ Done','☐ Pending'])
})

test('merged cell exchange preserves source rowspans and fills logical width', async ({page, chat}) => {
  await open(page, chat, '<table><tbody><tr><td rowspan="0">Area</td><td colspan="2">Topic</td></tr><tr><td>B</td><td>C</td></tr></tbody></table>')
  await select(page.getByRole('cell').nth(1), 'Topic')
  await page.getByRole('button',{name:'Explain',exact:true}).click()
  await chat.respond(1,'Detail')
  const after = page.locator('.exchange-panel').locator('xpath=ancestor::td[1]')
  await expect(after).toHaveAttribute('colspan','3')
  const area = await page.getByRole('cell',{name:/Area/}).boundingBox()
  expect((await after.boundingBox()).x).toBeCloseTo(area.x, 0)
  const second = await page.getByRole('cell',{name:/^B/}).boundingBox()
  expect(second.x).toBeGreaterThanOrEqual(area.x + area.width - 1)
  expect(second.y + second.height).toBeLessThanOrEqual(area.y + area.height + 1)
})

test('identical Explain completions announce distinct turns', async ({page, chat}) => {
  await open(page, chat, '| Venue |\n|---|\n| VIS |')
  let prior = ''
  for (const index of [1,2]) {
    await select(page.getByRole('columnheader'),'Venue')
    await page.getByRole('button',{name:'Explain',exact:true}).click()
    await chat.respond(index,'Result')
    const status = page.locator('[aria-live="polite"]')
    await expect(status).toContainText('Explain')
    await expect(status).not.toHaveText(prior)
    prior = await status.textContent()
  }
})
