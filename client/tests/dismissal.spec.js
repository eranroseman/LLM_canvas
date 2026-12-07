import { test, expect } from './fixture.js'

const papers = '| Paper | Topic |\n|---|---|\n| Alpha | Interviews |\n| Beta | Interviews |\n| Gamma | Diaries |\n| Delta | Observation |'
const question = 'Compare the remaining papers'
async function main(page, text) {
  const field = page.locator('#inputText')
  await field.fill(text)
  await field.press('Enter')
}
async function open(page, chat, markdown = papers) {
  await page.goto('/')
  await main(page, 'Older question')
  await chat.respond(0, markdown)
}
async function whole(page, text, kind = 'row') {
  const block = page.locator('[data-block-id]').filter({hasText: text}).first()
  await block.evaluate(element => {
    const node = element.firstChild
    getSelection().setBaseAndExtent(node, 0, node, node.length)
  })
  await page.getByRole('button', {name:'Use whole ' + kind}).click()
}
async function dismiss(page, text, kind) {
  await whole(page, text, kind)
  await page.getByRole('button', {name:'Not relevant'}).click()
}
async function compare(page) {
  await whole(page, 'Beta')
  await page.getByRole('button',{name:'Write a question'}).click()
  await page.getByLabel('Your question').fill(question)
  await page.getByLabel('Selection actions').getByRole('button',{name:'Send question',exact:true}).click()
}
test('late answer survives dismissal and leaves the reader in place', async ({page,chat}) => {
  await open(page,chat)
  await whole(page,'Alpha')
  await page.getByRole('button',{name:'More details'}).click()
  await dismiss(page,'Alpha')
  const stub = page.getByRole('row').filter({hasText:'Alpha'})
  await whole(page,'Beta')
  await page.getByRole('button',{name:'Write a question'}).click()
  const field = page.getByLabel('Your question')
  const beta = page.locator('td[data-block-id]').filter({hasText:'Beta'}).first()
  const before = await beta.boundingBox()
  await chat.respond(1,'Private exchange excerpt')
  await expect(field).toBeFocused()
  await expect(stub.getByRole('button',{name:'Undo'})).toBeVisible()
  expect((await beta.boundingBox()).y).toBe(before.y)
  await stub.getByRole('button',{name:'Undo'}).click()
  await expect(field).toBeFocused()
  await whole(page,'Alpha')
  await expect(page.getByText('Private exchange excerpt')).toBeVisible()
  expect(chat.posts).toHaveLength(2)
})
test('retry rebuilds the original scope and retains the draft', async ({page,chat}) => {
  await open(page,chat)
  await compare(page)
  await chat.respond(1,'Failed',503)
  await main(page,'Newer question')
  await chat.respond(2,papers)
  await dismiss(page,'Alpha')
  await page.getByRole('button',{name:'Retry'}).click()
  await chat.respond(3,'Successful retry')
  expect(chat.posts[3]).toEqual({...chat.posts[1],active:chat.posts[1].active.slice(1)})
  expect(chat.posts[3].originQuestion).toBe('Older question')
  await expect(page.locator('[data-turn-id]')).toHaveCount(1)
  await expect(page.locator('[data-turn-id]')).toContainText('Successful retry')
})
test('main and row scope follow dismissal and Undo', async ({page,chat}) => {
  await open(page,chat)
  await whole(page,'Alpha')
  await page.getByRole('button',{name:'More details'}).click()
  await chat.respond(1,'Private exchange excerpt')
  await dismiss(page,'Alpha')
  await compare(page)
  await chat.respond(2,'First comparison')
  await main(page,question)
  await chat.respond(3,'Failed',503)
  await page.getByRole('button',{name:'Undo'}).click()
  await compare(page)
  await chat.respond(4,'Second comparison')
  await main(page,question)
  await chat.respond(5,'Main answer')
  for (const index of [2,3]) {
    expect(JSON.stringify(chat.posts[index])).not.toMatch(/Alpha|Private exchange excerpt/)
    expect(chat.posts[index].active).toHaveLength(3)
  }
  for (const index of [4,5]) expect(chat.posts[index].active).toHaveLength(4)
})
test('nested table and list owners exclude dismissed descendants', async ({page,chat}) => {
  await open(page,chat,'<table><thead><tr><th>Paper</th></tr></thead><tbody><tr><td>Parent paper<ul><li>Nested point<ul><li>Private detail</li></ul></li></ul></td></tr></tbody></table>')
  await dismiss(page,'Nested point','item')
  await whole(page,'Parent paper')
  await page.getByRole('button',{name:'More details'}).click()
  await chat.respond(1,'Parent answer')
  expect(chat.posts[1].target.cells[0].value).toBe('Parent paper')
  await main(page,question)
  await chat.respond(2,'Answer')
  expect(JSON.stringify(chat.posts[2])).not.toMatch(/Nested point|Private detail/)
  expect(chat.posts[2].active[0].cells[0].value).toBe('Parent paper')
})
test('inline wrappers isolate nearby phrases and main evidence from nested dismissals', async ({page,chat}) => {
  await open(page,chat,'<div><a href="/papers"><strong>Papers</strong><ul><li>Alpha</li><li>Beta</li></ul></a></div>')
  const alpha = page.getByRole('listitem').filter({hasText:'Alpha'}).locator('[data-block-id]')
  await alpha.evaluate(element => getSelection().setBaseAndExtent(element.firstChild,0,element.firstChild,5))
  await page.getByRole('button',{name:'Use whole item'}).click()
  await page.getByRole('button',{name:'Not relevant'}).click()
  const phrase = page.locator('a strong')
  await phrase.evaluate(element => getSelection().setBaseAndExtent(element.firstChild,0,element.firstChild,6))
  await page.getByRole('button',{name:'Explain',exact:true}).click()
  await chat.respond(1,'Explanation')
  expect(chat.posts[1].target.sentence).toBe('Papers')
  await main(page,'Compare')
  await chat.respond(2,'Answer')
  expect(chat.posts[2].active.map(entry => entry.text)).toEqual(['Papers','Beta'])
})
