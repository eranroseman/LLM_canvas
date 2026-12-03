import { readFileSync } from 'node:fs'
import { test as base, expect } from '@playwright/test'

const assignment = readFileSync(new URL('../../docs/lecture-21-assignment-3.md', import.meta.url), 'utf8')
export const originalQuestion = assignment.match(/^\*\*User:\*\* (.+)$/m)[1]
export const table = assignment.match(/^(?:\|[^\n]+\n)+/m)[0]

export const test = base.extend({
  chat: async ({ page }, use) => {
    const posts = []
    const pending = []
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    }
    await page.route('**/api/chat', async route => {
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      posts.push(route.request().postDataJSON())
      const response = await new Promise(resolve => pending.push(resolve))
      await route.fulfill({ headers, contentType: 'application/json', ...response })
    })
    await use({
      posts,
      async respond(index, message, status = 200) {
        await expect.poll(() => Boolean(pending[index])).toBe(true)
        pending[index]({ status, body: JSON.stringify({ message }) })
      },
    })
  },
})
export { expect }
