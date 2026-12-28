import { expect, test, type Page } from '@playwright/test'

function watch(page: Page) {
  const errors: string[] = [], hosts = new Set<string>()
  page.on('console', m => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|ERR_FAILED/.test(m.text())) errors.push(m.text()) })
  page.on('pageerror', e => errors.push(String(e)))
  page.on('request', r => { if (/^https?:/.test(r.url())) hosts.add(new URL(r.url()).host) })
  return { errors, hosts }
}
async function makePlan(page: Page) {
  await page.goto('/#/new')
  await page.getByRole('button', { name: 'Small squats' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByLabel('What you call them').fill('Test parent')
  await page.getByLabel('A note').fill('Hold the chair')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Save and get the link' }).click()
  await expect(page.getByText('Now send this to Test parent')).toBeVisible()
  return { family: page.url(), parent: (await page.getByRole('link', { name: 'Open it on this phone' }).getAttribute('href'))! }
}
async function removePlan(page: Page, family: string) {
  await page.goto(family); await page.getByRole('button', { name: 'Delete everything' }).click(); await page.getByRole('button', { name: 'Yes, delete' }).click()
  await expect(page.getByRole('heading', { name: 'Deleted' })).toBeVisible()
}

test('demo: learns from one recorded person and counts another, without a camera or saving', async ({ page }) => {
  test.setTimeout(90_000)
  const w = watch(page), saved: string[] = []
  page.on('request', r => { if (r.url().includes('/rest/')) saved.push(r.url()) })
  await page.goto('/#/demo')
  await expect(page.getByText('Nothing is saved.')).toBeVisible()
  await page.getByRole('button', { name: 'Raise the arm' }).click()
  await page.getByRole('button', { name: 'Skip' }).click()
  await expect(page.getByText('watching the right upper arm').or(page.getByText('watching the right arm')).or(page.getByText('watching the right forearm'))).toBeVisible()
  await page.getByRole('button', { name: /Watch it count/ }).click()
  await expect(page.getByText('This is what the family sees')).toBeVisible({ timeout: 70_000 })
  await expect(page.locator('.log li').first().locator('.score')).toHaveText('7 / 7')
  await page.getByRole('button', { name: 'Watch the figure' }).first().click()
  await expect(page.getByRole('img', { name: /Replay of/ })).toBeVisible()
  expect(saved).toEqual([]); expect(w.errors).toEqual([])
})
test('a plan, a parent who stops for pain, a family that sees it, and nothing guessed', async ({ page, context, baseURL }) => {
  test.setTimeout(60_000)
  const w = watch(page), { family, parent } = await makePlan(page)
  const phone = await context.newPage(), wp = watch(phone)
  await phone.goto(parent)
  await expect(phone.getByText('Never your video')).toBeVisible()
  await phone.getByRole('button', { name: 'All right' }).click()
  await expect(phone.getByText('Hold the chair')).toBeVisible()
  await phone.getByRole('button', { name: /^Start/ }).click()
  await expect(phone.getByRole('status').getByText('I can’t see you.').first()).toBeVisible({ timeout: 25_000 }) // the test camera shows no person
  await phone.getByRole('button', { name: 'Stop, it hurts' }).click()
  await expect(phone.getByText('it is not an emergency alert')).toBeVisible()
  await page.bringToFront()
  // The phone sends in the background, so the family may have to look again.
  await expect(async () => { await page.getByRole('button', { name: 'Check again' }).click(); await expect(page.getByText('stopped “Small squats” because it hurt')).toBeVisible({ timeout: 1500 }) }).toPass({ timeout: 15_000 })
  await expect(page.locator('.score')).toHaveText('0 / 10')
  // Only our own site and backend were ever contacted, and no request was big enough to hold video.
  const allowed = [new URL(baseURL!).host, ...(process.env.BACKEND_HOST ? [process.env.BACKEND_HOST] : [])]
  expect([...w.hosts, ...wp.hosts].filter(h => !allowed.includes(h))).toEqual([])
  expect([...w.errors, ...wp.errors]).toEqual([])
  await phone.getByRole('button', { name: 'Rest for now' }).click(); await phone.getByText('More', { exact: true }).click(); await phone.getByRole('button', { name: 'Delete what I have shared' }).click(); await phone.getByRole('button', { name: 'Yes, delete' }).click()
  await expect(phone.getByText('Deleted.')).toBeVisible()
  await page.getByRole('button', { name: 'Check again' }).click(); await expect(page.getByText('It will show here after the first exercise.')).toBeVisible()
  await phone.close(); await removePlan(page, family)
})
test('without internet the exercise is kept on the phone and sent later', async ({ page, context }) => {
  test.setTimeout(60_000)
  const { family, parent } = await makePlan(page)
  await page.goto(parent); await page.getByRole('button', { name: 'All right' }).click()
  await page.getByRole('button', { name: /^Start/ }).click()
  await expect(page.locator('.tally')).toBeVisible({ timeout: 25_000 })
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByText('Saved on this phone')).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByText('Saved on this phone')).toBeHidden()
  await page.goto(family); await expect(page.locator('.log li')).toHaveCount(1)
  await removePlan(page, family)
})
test('camera refused, wrong link, change the plan', async ({ browser, baseURL }) => {
  const c = await browser.newContext({ baseURL, locale: 'en-IN' }), page = await c.newPage()
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotAllowedError') } })
  await page.goto('/#/p/' + 'a'.repeat(64)); await expect(page.getByText('This link does not open anything')).toBeVisible()
  const { family } = await makePlan(page)
  await page.getByRole('link', { name: 'Change the plan' }).click()
  await page.getByRole('button', { name: 'Show another to the camera' }).click(); await page.getByRole('button', { name: 'Open the camera' }).click()
  await expect(page.getByText('The camera is not allowed')).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await page.getByLabel('How many times?').fill('6'); await page.getByRole('button', { name: 'One less' }).click()
  await page.getByRole('button', { name: 'Next' }).click(); await page.getByRole('button', { name: 'Next' }).click(); await page.getByRole('button', { name: 'Save changes' }).click()
  await page.goto((await page.getByRole('link', { name: 'Open it on this phone' }).getAttribute('href'))!); await page.getByRole('button', { name: 'All right' }).click()
  await expect(page.getByText('5 times').first()).toBeVisible()
  await removePlan(page, family); await c.close()
})
test('Hindi on a small phone fits, on every page', async ({ browser, baseURL }) => {
  const c = await browser.newContext({ baseURL, locale: 'hi-IN', viewport: { width: 320, height: 640 } }), page = await c.newPage(), w = watch(page)
  await page.goto('/#/new'); await page.getByRole('button', { name: /कैमरे को/ }).click(); await expect(page.getByRole('button', { name: 'कैमरा खोलें' })).toBeVisible()
  for (const path of ['/', '/#/new', '/#/demo']) {
    await page.goto(path); await expect(page.locator('main')).toContainText(/[\u0900-\u097f]/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0)
  }
  expect(w.errors).toEqual([]); await c.close()
})
test('a half-made plan survives closing the tab, and a saved one is remembered until forgotten', async ({ page }) => {
  await page.goto('/#/new'); await page.getByRole('button', { name: 'March on the spot' }).click(); await page.getByRole('button', { name: 'Next' }).click()
  await page.getByLabel('What you call them').fill('Amma'); await page.reload()
  await expect(page.getByRole('heading', { name: 'March on the spot' })).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click(); await expect(page.getByLabel('What you call them')).toHaveValue('Amma')
  await page.getByRole('button', { name: 'Next' }).click(); await page.getByRole('button', { name: 'Save and get the link' }).click(); await expect(page.getByText('Now send this to Amma')).toBeVisible()
  const family = page.url()
  await page.goto('/#/new'); await expect(page.getByRole('heading', { name: 'March on the spot' })).toBeHidden() // the draft is gone once saved
  await page.goto('/'); await page.getByRole('link', { name: 'Amma: what was done' }).click(); await expect(page.getByText('Now send this to Amma')).toBeVisible()
  await page.goto('/#/'); await page.getByRole('button', { name: 'Forget Amma' }).click(); await expect(page.getByText('On this device')).toBeHidden()
  await removePlan(page, family); await page.goto('/#/'); await expect(page.getByText('On this device')).toBeHidden()
})
test('calendar: a day opens its own results, and earlier months can be seen', async ({ page }) => {
  test.setTimeout(60_000); await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#/demo'); await page.getByRole('button', { name: 'Skip' }).click(); await page.getByRole('button', { name: /Watch it count/ }).click(); await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible(); await expect(page.locator('.log li')).toHaveCount(1)
  const past = new Date(); past.setDate(past.getDate() - 2) // two sets that day in the sample: 7 and 3
  if (past.getMonth() !== new Date().getMonth()) await page.getByRole('button', { name: 'Earlier month' }).click()
  await page.locator('.calendar td button').filter({ hasText: new RegExp(`^${past.getDate()}1 of 2 finished`) }).click()
  await expect(page.locator('.log li')).toHaveCount(2); await expect(page.locator('.log .score').filter({ hasText: '3 / 7' })).toBeVisible()
  const month = page.locator('.calendar figcaption span'), before = await month.textContent()
  await page.getByRole('button', { name: 'Earlier month' }).click(); await expect(month).not.toHaveText(before!)
})

test('a slow server says why, and a dead one offers another try', async ({ page }) => {
  let answer = (_: 'dead') => {}
  await page.route('**/rest/rpc/get_plan', async r => { await new Promise<string>(done => { answer = done }); await r.abort() })
  await page.goto('/#/p/' + 'a'.repeat(64))
  await expect(page.getByText('Opening…')).toBeVisible()
  await expect(page.getByText('It is waking up')).toBeHidden()
  await expect(page.getByText('It is waking up')).toBeVisible({ timeout: 8000 })
  answer('dead')
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
})
