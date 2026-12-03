import { test, expect, originalQuestion, table } from './fixture.js'

const nextQuestion = 'Which remaining papers used interviews?'

async function ask(page, label, question) {
  await page.getByLabel(label, { exact: true }).fill(question)
  await page.getByRole('button').last().click()
}

test('roots retain their source and scope the main composer', async ({ page, chat }) => {
  await page.goto('/')
  await ask(page, 'What do you want to chat about?', originalQuestion)
  await chat.respond(0, table + '\nA **summary**.')
  expect(chat.posts[0]).toEqual({ text: originalQuestion })
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByRole('textbox').fill(nextQuestion)
  await page.getByRole('button').last().click()
  await chat.respond(1, table)
  expect(chat.posts[1]).toMatchObject({ kind: 'reply', originQuestion: originalQuestion })
  expect(chat.posts[1].active.filter(x => x.kind === 'row')).toHaveLength(4)
  await expect(page.getByRole('columnheader', { name: 'Venue' })).toHaveCount(2)
  await expect(page.getByLabel(nextQuestion, { exact: true })).toBeVisible()
})

test('rendering preserves Markdown semantics and refresh starts fresh', async ({ page, chat }) => {
  await page.goto('/')
  await ask(page, 'What do you want to chat about?', originalQuestion)
  await chat.respond(0, table + '\nA **summary**. <iframe title="example"></iframe>')
  await expect(page.locator('article strong')).toHaveText('summary')
  await expect(page.locator('article iframe')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('table')).toHaveCount(0)
})

test('nested list evidence retains its order and a failed send remains editable', async ({ page, chat }) => {
  await page.goto('/')
  await ask(page, 'What do you want to chat about?', originalQuestion)
  await chat.respond(0, '1. Parent **wording**\n   - Child wording\n2. Last item')
  await expect(page.getByRole('listitem')).toHaveCount(3)
  const input = page.getByLabel(originalQuestion, { exact: true })
  await input.fill(nextQuestion)
  const send = page.getByRole('button', { name: 'Send', exact: true })
  await send.click()
  await expect(send).toBeDisabled()
  await chat.respond(1, 'Unavailable', 503)
  await expect(page.getByRole('alert')).toContainText('503')
  await expect(input).toHaveValue(nextQuestion)
  await expect(input).toBeEditable()
  expect(chat.posts[1].active.map(entry => entry.text)).toEqual(['Parent wording', 'Child wording', 'Last item'])
  expect(new Set(chat.posts[1].active.map(entry => entry.itemId)).size).toBe(3)
})
