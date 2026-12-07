import {test, expect} from './fixture.js'

const reply = '| Topic | Venue |\n| --- | --- |\n| Read design fixation again | VIS |\n| Another paper | CHI |'
async function open(page, chat, text = reply) {
  await page.goto('/')
  await page.getByRole('textbox').fill('Examples')
  await page.getByRole('button', {name:'Send'}).click()
  await chat.respond(0, text)
  await expect(page.locator('tbody')).toBeVisible()
}
async function box(locator, phrase) {
  return locator.evaluate((el, phrase) => {
    const range = document.createRange()
    const node = el.firstChild
    if (phrase) {
      const start = node.textContent.indexOf(phrase)
      range.setStart(node, start)
      range.setEnd(node, start + phrase.length)
    } else range.selectNodeContents(el)
    const r = range.getBoundingClientRect()
    return [r.left - 1, r.top - 1, r.right + 1, r.bottom + 1]
  }, phrase)
}
async function stroke(page, bounds, type = 'mouse', finish = 'pointerup') {
  const [l,t,r,b] = bounds
  if (type === 'mouse') {
    await page.mouse.move(l,t)
    await page.mouse.down()
    for (const [x,y] of [[r,t],[r,b],[l,b],[l,t]]) await page.mouse.move(x,y)
    await page.mouse.up()
  } else if (type === 'pen') {
    const cdp = await page.context().newCDPSession(page)
    if (finish === 'pointercancel') await page.evaluate(() => {
      document.addEventListener('pointerdown', event => { window.testPenId = event.pointerId }, {once:true})
    })
    for (const [event,x,y] of [['mousePressed',l,t],['mouseMoved',r,t],['mouseMoved',r,b],['mouseMoved',l,b]]) {
      await cdp.send('Input.dispatchMouseEvent',{type:event,pointerType:'pen',x,y,button:'left',buttons:1})
    }
    await expect(page.locator('.draw-outline')).toBeVisible()
    if (finish === 'pointercancel') {
      await page.evaluate(() => {
        document.dispatchEvent(new PointerEvent('pointercancel',{pointerId:window.testPenId,pointerType:'pen'}))
      })
      await expect(page.locator('.draw-outline')).toHaveCount(0)
    }
    await cdp.send('Input.dispatchMouseEvent',{type:'mouseReleased',pointerType:'pen',x:l,y:t,button:'left',buttons:0})
    await cdp.detach()
  } else if (type === 'touch') {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x:l, y:t, id:1 }] })
    for (const [x,y] of [[r,t],[r,b],[l,b],[l,t]])
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id:1 }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await cdp.detach()
  } else {
    await page.evaluate(({l,t,r,b,type,finish}) => {
      const source = document.elementFromPoint(l,t)
      for (const [event,x,y] of [['pointerdown',l,t],['pointermove',r,t],['pointermove',r,b],['pointermove',l,b],[finish,l,t]]) {
        source.dispatchEvent(new PointerEvent(event,{bubbles:true,pointerType:type,pointerId:1,clientX:x,clientY:y,button:0}))
      }
    }, {l,t,r,b,type,finish})
  }
}
test('circle previews and redraw replaces the target', async ({page,chat}) => {
  await open(page,chat)
  const status = page.locator('#drawHint')
  await expect(status).toBeAttached()
  await expect(status).toBeEmpty()
  const announcer = await status.elementHandle()
  await page.getByRole('switch',{name:'Draw to select'}).check()
  expect(await announcer.evaluate(el => el.isConnected && el === document.querySelector('#drawHint'))).toBe(true)
  await expect(status).toContainText('Turn off to highlight or scroll.')
  const rows = page.locator('tbody tr[data-item-id]')
  const words = await box(rows.first().locator('td').first(),'design fixation')
  await stroke(page, words)
  await expect(page.getByLabel('Selected reference')).toHaveText('design fixation')
  const first = await box(rows.first().locator('td').first(),'Read')
  const last = await box(rows.first().locator('td').last(),'VIS')
  await stroke(page, [first[0],first[1],last[2],last[3]], 'pen')
  await expect(page.getByRole('button',{name:'More details'})).toBeVisible()
  expect(chat.posts).toHaveLength(1)
  await page.getByRole('button',{name:'More details'}).click()
  await stroke(page, await box(rows.last().locator('td').first(),'Another'))
  await chat.respond(1,'Delayed response')
  await expect(page.getByLabel('Selected reference')).toHaveText('Another')
  await expect(page.getByRole('button',{name:'Show answer'})).toBeVisible()
})
test('ambiguous and cancelled strokes issue no command and highlighting works when off', async ({page,chat}) => {
  await open(page,chat)
  const toggle = page.getByRole('switch',{name:'Draw to select'})
  await toggle.click()
  const cells = page.locator('tbody td')
  const words = await box(cells.first(),'design fixation')
  const last = await box(cells.last(),'CHI')
  await stroke(page,[words[0],words[1],last[2],last[3]])
  await stroke(page,words,'pen','pointercancel')
  await expect(page.getByLabel('Selected reference')).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Undo'})).toHaveCount(0)
  await toggle.click()
  const [l,t,r,b] = words
  await page.mouse.move(l+1,(t+b)/2)
  await page.mouse.down()
  await page.mouse.move(r-1,(t+b)/2,{steps:8})
  await page.mouse.up()
  expect(await page.evaluate(() => getSelection().toString())).toBe('design fixation')
  expect(chat.posts).toHaveLength(1)
})
test('Tab to an offscreen source opens a focused selectable passage', async ({page,chat}) => {
  await open(page,chat,reply+'\n\n'+'Long answer. '.repeat(3000)+'\n\nNext source.')
  const buttons = page.getByRole('button',{name:'Select text'})
  await buttons.nth(await buttons.count()-2).focus()
  await page.keyboard.press('Tab')
  await expect(buttons.last()).toBeFocused()
  await page.evaluate(() => window.scrollTo({top:0,behavior:'instant'}))
  await page.keyboard.press('Enter')
  await page.keyboard.press('Control+a')
  await expect(page.getByLabel('Select passage')).toBeFocused()
  await expect(page.getByLabel('Selected reference')).toHaveText('Next source.')
})
test('the disclosure shows the first line and the expanded question preserves the excerpt', async ({page,chat}) => {
  await open(page,chat)
  await page.locator('tbody td').first().getByRole('button',{name:'Select text'}).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Control+a')
  await page.getByRole('button',{name:'Use whole row'}).click()
  await page.getByRole('button',{name:'Write a question'}).click()
  const question = 'How were participants recruited?\nExcerpt: We recruited through a mailing list.\nhttps://example.org/study'
  await page.getByLabel('Your question').fill(question)
  await page.getByRole('region',{name:'Selection actions'}).getByRole('button',{name:'Send question'}).click()
  await chat.respond(1,'From the excerpt.')
  await expect(page.getByRole('button', {name:'Hide follow-up How were participants recruited?', exact:true})).toBeVisible()
  expect(await page.locator('.exchange-question').textContent()).toBe(question)
})
test('linked text can be circled without following the link', async ({page,chat}) => {
  await open(page,chat,reply+'\n\nRead [these linked words](#destination).')
  await page.getByRole('switch',{name:'Draw to select'}).check()
  await stroke(page, await box(page.getByRole('link'),'linked'))
  await expect(page.getByLabel('Selected reference')).toHaveText('linked')
  expect(new URL(page.url()).hash).toBe('')
})

