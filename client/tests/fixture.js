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
      if (!response) return
      try {
        if (response.abort) await route.abort()
        else await route.fulfill({ headers, contentType: 'application/json', ...response })
      } catch (error) {
        if (!page.isClosed() && !route.request().failure()) throw error
      }
    })
    async function respond(index, response) {
      await expect.poll(() => Boolean(pending[index])).toBe(true)
      pending[index](response)
    }
    await use({
      posts,
      respond: (index, message, status = 200) => respond(index, { status, body: JSON.stringify({ message }) }),
      respondRaw: (index, body, status = 200) => respond(index, { status, body }),
      fail: index => respond(index, { abort: true }),
    })
    for (const resolve of pending) resolve(null)
    await page.unrouteAll({ behavior: 'ignoreErrors' })
  },
})
export { expect }
