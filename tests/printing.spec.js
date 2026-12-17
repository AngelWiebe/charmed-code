import { test, expect } from '@playwright/test'

async function mockTurnstile(page) {
  await page.route('https://challenges.cloudflare.com/**', route => route.fulfill({
    contentType: 'application/javascript',
    body: 'window.turnstile = { render: () => 1, getResponse: () => "verified", remove() {}, reset() {} }',
  }))
}

async function fillQuote(page, message) {
  await page.getByLabel('Name', { exact: true }).fill('Test')
  await page.getByLabel('Email').fill('test@example.com')
  await page.getByLabel('Project details').fill(message)
}

test('printing is separate from both homepages', async ({ request }) => {
  for (const path of ['/', '/fr/', '/sitemap.xml']) {
    const response = await request.get(path)
    expect(response.ok()).toBeTruthy()
    expect(await response.text()).not.toContain('/3d-printing')
  }
})

test('direct printing routes and quote request', async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', route => route.abort())
  for (const [path, width] of [['/3d-printing', 1280], ['/3d-printing/', 375]]) {
    await page.setViewportSize({ width, height: 800 })
    expect((await page.goto(path)).status()).toBe(200)
    await expect(page.locator('h1')).toContainText('From pixels')
    await expect(page.locator('.hero')).toHaveCSS('display', 'grid')
    await expect(page.locator('a:not([href^="#"]):not([href^="mailto:"])')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    expect(await page.evaluate(() => [...document.querySelectorAll('img[src]')].every(img => img.loading === 'lazy' || img.naturalWidth))).toBe(true)
  }
  const endpoint = 'https://formspree.io/f/xppdrney'
  await page.route('https://formspree.io/**', route => route.fulfill({ body: 'Mock receipt' }))
  await page.locator('.hero a').click()
  await fillQuote(page, 'Three tokens')
  const key = 'quotes/12345678-1234-1234-1234-123456789abc.stl'
  await mockTurnstile(page)
  // WebKit omits File bodies from intercepted requests. Inspect the bytes in-page.
  await page.evaluate(() => {
    const originalFetch = window.fetch
    window.fetch = async (url, options) => {
      if (url === 'https://uploads.example/upload') {
        window.uploadText = await new Response(options.body).text()
      }
      return originalFetch(url, options)
    }
  })
  let uploads = 0
  await page.route('https://uploads.example/upload', route => {
    uploads++
    expect(route.request().method()).toBe('POST')
    expect(route.request().headers()['x-turnstile-token']).toBe('verified')
    return route.fulfill({ json: { key }, headers: { 'Access-Control-Allow-Origin': '*' } })
  })
  const file = page.getByLabel('Model or reference image')
  await file.setInputFiles({ name: 'token.stl', mimeType: 'model/stl', buffer: Buffer.from('solid token') })
  await expect(page.getByText('Remove file')).toBeVisible()
  await page.waitForFunction(() => window.turnstile)
  const submitted = page.waitForRequest(endpoint)
  await page.getByRole('button', { name: 'Send quote request' }).click()
  const request = await submitted
  expect(request.method()).toBe('POST')
  const data = await new Response(request.postDataBuffer(), { headers: {
    'Content-Type': request.headers()['content-type'],
  } }).formData()
  expect(data.get('message')).toBe('Three tokens')
  expect(uploads).toBe(1)
  expect(await page.evaluate(() => window.uploadText)).toBe('solid token')
  expect(data.get('Print file reference')).toBe(key)
  expect(data.has('attachment')).toBe(false)
  expect(request.postData()).not.toContain('solid token')
  await expect(page.getByRole('status')).toContainText('Request sent')
})

test('a failed upload keeps the quote editable and allows a text-only retry', async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', route => route.abort())
  await mockTurnstile(page)
  await page.route('https://uploads.example/upload', route => route.abort())
  let submissions = 0
  await page.route('https://formspree.io/**', route => {
    submissions++
    expect(route.request().postData()).not.toContain('Print file reference')
    return route.fulfill({ json: { ok: true } })
  })
  await page.goto('/3d-printing/')
  await fillQuote(page, 'One model')
  await page.getByLabel('Model or reference image').setInputFiles({
    name: 'piece.obj', mimeType: 'model/obj', buffer: Buffer.from('sample'),
  })
  await page.waitForFunction(() => window.turnstile)
  const send = page.getByRole('button', { name: 'Send quote request' })
  await send.press('Enter')
  await expect(page.getByRole('status')).toContainText('File upload failed')
  await expect(send).toBeFocused()
  expect(submissions).toBe(0)
  await expect(page.getByLabel('Project details')).toHaveValue('One model')
  await page.getByText('Remove file').click()
  await send.click()
  await expect(page.getByRole('status')).toContainText('Request sent')
  expect(submissions).toBe(1)
})

