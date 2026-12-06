import { test, expect, originalQuestion, table } from './fixture.js'

const nextQuestion = 'Which remaining papers used interviews?'

async function ask(page, label, question) {
  await page.getByLabel(label, { exact: true }).fill(question)
  await page.getByRole('button', { name: 'Send', exact: true }).click()
}

test('roots retain their source and scope the main composer', async ({ page, chat }) => {
  await page.goto('/')
  await ask(page, 'What do you want to chat about?', originalQuestion)
  await chat.respond(0, table + '\nA **summary**.')
  expect(chat.posts[0]).toEqual({ text: originalQuestion })
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByRole('textbox').fill(nextQuestion)
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await chat.respond(1, table)
  expect(chat.posts[1]).toMatchObject({ kind: 'reply', originQuestion: originalQuestion })
  expect(chat.posts[1].active.filter(x => x.kind === 'row')).toHaveLength(4)
  await expect(page.getByRole('columnheader', { name: 'Venue' })).toHaveCount(2)
  await expect(page.getByLabel('Continue the conversation', { exact: true })).toBeVisible()
})

test('rendering preserves Markdown semantics through refresh', async ({ page, chat }) => {
  await page.goto('/')
  await ask(page, 'What do you want to chat about?', originalQuestion)
  await chat.respond(0, table + '\nA **summary**. <iframe title="example"></iframe>\n\n' +
    '[Call](tel:5550100) [Unsupported](custom:example)')
  await expect(page.locator('article strong')).toHaveText('summary')
  await expect(page.locator('article iframe')).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Call' })).toHaveAttribute('href', 'tel:5550100')
  await expect(page.getByText('Unsupported', { exact: true })).not.toHaveAttribute('href')
  await page.reload()
  await expect(page.getByRole('table')).toHaveCount(1)
  await expect(page.locator('article iframe')).toHaveCount(0)
})

test('citations keep bold text around an italic venue followed by punctuation', async ({ page, chat }) => {
  await page.goto('/')
  await ask(page, 'What do you want to chat about?', originalQuestion)
  await chat.respond(0, [
    '- **Narrative Visualization. *IEEE TVCG (InfoVis)*, 16(6).**',
    '- **Design Study Methodology. *IEEE TVCG (InfoVis)*.**',
    '- \\*\\*Literal bold markers. *IEEE TVCG (InfoVis)*.\\*\\*',
    '- `**Unchanged code**`',
  ].join('\n'))
  const citations = page.getByRole('listitem')
  await expect(citations.locator('strong')).toHaveText([
    'Narrative Visualization. IEEE TVCG (InfoVis), 16(6).',
    'Design Study Methodology. IEEE TVCG (InfoVis).',
  ])
  await expect(citations.locator('strong em')).toHaveText(['IEEE TVCG (InfoVis)', 'IEEE TVCG (InfoVis)'])
  await expect(citations.nth(2)).toHaveText('**Literal bold markers. IEEE TVCG (InfoVis).**')
  await expect(citations.locator('code')).toHaveText('**Unchanged code**')
})

test('nested list evidence retains its order and a failed send remains editable', async ({ page, chat }) => {
  await page.goto('/')
  await ask(page, 'What do you want to chat about?', originalQuestion)
  await chat.respond(0, '1. Parent **wording**\n   - Child wording\n2. Last item')
  await expect(page.getByRole('listitem')).toHaveCount(3)
  const input = page.getByLabel('Continue the conversation', { exact: true })
  await input.fill(nextQuestion)
  const send = page.getByRole('button', { name: 'Send', exact: true })
  await send.click()
  await expect(send).toBeDisabled()
  await chat.respond(1, 'Unavailable', 503)
  await expect(page.getByRole('alert')).toContainText('unavailable')
  await expect(input).toHaveValue(nextQuestion)
  await expect(input).toBeEditable()
  expect(chat.posts[1].active.map(entry => entry.text)).toEqual(['Parent wording', 'Child wording', 'Last item'])
  expect(new Set(chat.posts[1].active.map(entry => entry.itemId)).size).toBe(3)
})

test('table evidence follows logical columns across header and body spans', async ({ page, chat }) => {
  await page.goto('/')
  await ask(page, 'What do you want to chat about?', originalQuestion)
  await chat.respond(0, `<table><thead>
    <tr><th rowspan="2">Paper</th><th colspan="2" scope="colgroup">Review</th></tr>
    <tr><th>Method</th><th>Venue</th></tr></thead><tbody>
    <tr><th scope="row" rowspan="2">A</th><td>Survey</td><td>VIS</td></tr>
    <tr><td colspan="2">Unreported</td></tr></tbody></table>`)
  await expect(page.getByRole('rowheader', { name: 'A' })).toBeVisible()
  await expect(page.getByText('Review', { exact: true })).toHaveAttribute('scope', 'colgroup')
  await ask(page, 'Continue the conversation', nextQuestion)
  await chat.respond(1, 'Done')
  expect(chat.posts[1].active.map(row => row.cells)).toEqual([
    [{ label: 'Paper', value: 'A' }, { label: 'Review / Method', value: 'Survey' }, { label: 'Review / Venue', value: 'VIS' }],
    [{ label: 'Review / Method / Venue', value: 'Unreported' }],
  ])
})
