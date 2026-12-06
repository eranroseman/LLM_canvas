import { test, expect } from './fixture.js'

async function start(page, preAborted = false) {
  await page.evaluate(async preAborted => {
    const { postChat } = await import('/src/chat/requests.js')
    window.requestController = new AbortController()
    if (preAborted) window.requestController.abort()
    window.requestResult = null
    postChat({ text: 'Examples' }, window.requestController.signal).then(
      answer => window.requestResult = { ok: true, answer },
      error => window.requestResult = { ok: false, message: error.message },
    )
  }, preAborted)
}

test('request errors preserve recovery instructions', async ({ page, chat }) => {
  await page.goto('/')
  for (const [index, kind] of ['service', 'network', 'invalid', 'empty'].entries()) {
    await start(page)
    if (kind === 'service') await chat.respond(index, 'Unavailable', 503)
    if (kind === 'network') await chat.fail(index)
    if (kind === 'invalid') await chat.respondRaw(index, 'not JSON')
    if (kind === 'empty') await chat.respond(index, '')
    await expect.poll(() => page.evaluate(() => window.requestResult)).not.toBeNull()
    const result = await page.evaluate(() => window.requestResult)
    expect(result.ok).toBe(false)
    expect(result.message).toMatch(/try again/i)
    expect(result.message).toMatch(kind === 'service' ? /unavailable/i : kind === 'network' ? /connect/i : /answer/i)
  }
})

test('stopping a request prevents a late successful result', async ({ page, chat }) => {
  await page.goto('/')
  await start(page)
  await expect.poll(() => chat.posts.length).toBe(1)
  await page.evaluate(() => window.requestController.abort())
  await expect.poll(() => page.evaluate(() => window.requestResult?.message)).toMatch(/stopped/i)
  await chat.respond(0, 'Late answer')
  expect(await page.evaluate(() => window.requestResult.ok)).toBe(false)
})

test('a stalled request ends after sixty seconds', async ({ page, chat }) => {
  await page.goto('/')
  await page.clock.install()
  await start(page)
  await expect.poll(() => chat.posts.length).toBe(1)
  await page.clock.fastForward(60_001)
  await expect.poll(() => page.evaluate(() => window.requestResult?.message)).toMatch(/too long/i)
  await start(page, true)
  await expect.poll(() => page.evaluate(() => window.requestResult?.message)).toMatch(/stopped/i)
  expect(chat.posts).toHaveLength(1)
})