test('retrying a failed quote keeps focus and reuses the uploaded file', async ({ page }) => {
  await mockTurnstile(page)
  const key = 'quotes/12345678-1234-1234-1234-123456789abc.obj'
  let uploads = 0
  await page.route('https://uploads.example/upload', route => {
    uploads++
    return route.fulfill({ json: { key }, headers: { 'Access-Control-Allow-Origin': '*' } })
  })
  let attempts = 0
  await page.route('https://formspree.io/**', route => {
    expect(route.request().postData()).toContain(key)
    return route.fulfill({ status: ++attempts === 1 ? 500 : 200, json: {} })
  })
  await page.goto('/3d-printing/#quote')
  await fillQuote(page, 'One model')
  await page.getByLabel('Model or reference image').setInputFiles({
    name: 'piece.obj', mimeType: 'model/obj', buffer: Buffer.from('sample'),
  })
  await page.waitForFunction(() => window.turnstile)
  const send = page.getByRole('button', { name: 'Send quote request' })
  await send.press('Enter')
  await expect(page.getByRole('status')).toContainText('couldn’t confirm delivery')
  await expect(send).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('status')).toContainText('Request sent')
  expect(attempts).toBe(2)
  expect(uploads).toBe(1)
})

test('footer privacy dialog preserves the quote and returns keyboard focus', async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', route => route.abort())
  await page.setViewportSize({ width: 375, height: 640 })
  await page.goto('/3d-printing/#quote')
  await page.getByLabel('Project details').fill('One prototype')
  const link = page.getByRole('link', { name: 'Privacy Policy' })
  const dialog = page.getByRole('dialog', { name: 'Privacy Policy' })
  await link.press('Enter')
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('Formspree')
  await expect(dialog).toContainText('Cloudflare')
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(link).toBeFocused()
  await link.click()
  await dialog.getByRole('button', { name: 'Close privacy policy' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByLabel('Project details')).toHaveValue('One prototype')
})

