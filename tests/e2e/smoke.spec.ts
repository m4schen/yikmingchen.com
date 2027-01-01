import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import fg from 'fast-glob'

// Every pre-rendered page in dist/, as a URL path
const pages = fg.sync('**/*.html', { cwd: 'dist', ignore: ['admin/**', '404.html'] })
  .map(file => `/${file.replace(/(?:^|\/)index\.html$/, '').replace(/\.html$/, '')}`)

if (!pages.length)
  throw new Error('dist/ is empty -- run `pnpm build` before `pnpm test:e2e`')

// Collects uncaught exceptions and console errors. (vite-ssg re-renders on the
// client instead of hydrating, so this catches runtime errors, not mismatches.)
// Third-party requests are stubbed so tests are deterministic and offline-safe.
async function watchErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`))
  page.on('console', (msg) => {
    if (msg.type() !== 'error')
      return
    // Chromium logs the document's own 404 status; that is the point of the 404 test
    if (msg.text().startsWith('Failed to load resource') && msg.location().url === page.url())
      return
    errors.push(`console.error: ${msg.text()}`)
  })
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.fulfill({ status: 200, body: '' }))
  return errors
}

// Navigate and wait until Vue has mounted (it sets #app.__vue_app__),
// so clicks don't land on inert server-rendered HTML.
async function visit(page: Page, path: string, errors: string[] = []) {
  const response = await page.goto(path)
  await page.waitForFunction(() => (document.querySelector('#app') as any)?.__vue_app__, undefined, { timeout: 10_000 })
    .catch(() => {
      throw new Error(`Vue never mounted on ${path}\n${errors.join('\n')}`)
    })
  return response
}

for (const path of pages) {
  test(`${path} renders on the client without errors`, async ({ page }) => {
    const errors = await watchErrors(page)
    const response = await visit(page, path, errors)
    expect(response?.status()).toBe(200)
    await expect(page.locator('#app header nav')).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(errors).toEqual([])
  })
}

test('unknown URLs get the site 404 page with status 404', async ({ page }) => {
  const errors = await watchErrors(page)
  const response = await visit(page, '/this/page/does-not-exist', errors)
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: '404' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(errors).toEqual([])
})

test('the margin TOC shows only where the page has [[toc]], on wide screens', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await visit(page, '/use') // pages/use.md has [[toc]]
  await expect(page.locator('.table-of-contents')).toBeVisible()
  await expect(page.locator('.table-of-contents a').first()).toBeVisible()

  await page.setViewportSize({ width: 1024, height: 800 })
  await expect(page.locator('.table-of-contents')).toBeHidden()

  await page.setViewportSize({ width: 1440, height: 900 })
  await visit(page, '/posts/before-i-had-time-to-miss-writing-code-zh') // no [[toc]]
  await expect(page.locator('.table-of-contents')).toHaveCount(0)
})

test('wide tables scroll instead of being cut off on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await visit(page, '/posts/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh')
  const table = page.locator('.prose table').nth(1)
  const { scrollable, fits } = await table.evaluate(t => ({
    scrollable: t.scrollWidth > t.clientWidth && getComputedStyle(t).overflowX === 'auto',
    fits: t.getBoundingClientRect().right <= window.innerWidth,
  }))
  expect(fits).toBe(true)
  expect(scrollable).toBe(true)
})

test('LaTeX renders with KaTeX, and only math pages load its stylesheet', async ({ page }) => {
  await visit(page, '/posts/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh')
  const math = page.locator('.katex').first()
  await expect(math).toBeVisible()
  await expect(page.getByText(/\$P =/)).toHaveCount(0) // no raw, unrendered LaTeX
  await expect.poll(() => math.locator('.mord').first().evaluate(el => getComputedStyle(el).fontFamily)).toContain('KaTeX')

  await visit(page, '/posts/why-am-i-blogging-again') // no math
  const katexCss = await page.evaluate(() => Array.from(document.styleSheets).some(s => Array.from(s.cssRules).some(r => r.cssText.includes('KaTeX_Main'))))
  expect(katexCss).toBe(false)
})

test('[TEMPLATE] posts are not deployed', async ({ page }) => {
  // In dev, pages/posts/[TEMPLATE]-blog-example.md would match this URL
  const response = await visit(page, '/posts/anything-blog-example')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: '404' })).toBeVisible()
  await expect(page.locator('body')).not.toContainText('[TEMPLATE]')
})

test('nav bar reaches the blog and a post', async ({ page }) => {
  const errors = await watchErrors(page)
  await visit(page, '/', errors)
  await page.getByRole('link', { name: 'Blog' }).first().click()
  await expect(page).toHaveURL(/\/posts$/)
  const firstPost = page.locator('a.item').first()
  const href = await firstPost.getAttribute('href')
  await firstPost.click()
  await expect(page).toHaveURL(href!)
  await expect(page.locator('article')).not.toBeEmpty()
  expect(errors).toEqual([])
})

test('tag filter narrows posts by #tag and persists in URL query', async ({ page }) => {
  await visit(page, '/posts')
  const items = page.locator('a.item')
  const all = await items.count()
  const tagBtn = page.locator('.tag-bar button', { hasText: '#infra' })
  await tagBtn.click()
  await expect(page).toHaveURL(/\?tag=infra/)
  await expect(tagBtn).toHaveAttribute('aria-pressed', 'true')
  await expect(items).not.toHaveCount(all)
  await expect(page.locator('a.item[href="/posts/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh"]')).toBeVisible()
  await expect(page.locator('a.item[href="/posts/before-i-had-time-to-miss-writing-code-zh"]')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.tag-bar button', { hasText: '#infra' })).toHaveAttribute('aria-pressed', 'true')
})

test('theme toggle switches dark mode and persists', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await visit(page, '/')
  const html = page.locator('html')
  await expect(html).not.toHaveClass(/dark/)
  await page.getByTitle('Toggle Color Scheme').click()
  await expect(html).toHaveClass(/dark/)
  await page.reload()
  await expect(html).toHaveClass(/dark/)
})

test('photos open in a preview and close on Escape', async ({ page }) => {
  const errors = await watchErrors(page)
  await visit(page, '/photos', errors)
  const photo = page.locator('.photos img').first()
  await expect(photo).toBeVisible()
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await photo.click()
  const preview = page.locator('div[backdrop-blur-7] > img') // App.vue image preview
  await expect(preview).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(preview).toBeHidden()
  expect(errors).toEqual([])
})

test('plum background renders on index pages, holds still under reduced motion, and stays off posts', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await visit(page, '/')

  const checksum = () => page.locator('[data-art="plum"] canvas').evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
    let sum = 0
    for (let i = 3; i < data.length; i += 4)
      sum = (sum + data[i] * (i % 9973)) % 2147483647
    return sum
  })

  await expect.poll(checksum).toBeGreaterThan(0)
  const still = await checksum()
  await page.waitForTimeout(400)
  expect(await checksum()).toBe(still)

  await visit(page, '/posts/why-am-i-blogging-again')
  await expect(page.locator('[data-art="plum"]')).toHaveCount(0)
})

test('cd .. stays off language homepages and returns localized top-level pages to their language home', async ({ page }) => {
  await visit(page, '/')
  await expect(page.getByRole('link', { name: 'cd ..' })).toHaveCount(0)

  await visit(page, '/index-zh')
  await expect(page.getByRole('link', { name: 'cd ..' })).toHaveCount(0)

  await visit(page, '/coffee')
  await expect(page.getByRole('link', { name: 'cd ..' })).toHaveAttribute('href', '/')

  await visit(page, '/coffee-zh')
  const cdBack = page.getByRole('link', { name: 'cd ..' })
  await expect(cdBack).toHaveAttribute('href', '/index-zh')
  await cdBack.click()
  await expect(page).toHaveURL(/\/index-zh$/)
})

test('mobile and foldable viewports have zero horizontal page overflow and clean nav spacing', async ({ page }) => {
  const viewports = [
    { width: 320, height: 840 }, // narrow foldable cover screen
    { width: 360, height: 800 }, // common Android phone
    { width: 712, height: 780 }, // unfolded dual-fold
    { width: 1024, height: 680 }, // unfolded tri-fold / tablet landscape
  ]
  for (const vp of viewports) {
    await page.setViewportSize(vp)
    for (const route of ['/', '/posts', '/posts/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh']) {
      await visit(page, route)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
      expect(overflow, `${route} at ${vp.width}x${vp.height}`).toBe(false)
    }
    const logoRight = await page.locator('header > a').first().evaluate(el => el.getBoundingClientRect().right)
    const navLeft = await page.locator('header nav .right').evaluate(el => el.getBoundingClientRect().left)
    expect(navLeft, `nav gap at ${vp.width}px`).toBeGreaterThan(logoRight + 16)
    await expect(page.locator('header nav a[href="/feed.xml"]')).toBeVisible()
  }
})

test('cross-platform icons, web manifest, CJK bold, and back-to-top button work', async ({ page, request }) => {
  for (const asset of ['/favicon.svg', '/favicon.ico', '/favicon.png', '/apple-touch-icon.png', '/icon-192.png', '/icon-512.png', '/site.webmanifest']) {
    const res = await request.get(asset)
    expect(res.status(), asset).toBe(200)
  }

  await page.setViewportSize({ width: 1440, height: 900 })
  await visit(page, '/posts/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh')
  await expect(page.locator('.prose strong', { hasText: '如果我们要上线[这个模型]，到底需要多少张显卡？' })).toBeVisible()

  // With margin TOC visible on wide screens, scrollspy highlights the active section and back-to-top stays hidden
  await page.evaluate(() => window.scrollTo(0, 1400))
  await expect(page.locator('.table-of-contents a.toc-active')).toHaveCount(1)
  const backToTop = page.getByRole('button', { name: 'Scroll to top' })
  await expect(backToTop).not.toHaveClass(/back-to-top-visible/)

  // Below 1280px where TOC hides, back-to-top appears on scroll
  await page.setViewportSize({ width: 1024, height: 800 })
  await page.evaluate(() => window.scrollTo(0, 800))
  await expect(backToTop).toHaveClass(/back-to-top-visible/)
})

test('opt-in errata link and hairline cite block behave cleanly across posts', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await visit(page, '/posts/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh')

  const errataLink = page.getByRole('link', { name: 'open a GitHub issue' })
  await expect(errataLink).toBeVisible()
  const href = await errataLink.getAttribute('href')
  expect(href).toBeTruthy()
  const url = new URL(href!)
  expect(`${url.origin}${url.pathname}`).toBe('https://github.com/m4schen/yikmingchen.com/issues/new')
  // Do not pass `labels=` in the URL query: GitHub returns 404 for readers without label permission
  expect(url.searchParams.has('labels')).toBe(false)
  expect(url.searchParams.get('title')).toBe('[Errata] 我们到底需要多少张显卡？')
  expect(url.searchParams.get('body')).toContain('https://yikmingchen.com/posts/wo-men-dao-di-xu-yao-duo-shao-zhang-xian-ka-zh')

  // Collapsed footer prompt lines share uniform vertical rhythm
  const summary = page.locator('summary.cite-summary')
  const [citeBox, errataBox, shareBox, cdBox] = await Promise.all([
    summary.getByText('cite this post').boundingBox(),
    errataLink.boundingBox(),
    page.getByRole('link', { name: 'Bluesky' }).boundingBox(),
    page.getByRole('link', { name: 'cd ..' }).boundingBox(),
  ])
  expect(citeBox && errataBox && shareBox && cdBox).toBeTruthy()
  const gap1 = Math.round(errataBox!.y - citeBox!.y)
  const gap2 = Math.round(shareBox!.y - errataBox!.y)
  const gap3 = Math.round(cdBox!.y - shareBox!.y)
  expect(Math.abs(gap1 - gap2)).toBeLessThanOrEqual(2)
  expect(Math.abs(gap2 - gap3)).toBeLessThanOrEqual(2)

  // Expanded cite block uses top/bottom hairlines with no card fill or side borders, and scrollable BibTeX
  await summary.click()
  const citePanel = page.locator('.cite-box')
  await expect(citePanel).toBeVisible()
  const panelStyle = await citePanel.evaluate((el) => {
    const cs = getComputedStyle(el)
    return {
      bg: cs.backgroundColor,
      borderTop: cs.borderTopWidth,
      borderBottom: cs.borderBottomWidth,
      borderLeft: cs.borderLeftWidth,
      borderRight: cs.borderRightWidth,
    }
  })
  expect(panelStyle.bg).toBe('rgba(0, 0, 0, 0)')
  expect(panelStyle.borderTop).toBe('1px')
  expect(panelStyle.borderBottom).toBe('1px')
  expect(panelStyle.borderLeft).toBe('0px')
  expect(panelStyle.borderRight).toBe('0px')

  const citeCodeOverflow = await page.locator('.cite-code').evaluate(el => getComputedStyle(el).overflowX)
  expect(citeCodeOverflow).toBe('auto')

  await visit(page, '/posts/why-am-i-blogging-again')
  await expect(page.getByRole('link', { name: 'open a GitHub issue' })).toHaveCount(0)
})
