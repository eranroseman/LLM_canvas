import { test, expect, table } from './fixture.js'

async function select(block, quote, last = false) {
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
  await expect(page.locator('tbody')).toBeVisible()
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
test('custom question, older answer ancestry, and delayed delivery', async ({page,chat,context}) => {
  await open(page,chat,table)
  const cell = page.locator('tbody td[data-block-id]').nth(1)
  async function row() {
    await select(cell,'VIS')
    await page.getByRole('button',{name:'Use whole row'}).click()
  }
  await row()
  await page.getByRole('button',{name:'Ask a question'}).click()
  const question = 'What supports this excerpt?\n“Interview findings” https://example.org/study'
  await context.grantPermissions(['clipboard-read','clipboard-write'])
  await page.evaluate(text => navigator.clipboard.writeText(text), question)
  const editor = page.getByRole('textbox',{name:'Follow-up question'})
  await expect(editor).toBeFocused()
  await page.keyboard.press('ControlOrMeta+v')
  await expect(editor).toHaveValue(question)
  expect(chat.posts).toHaveLength(1)
  await page.getByLabel('Selection actions').getByRole('button',{name:'Send',exact:true}).click()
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
    await page.getByRole('button',{name:'Ask a question'}).click()
    await page.getByLabel('Follow-up question').fill(question)
    if (question === 'Any evidence?') await page.getByLabel('Include surrounding items').check()
    await page.getByLabel('Selection actions').getByRole('button',{name:'Send',exact:true}).click()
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