test('gallery opens real photos and keeps explicit designs opt-in', async ({ page }) => {
  await page.route('https://fonts.googleapis.com/**', route => route.abort())
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto(`/3d-printing/?width=${width}#gallery`)
    await expect(page.locator('.print:visible')).toHaveCount(5)
    await expect(page.locator('.rider-card .original')).toHaveAccessibleName(/two riders/)
    await expect(page.locator('.slides .original')).toHaveCount(3)
    await expect(page.locator('details .print')).toHaveCount(4)
    await expect(page.locator('.slides img').last()).toHaveAttribute('alt', /Lavender dog/)
    await expect(page.locator('details img[alt*="octopus"]')).toBeHidden()
    await page.getByLabel('Next portrait').click()
    await expect(page.locator('.controls span')).toHaveText('2 / 4')
    await page.getByLabel('Previous portrait').click()
    await expect(page.locator('.controls span')).toHaveText('1 / 4')
    await page.locator('#gallery summary').click()
    await expect(page.locator('.print:visible')).toHaveCount(9)
    for (const print of await page.locator('.print').all()) {
      await print.click()
      const photo = page.getByRole('dialog').locator('img')
      await expect(photo).toBeVisible()
      await photo.evaluate(img => img.decode())
      const original = await print.locator('.original').allTextContents()
      expect(await page.locator('#photo .original').allTextContents()).toEqual(original)
      if (original.length) {
        const inset = page.locator('#photo .original')
        await expect(inset).toHaveAttribute('aria-label', await print.locator('.original').getAttribute('aria-label'))
      }
      expect(await photo.evaluate(img => img.naturalWidth)).toBe(1000)
      await page.keyboard.press('Escape')
      await expect(print).toBeFocused()
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
})

test('mobile navigation reaches each section and both quote links', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/3d-printing/')
  for (const [label, id] of [
    ['Services', 'services'], ['Gallery', 'gallery'], ['How it works', 'process'],
    ['Request a quote', 'quote'],
  ]) {
    await page.getByRole('link', { name: label, exact: true }).click()
    await expect(page).toHaveURL(new RegExp('#' + id + '$'))
    await expect(page.locator('#' + id + ' h2')).toBeInViewport()
  }
  await page.locator('.hero a').click()
  await expect(page.locator('#quote h2')).toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('arrow keys wrap between portraits and Escape restores the selected portrait', async ({ page }) => {
  await page.goto('/3d-printing/#gallery')
  const portraits = page.locator('.slides button')
  const counter = page.locator('.controls span')
  await portraits.first().press('ArrowLeft')
  await expect(portraits.last()).toBeFocused()
  await expect(counter).toHaveText('4 / 4')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Dog in profile' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(portraits.last()).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(portraits.first()).toBeFocused()
  await expect(counter).toHaveText('1 / 4')
})

test.describe('quote safeguards', () => {
  test.beforeEach(async ({ page }) => {
    // Block third-party services unless a test explicitly mocks their response.
    await page.route('https://**/*', route => route.abort())
    await page.goto('/3d-printing/#quote')
  })

  test('invalid contact details and missing project text prevent submission', async ({ page }) => {
    const name = page.getByLabel('Name', { exact: true })
    const email = page.getByLabel('Email')
    const message = page.getByLabel('Project details')
    const send = page.getByRole('button', { name: 'Send quote request' })
    await name.fill('   ')
    await send.click()
    expect(await name.evaluate(input => input.validity.patternMismatch)).toBe(true)
    await name.fill('Test')
    await email.fill('incomplete@')
    await send.click()
    expect(await email.evaluate(input => input.validity.typeMismatch)).toBe(true)
    await email.fill('test@example.com')
    await send.click()
    expect(await message.evaluate(input => input.validity.valueMissing)).toBe(true)
    await expect(page.getByRole('status')).toBeEmpty()
  })

  for (const [name, size, error] of [
    ['model.stl.txt', 12, 'listed file types'],
    ['model.STL', 25_000_001, '25 MB'],
  ]) {
    test('rejects ' + name + ' before verification and clears the error on removal', async ({ page }) => {
      const file = page.getByLabel('Model or reference image')
      await fillQuote(page, 'Keep this draft')
      await file.setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.alloc(size) })
      expect(await file.evaluate(input => input.validationMessage)).toContain(error)
      await expect(page.getByRole('status')).toContainText(error)
      await expect(page.locator('#turnstile-script')).toHaveCount(0)
      await page.getByRole('button', { name: 'Remove file' }).click()
      await expect(file).toBeFocused()
      expect(await file.evaluate(input => input.validity.valid && !input.files.length)).toBe(true)
      await expect(page.getByLabel('Project details')).toHaveValue('Keep this draft')
    })
  }

  test('unavailable verification blocks the upload and preserves the draft', async ({ page }) => {
    const posts = []
    page.on('request', request => {
      if (request.method() === 'POST') posts.push(request.url())
    })
    await fillQuote(page, 'One prototype')
    await page.getByLabel('Model or reference image').setInputFiles({
      name: 'model.STL', mimeType: 'model/stl', buffer: Buffer.from('sample'),
    })
    await expect(page.getByRole('status')).toContainText('Verification couldn’t load')
    await page.getByRole('button', { name: 'Send quote request' }).click()
    await expect(page.getByRole('status')).toContainText(/security check|Verification couldn’t load/)
    await expect(page.getByLabel('Project details')).toHaveValue('One prototype')
    expect(posts).toEqual([])
  })

  test('a pending text quote cannot be sent twice and success clears the fields', async ({ page }) => {
    let release
    const pending = new Promise(resolve => { release = resolve })
    let requests = 0
    await page.route('https://formspree.io/**', async route => {
      requests++
      await pending
      await route.fulfill({ json: { ok: true } })
    })
    await fillQuote(page, 'Two ornaments')
    const send = page.getByRole('button', { name: 'Send quote request' })
    try {
      await send.press('Enter')
      await expect(send).toBeDisabled()
      await expect(page.getByLabel('Project details')).toBeDisabled()
      await expect(page.getByRole('status')).toContainText('Sending')
      await page.keyboard.press('Enter')
    } finally {
      release()
    }
    await expect(page.getByRole('status')).toContainText('Request sent')
    expect(requests).toBe(1)
    await expect(send).toBeEnabled()
    for (const label of ['Name', 'Email', 'Project details']) {
      await expect(page.getByLabel(label, { exact: true })).toHaveValue('')
    }
  })
})
