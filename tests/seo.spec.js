import { test, expect } from '@playwright/test'

const origin = 'https://charmed-code.example'
test.use({ javaScriptEnabled: false })

for (const [path, lang, alternate] of [['/', 'en', 'fr_CA'], ['/fr/', 'fr-CA', 'en_CA']]) {
  test('studio metadata is localized and linked for ' + lang, async ({ page }) => {
    await page.goto(path, { waitUntil: 'domcontentloaded' })
    const nodes = await page.locator('script[type="application/ld+json"]').allTextContents()
    const [business, site, document] = nodes.map(text => JSON.parse(text))
    expect(site.publisher['@id']).toBe(business['@id'])
    expect(document.isPartOf['@id']).toBe(site['@id'])
    expect(document.inLanguage).toBe(lang)
    expect(document.url).toBe(origin + path)
    expect(document.name).toBe(await page.title())
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', document.description)
    await expect(page.locator('meta[property="og:locale:alternate"]')).toHaveAttribute('content', alternate)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', document.url)
  })
}

test('direct printing links have their own preview and remain noindex', async ({ page, request }) => {
  await page.goto('/3d-printing/', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', origin + '/3d-printing/')
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', origin + '/printing-preview.jpg')
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', await page.title())
  expect((await request.get('/printing-preview.jpg')).headers()['content-type']).toContain('image/jpeg')
})