test('a circle starting in reply padding stays drawing instead of highlighting', async ({page,chat}) => {
  await open(page,chat,'Circle this opening passage.\n\n'+reply)
  await page.getByText('Draw to select',{exact:true}).click()
  const words = await box(page.getByText('Circle this opening passage.',{exact:true}),'Circle this opening passage.')
  const [l,t,r,b] = [words[0]-7,words[1]-3,words[2]+4,words[3]+3]
  await page.mouse.move(l,t)
  await page.mouse.down()
  await expect(page.locator('.draw-outline')).toBeVisible()
  for (const [x,y] of [[r,t],[r,b],[l,b],[l,t]]) await page.mouse.move(x,y)
  expect(await page.evaluate(() => getSelection().toString())).toBe('')
  await page.mouse.up()
  await expect(page.getByLabel('Selected reference')).toHaveText('Circle this opening passage.')
  await expect(page.getByRole('switch',{name:'Draw to select'})).toBeChecked()
})

test('a near-closed curved circle selects text but an open stroke does not', async ({page,chat}) => {
  await open(page,chat)
  await page.getByText('Draw to select',{exact:true}).click()
  const [l,t,r,b] = await box(page.locator('tbody td').first(),'design fixation')
  await page.mouse.move(l,t)
  await page.mouse.down()
  await page.mouse.move((l+r)/2,t)
  await page.mouse.move(r,b)
  await page.mouse.up()
  await expect(page.getByLabel('Selected reference')).toHaveCount(0)
  const cx=(l+r)/2, cy=(t+b)/2, rx=(r-l)/2+3, ry=(b-t)/2+6
  await page.mouse.move(cx,cy+ry)
  await page.mouse.down()
  for(let i=1;i<=60;i++) {
    const angle=Math.PI/2 + i/60 * (2*Math.PI - 35*Math.PI/180)
    await page.mouse.move(cx+rx*Math.cos(angle),cy+ry*Math.sin(angle))
  }
  await page.mouse.up()
  await expect(page.getByLabel('Selected reference')).toHaveText('design fixation')
})

test.describe('touch drawing', () => {
  test.use({hasTouch:true,viewport:{width:390,height:844}})
  test('touch circles select while enabled and normal scrolling returns when disabled', async ({page,chat}) => {
    await open(page,chat,reply+'\n\n'+'Reading space. '.repeat(500))
    await page.getByText('Draw to select',{exact:true}).click()
    const beforeDraw = (await page.locator('tbody td').first().boundingBox()).y
    await stroke(page,await box(page.locator('tbody td').first(),'design fixation'),'touch')
    await expect(page.getByLabel('Selected reference')).toHaveText('design fixation')
    expect(Math.abs((await page.locator('tbody td').first().boundingBox()).y-beforeDraw)).toBeLessThan(1)
    expect(await page.evaluate(() => getSelection().toString())).toBe('')
    await page.getByRole('switch',{name:'Draw to select'}).uncheck()
    const before = await page.evaluate(() => scrollY)
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:200,y:700,id:1}]})
    for(const y of [620,540,460,380,300])
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:200,y,id:1}]})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before)
    await cdp.detach()
  })
})
